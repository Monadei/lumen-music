using System;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

// Minimal loopback web server for the Lumen desktop shell.
// It serves the bundled UI, supports byte ranges for audio seeking and
// exposes the tiny heartbeat endpoints used by js/app.js.
public static class LumenServer
{
    private static TcpListener listener;
    private static Thread acceptThread;
    private static volatile bool stopping;
    private static string rootDir;
    private static string logFile;
    private static long startedTicks;
    private static long lastPingTicks;
    private static long lastByeTicks;
    private static readonly object logLock = new object();

    public static int Port { get; private set; }

    public static void Start(string root, int port, string logPath)
    {
        rootDir = Path.GetFullPath(root);
        if (!rootDir.EndsWith(Path.DirectorySeparatorChar.ToString(), StringComparison.Ordinal))
        {
            rootDir += Path.DirectorySeparatorChar;
        }

        logFile = logPath;
        Port = port;
        stopping = false;
        startedTicks = DateTime.UtcNow.Ticks;
        lastPingTicks = 0;
        lastByeTicks = 0;

        listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start(64);
        acceptThread = new Thread(AcceptLoop);
        acceptThread.IsBackground = true;
        acceptThread.Start();
        Log("server listening on 127.0.0.1:" + port);
    }

    public static void Stop()
    {
        if (stopping)
        {
            return;
        }

        stopping = true;
        try
        {
            if (listener != null)
            {
                listener.Stop();
            }
        }
        catch
        {
        }

        Log("server stopped");
    }

    public static bool ShouldStop()
    {
        long now = DateTime.UtcNow.Ticks;
        long bye = Interlocked.Read(ref lastByeTicks);
        long ping = Interlocked.Read(ref lastPingTicks);

        if (bye > 0 && now - bye > TimeSpan.FromSeconds(8).Ticks)
        {
            return true;
        }

        if (ping > 0 && now - ping > TimeSpan.FromSeconds(90).Ticks)
        {
            return true;
        }

        if (ping == 0 && now - startedTicks > TimeSpan.FromSeconds(120).Ticks)
        {
            return true;
        }

        return false;
    }

    private static void AcceptLoop()
    {
        while (!stopping)
        {
            try
            {
                TcpClient client = listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(HandleClient, client);
            }
            catch (SocketException)
            {
                if (stopping)
                {
                    break;
                }
            }
            catch (ObjectDisposedException)
            {
                break;
            }
            catch (Exception error)
            {
                Log("accept: " + error.Message);
            }
        }
    }

    private static void HandleClient(object state)
    {
        TcpClient client = (TcpClient)state;
        try
        {
            client.ReceiveTimeout = 15000;
            client.SendTimeout = 60000;
            using (client)
            using (NetworkStream stream = client.GetStream())
            {
                string requestLine = ReadLine(stream);
                if (string.IsNullOrEmpty(requestLine))
                {
                    return;
                }

                string[] parts = requestLine.Split(' ');
                if (parts.Length < 2)
                {
                    WriteText(stream, "400 Bad Request", "bad request");
                    return;
                }

                string method = parts[0].ToUpperInvariant();
                string target = parts[1];
                string rangeHeader = null;
                int contentLength = 0;
                string line;
                while (!string.IsNullOrEmpty(line = ReadLine(stream)))
                {
                    int colon = line.IndexOf(':');
                    if (colon <= 0)
                    {
                        continue;
                    }

                    string name = line.Substring(0, colon).Trim();
                    string value = line.Substring(colon + 1).Trim();
                    if (name.Equals("Range", StringComparison.OrdinalIgnoreCase))
                    {
                        rangeHeader = value;
                    }
                    else if (name.Equals("Content-Length", StringComparison.OrdinalIgnoreCase))
                    {
                        int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out contentLength);
                    }
                }

                if (contentLength > 0)
                {
                    byte[] body = new byte[Math.Min(contentLength, 8192)];
                    int remaining = contentLength;
                    while (remaining > 0)
                    {
                        int read = stream.Read(body, 0, Math.Min(body.Length, remaining));
                        if (read <= 0)
                        {
                            break;
                        }

                        remaining -= read;
                    }
                }

                string path = target;
                int query = path.IndexOf('?');
                if (query >= 0)
                {
                    path = path.Substring(0, query);
                }

                path = Uri.UnescapeDataString(path);
                if (path.StartsWith("/__lumen", StringComparison.OrdinalIgnoreCase))
                {
                    HandleLumenEndpoint(stream, path);
                    return;
                }

                if (!method.Equals("GET", StringComparison.Ordinal) && !method.Equals("HEAD", StringComparison.Ordinal))
                {
                    WriteText(stream, "405 Method Not Allowed", "method not allowed");
                    return;
                }

                string relative = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                if (relative.Length == 0)
                {
                    relative = "index.html";
                }

                string full;
                try
                {
                    full = Path.GetFullPath(Path.Combine(rootDir, relative));
                }
                catch
                {
                    WriteText(stream, "400 Bad Request", "bad path");
                    return;
                }

                if (!full.StartsWith(rootDir, StringComparison.OrdinalIgnoreCase))
                {
                    WriteText(stream, "403 Forbidden", "forbidden");
                    return;
                }

                if (Directory.Exists(full))
                {
                    full = Path.Combine(full, "index.html");
                }

                if (!File.Exists(full))
                {
                    WriteText(stream, "404 Not Found", "not found");
                    return;
                }

                ServeFile(stream, method, full, rangeHeader);
            }
        }
        catch (IOException)
        {
        }
        catch (Exception error)
        {
            Log("client: " + error.Message);
        }
    }

    private static void HandleLumenEndpoint(NetworkStream stream, string path)
    {
        if (path.Equals("/__lumen/ping", StringComparison.OrdinalIgnoreCase))
        {
            Interlocked.Exchange(ref lastPingTicks, DateTime.UtcNow.Ticks);
            Interlocked.Exchange(ref lastByeTicks, 0);
            WriteStatus(stream, "204 No Content");
            return;
        }

        if (path.Equals("/__lumen/bye", StringComparison.OrdinalIgnoreCase))
        {
            Interlocked.Exchange(ref lastByeTicks, DateTime.UtcNow.Ticks);
            WriteStatus(stream, "204 No Content");
            return;
        }

        if (path.Equals("/__lumen", StringComparison.OrdinalIgnoreCase))
        {
            WriteText(stream, "200 OK", "ok");
            return;
        }

        WriteText(stream, "404 Not Found", "not found");
    }

    private static void ServeFile(NetworkStream stream, string method, string full, string rangeHeader)
    {
        FileInfo info = new FileInfo(full);
        long length = info.Length;
        long start = 0;
        long end = length > 0 ? length - 1 : 0;
        bool partial = false;

        if (!string.IsNullOrEmpty(rangeHeader) && rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase) && length > 0)
        {
            string spec = rangeHeader.Substring(6).Split(',')[0].Trim();
            int dash = spec.IndexOf('-');
            if (dash >= 0)
            {
                string first = spec.Substring(0, dash).Trim();
                string second = spec.Substring(dash + 1).Trim();
                long value;
                if (first.Length == 0)
                {
                    if (long.TryParse(second, NumberStyles.Integer, CultureInfo.InvariantCulture, out value))
                    {
                        if (value <= 0)
                        {
                            WriteRangeNotSatisfiable(stream, length);
                            return;
                        }

                        start = Math.Max(0, length - value);
                        end = length - 1;
                        partial = true;
                    }
                }
                else if (long.TryParse(first, NumberStyles.Integer, CultureInfo.InvariantCulture, out value))
                {
                    start = value;
                    if (second.Length > 0)
                    {
                        long endValue;
                        if (long.TryParse(second, NumberStyles.Integer, CultureInfo.InvariantCulture, out endValue))
                        {
                            end = Math.Min(length - 1, endValue);
                        }
                    }

                    if (start >= length || end < start)
                    {
                        WriteRangeNotSatisfiable(stream, length);
                        return;
                    }

                    partial = true;
                }
            }
        }

        long count = length == 0 ? 0 : end - start + 1;
        StringBuilder header = new StringBuilder(512);
        header.Append(partial ? "HTTP/1.1 206 Partial Content\r\n" : "HTTP/1.1 200 OK\r\n");
        header.Append("Server: Lumen\r\n");
        header.Append("Date: ").Append(DateTime.UtcNow.ToString("R", CultureInfo.InvariantCulture)).Append("\r\n");
        header.Append("Content-Type: ").Append(ContentType(full)).Append("\r\n");
        header.Append("Content-Length: ").Append(count).Append("\r\n");
        header.Append("Accept-Ranges: bytes\r\n");
        if (partial)
        {
            header.Append("Content-Range: bytes ").Append(start).Append('-').Append(end).Append('/').Append(length).Append("\r\n");
        }

        header.Append("Cache-Control: ").Append(CacheControl(full)).Append("\r\n");
        if (Path.GetFileName(full).Equals("sw.js", StringComparison.OrdinalIgnoreCase))
        {
            header.Append("Service-Worker-Allowed: /\r\n");
        }

        header.Append("X-Content-Type-Options: nosniff\r\n");
        header.Append("Connection: close\r\n\r\n");
        byte[] head = Encoding.ASCII.GetBytes(header.ToString());
        stream.Write(head, 0, head.Length);

        if (method.Equals("HEAD", StringComparison.Ordinal) || count == 0)
        {
            return;
        }

        using (FileStream file = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 65536, FileOptions.SequentialScan))
        {
            file.Seek(start, SeekOrigin.Begin);
            byte[] buffer = new byte[65536];
            long remaining = count;
            while (remaining > 0)
            {
                int read = file.Read(buffer, 0, (int)Math.Min(buffer.Length, remaining));
                if (read <= 0)
                {
                    break;
                }

                stream.Write(buffer, 0, read);
                remaining -= read;
            }
        }
    }

    private static string ReadLine(Stream stream)
    {
        StringBuilder builder = new StringBuilder(128);
        int value;
        while ((value = stream.ReadByte()) >= 0)
        {
            if (value == '\n')
            {
                break;
            }

            if (value != '\r')
            {
                builder.Append((char)value);
            }

            if (builder.Length > 8192)
            {
                break;
            }
        }

        if (value < 0 && builder.Length == 0)
        {
            return null;
        }

        return builder.ToString();
    }

    private static string ContentType(string full)
    {
        switch (Path.GetExtension(full).ToLowerInvariant())
        {
            case ".html":
            case ".htm":
                return "text/html; charset=utf-8";
            case ".css":
                return "text/css; charset=utf-8";
            case ".js":
                return "application/javascript; charset=utf-8";
            case ".json":
            case ".map":
                return "application/json; charset=utf-8";
            case ".webmanifest":
                return "application/manifest+json; charset=utf-8";
            case ".woff2":
                return "font/woff2";
            case ".woff":
                return "font/woff";
            case ".ttf":
                return "font/ttf";
            case ".png":
                return "image/png";
            case ".jpg":
            case ".jpeg":
                return "image/jpeg";
            case ".webp":
                return "image/webp";
            case ".gif":
                return "image/gif";
            case ".svg":
                return "image/svg+xml";
            case ".ico":
                return "image/x-icon";
            case ".mp3":
                return "audio/mpeg";
            case ".m4a":
                return "audio/mp4";
            case ".wav":
                return "audio/wav";
            case ".ogg":
                return "audio/ogg";
            case ".flac":
                return "audio/flac";
            case ".txt":
                return "text/plain; charset=utf-8";
            default:
                return "application/octet-stream";
        }
    }

    private static string CacheControl(string full)
    {
        string extension = Path.GetExtension(full).ToLowerInvariant();
        if (extension == ".html" || extension == ".htm" || extension == ".js" || extension == ".css" || extension == ".webmanifest" || extension == ".json")
        {
            return "no-cache";
        }

        if (Path.GetFileName(full).Equals("sw.js", StringComparison.OrdinalIgnoreCase))
        {
            return "no-cache";
        }

        return "public, max-age=86400";
    }

    private static void WriteStatus(NetworkStream stream, string status)
    {
        byte[] head = Encoding.ASCII.GetBytes(
            "HTTP/1.1 " + status + "\r\n" +
            "Server: Lumen\r\n" +
            "Cache-Control: no-store\r\n" +
            "Content-Length: 0\r\n" +
            "Connection: close\r\n\r\n");
        stream.Write(head, 0, head.Length);
    }

    private static void WriteText(NetworkStream stream, string status, string text)
    {
        byte[] body = Encoding.UTF8.GetBytes(text);
        byte[] head = Encoding.ASCII.GetBytes(
            "HTTP/1.1 " + status + "\r\n" +
            "Server: Lumen\r\n" +
            "Content-Type: text/plain; charset=utf-8\r\n" +
            "Content-Length: " + body.Length + "\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n\r\n");
        stream.Write(head, 0, head.Length);
        stream.Write(body, 0, body.Length);
    }

    private static void WriteRangeNotSatisfiable(NetworkStream stream, long length)
    {
        byte[] head = Encoding.ASCII.GetBytes(
            "HTTP/1.1 416 Range Not Satisfiable\r\n" +
            "Server: Lumen\r\n" +
            "Content-Range: bytes */" + length + "\r\n" +
            "Content-Length: 0\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n\r\n");
        stream.Write(head, 0, head.Length);
    }

    private static void Log(string message)
    {
        if (string.IsNullOrEmpty(logFile))
        {
            return;
        }

        try
        {
            lock (logLock)
            {
                File.AppendAllText(
                    logFile,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) + "  " + message + Environment.NewLine,
                    Encoding.UTF8);
            }
        }
        catch
        {
        }
    }
}
