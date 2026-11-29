using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Lumen")]
[assembly: AssemblyDescription("Lumen — музыкальный плеер для Windows")]
[assembly: AssemblyProduct("Lumen")]
[assembly: AssemblyCompany("Lumen")]
[assembly: AssemblyCopyright("2026")]
[assembly: AssemblyVersion("1.4.0.0")]
[assembly: AssemblyFileVersion("1.4.0.0")]
[assembly: AssemblyInformationalVersion("1.4-preview")]

internal static class LumenLauncher
{
    private const string AppVersion = "2026.11.22.3";
    private const int DefaultPort = 8791;
    private const string MutexName = "Local\\LumenDesktopPlayer";

    private static readonly string RootDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Lumen");
    private static readonly string AppDir = Path.Combine(RootDir, "app-" + AppVersion);
    private static readonly string ProfileDir = Path.Combine(RootDir, "edge-profile");
    private static readonly string LogPath = Path.Combine(RootDir, "lumen.log");
    private static readonly object LogLock = new object();

    private static TcpListener listener;
    private static string appRootFull;
    private static volatile bool running = true;
    private static long lastPingTicks;
    private static long lastByeTicks;

    [STAThread]
    private static void Main(string[] args)
    {
        bool serverOnly = HasArg(args, "--server-only");
        bool noBrowser = HasArg(args, "--no-browser");
        bool desktop = HasArg(args, "--desktop");
        Mutex mutex = null;

        try
        {
            Directory.CreateDirectory(RootDir);
            TrimLog();
            Log("start " + AppVersion + " args=" + string.Join(" ", args));

            bool createdNew;
            mutex = new Mutex(true, MutexName, out createdNew);
            if (!createdNew)
            {
                Log("another instance is running");
                if (!serverOnly && !noBrowser)
                {
                    WaitForServer(DefaultPort, 4000);
                    LaunchEdge(DefaultPort, desktop);
                }
                return;
            }

            EnsureApp();
            StartServer(DefaultPort);

            if (serverOnly)
            {
                File.WriteAllText(Path.Combine(RootDir, "server-ready.txt"), DefaultPort.ToString());
                Log("server-only ready on " + DefaultPort);
                while (running) Thread.Sleep(1000);
                return;
            }

            if (noBrowser)
            {
                while (running) Thread.Sleep(1000);
                return;
            }

            LaunchEdge(DefaultPort, desktop);
            Log("edge window closed");
        }
        catch (SocketException error)
        {
            Log("socket error: " + error);
            if (error.SocketErrorCode == SocketError.AddressAlreadyInUse && ProbeServer(DefaultPort))
            {
                if (!serverOnly && !noBrowser) LaunchEdge(DefaultPort, desktop);
                return;
            }
            if (!serverOnly)
            {
                MessageBox.Show(
                    "Не удалось запустить локальный сервер Lumen.\n\n" + error.Message,
                    "Lumen", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
        catch (Exception error)
        {
            Log("fatal: " + error);
            if (!serverOnly)
            {
                MessageBox.Show(
                    "Не удалось запустить Lumen.\n\n" + error.Message,
                    "Lumen", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
        finally
        {
            running = false;
            if (listener != null)
            {
                try { listener.Stop(); } catch { }
            }
            if (mutex != null)
            {
                try { mutex.ReleaseMutex(); } catch { }
                try { mutex.Dispose(); } catch { }
            }
        }
    }

    private static bool HasArg(string[] args, string wanted)
    {
        foreach (string arg in args)
        {
            if (string.Equals(arg, wanted, StringComparison.OrdinalIgnoreCase)) return true;
        }
        return false;
    }

    /* ------------------------------- Assets ---------------------------------- */

    private static void EnsureApp()
    {
        string marker = Path.Combine(AppDir, "index.html");
        if (File.Exists(marker))
        {
            appRootFull = Path.GetFullPath(AppDir) + Path.DirectorySeparatorChar;
            return;
        }

        Log("unpacking app assets");
        Directory.CreateDirectory(RootDir);
        string temp = Path.Combine(RootDir, "extract-" + DateTime.Now.Ticks.ToString());
        Directory.CreateDirectory(temp);

        string resourceName = FindResourceName();
        using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream(resourceName))
        {
            if (resource == null) throw new InvalidOperationException("Встроенные файлы приложения не найдены.");
            using (ZipArchive archive = new ZipArchive(resource, ZipArchiveMode.Read))
            {
                string tempRoot = Path.GetFullPath(temp) + Path.DirectorySeparatorChar;
                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    if (string.IsNullOrEmpty(entry.Name)) continue;
                    string destination = Path.GetFullPath(Path.Combine(temp, entry.FullName));
                    if (!destination.StartsWith(tempRoot, StringComparison.OrdinalIgnoreCase)) continue;
                    string folder = Path.GetDirectoryName(destination);
                    if (!Directory.Exists(folder)) Directory.CreateDirectory(folder);
                    entry.ExtractToFile(destination, true);
                }
            }
        }

        if (!File.Exists(Path.Combine(temp, "index.html")))
        {
            throw new InvalidOperationException("В архиве приложения нет index.html.");
        }

        if (Directory.Exists(AppDir))
        {
            try { Directory.Delete(AppDir, true); } catch { }
        }
        Directory.Move(temp, AppDir);
        appRootFull = Path.GetFullPath(AppDir) + Path.DirectorySeparatorChar;
        CleanOldVersions();
    }

    private static string FindResourceName()
    {
        string[] names = Assembly.GetExecutingAssembly().GetManifestResourceNames();
        foreach (string name in names)
        {
            if (name.EndsWith("app.zip", StringComparison.OrdinalIgnoreCase)) return name;
        }
        throw new InvalidOperationException("Ресурс app.zip не найден: " + string.Join(", ", names));
    }

    private static void CleanOldVersions()
    {
        try
        {
            foreach (string directory in Directory.GetDirectories(RootDir, "app-*"))
            {
                if (string.Equals(Path.GetFullPath(directory), Path.GetFullPath(AppDir), StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                try { Directory.Delete(directory, true); } catch { }
            }
            foreach (string directory in Directory.GetDirectories(RootDir, "extract-*"))
            {
                try { Directory.Delete(directory, true); } catch { }
            }
        }
        catch { }
    }

    /* ------------------------------- Server ---------------------------------- */

    private static void StartServer(int port)
    {
        listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start(100);
        Thread thread = new Thread(AcceptLoop);
        thread.IsBackground = true;
        thread.Name = "Lumen HTTP";
        thread.Start();
        Log("server listening on 127.0.0.1:" + port);
    }

    private static void AcceptLoop()
    {
        while (running)
        {
            TcpClient client = null;
            try
            {
                client = listener.AcceptTcpClient();
            }
            catch (SocketException)
            {
                if (!running) break;
                continue;
            }
            catch (ObjectDisposedException)
            {
                break;
            }
            catch (InvalidOperationException)
            {
                break;
            }
            ThreadPool.QueueUserWorkItem(HandleClient, client);
        }
    }

    private static void HandleClient(object state)
    {
        TcpClient client = (TcpClient)state;
        try
        {
            client.NoDelay = true;
            client.ReceiveTimeout = 15000;
            client.SendTimeout = 60000;
            using (client)
            using (NetworkStream stream = client.GetStream())
            {
                string header = ReadHeader(stream);
                if (string.IsNullOrEmpty(header)) return;

                string[] lines = header.Split(new string[] { "\r\n" }, StringSplitOptions.None);
                string[] request = lines[0].Split(' ');
                if (request.Length < 2) return;
                string method = request[0].ToUpperInvariant();
                if (method != "GET" && method != "HEAD" && method != "POST")
                {
                    WriteText(stream, "405 Method Not Allowed", 405, "Метод не поддерживается");
                    return;
                }

                Dictionary<string, string> headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                for (int i = 1; i < lines.Length; i++)
                {
                    int colon = lines[i].IndexOf(':');
                    if (colon <= 0) continue;
                    string key = lines[i].Substring(0, colon).Trim();
                    string value = lines[i].Substring(colon + 1).Trim();
                    if (!headers.ContainsKey(key)) headers.Add(key, value);
                }

                string target = request[1];
                int query = target.IndexOf('?');
                if (query >= 0) target = target.Substring(0, query);
                string path;
                try { path = Uri.UnescapeDataString(target); }
                catch { path = target; }

                if (path == "/__lumen/ping")
                {
                    Interlocked.Exchange(ref lastPingTicks, DateTime.UtcNow.Ticks);
                    Interlocked.Exchange(ref lastByeTicks, 0);
                    WriteText(stream, "200 OK", 200, "pong");
                    return;
                }

                if (path == "/__lumen/bye")
                {
                    Interlocked.Exchange(ref lastByeTicks, DateTime.UtcNow.Ticks);
                    WriteText(stream, "200 OK", 200, "bye");
                    return;
                }

                if (path == "/__lumen")
                {
                    WriteText(stream, "200 OK", 200, "lumen-desktop");
                    return;
                }

                if (method == "POST")
                {
                    WriteText(stream, "405 Method Not Allowed", 405, "Метод не поддерживается");
                    return;
                }

                if (path.Length == 0 || path == "/") path = "/index.html";
                string relative = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string fullPath;
                try { fullPath = Path.GetFullPath(Path.Combine(AppDir, relative)); }
                catch { WriteText(stream, "404 Not Found", 404, "Не найдено"); return; }

                if (!fullPath.StartsWith(appRootFull, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                {
                    WriteText(stream, "404 Not Found", 404, "Не найдено");
                    return;
                }

                ServeFile(stream, fullPath, headers, method == "HEAD");
            }
        }
        catch (IOException) { }
        catch (SocketException) { }
        catch (ObjectDisposedException) { }
        catch (Exception error)
        {
            Log("request error: " + error.Message);
        }
    }

    private static string ReadHeader(NetworkStream stream)
    {
        List<byte> bytes = new List<byte>(2048);
        byte[] end = new byte[] { 13, 10, 13, 10 };
        int matched = 0;
        while (bytes.Count < 65536)
        {
            int value = stream.ReadByte();
            if (value < 0) break;
            byte current = (byte)value;
            bytes.Add(current);
            if (current == end[matched])
            {
                matched++;
                if (matched == end.Length) break;
            }
            else
            {
                matched = current == 13 ? 1 : 0;
            }
        }
        if (bytes.Count == 0) return null;
        return Encoding.ASCII.GetString(bytes.ToArray());
    }

    private static void ServeFile(NetworkStream stream, string fullPath, Dictionary<string, string> headers, bool headOnly)
    {
        FileInfo info = new FileInfo(fullPath);
        long length = info.Length;
        string extension = Path.GetExtension(fullPath);
        string contentType = ContentType(extension);
        long start = 0;
        long end = length > 0 ? length - 1 : 0;
        bool partial = false;

        string range;
        if (headers.TryGetValue("Range", out range) && !string.IsNullOrEmpty(range) &&
            range.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase))
        {
            string spec = range.Substring(6).Trim();
            if (spec.IndexOf(',') < 0 && spec.IndexOf('-') >= 0)
            {
                string[] bounds = spec.Split('-');
                if (bounds[0].Length == 0)
                {
                    long suffix;
                    if (long.TryParse(bounds[1], out suffix) && suffix > 0 && length > 0)
                    {
                        start = Math.Max(0, length - suffix);
                        end = length - 1;
                        partial = true;
                    }
                }
                else
                {
                    long parsedStart;
                    if (long.TryParse(bounds[0], out parsedStart))
                    {
                        start = parsedStart;
                        if (bounds[1].Length > 0)
                        {
                            long parsedEnd;
                            if (!long.TryParse(bounds[1], out parsedEnd)) parsedEnd = length - 1;
                            end = parsedEnd;
                        }
                        else
                        {
                            end = length - 1;
                        }
                        if (start < 0) start = 0;
                        if (end >= length) end = length - 1;
                        if (length > 0 && start <= end) partial = true;
                    }
                }
            }

            if (!partial)
            {
                string rangeHead = "HTTP/1.1 416 Range Not Satisfiable\r\n" +
                    "Content-Range: bytes */" + length + "\r\n" +
                    "Content-Length: 0\r\n" +
                    "Connection: close\r\n\r\n";
                byte[] rangeBytes = Encoding.ASCII.GetBytes(rangeHead);
                stream.Write(rangeBytes, 0, rangeBytes.Length);
                return;
            }
        }

        long responseLength = partial ? end - start + 1 : length;
        string status = partial ? "206 Partial Content" : "200 OK";
        StringBuilder response = new StringBuilder();
        response.Append("HTTP/1.1 ").Append(status).Append("\r\n");
        response.Append("Content-Type: ").Append(contentType).Append("\r\n");
        response.Append("Content-Length: ").Append(responseLength).Append("\r\n");
        response.Append("Accept-Ranges: bytes\r\n");
        response.Append("Cache-Control: no-cache\r\n");
        response.Append("X-Content-Type-Options: nosniff\r\n");
        response.Append("Connection: close\r\n");
        if (partial)
        {
            response.Append("Content-Range: bytes ").Append(start).Append("-").Append(end)
                .Append("/").Append(length).Append("\r\n");
        }
        response.Append("\r\n");

        byte[] responseHead = Encoding.ASCII.GetBytes(response.ToString());
        stream.Write(responseHead, 0, responseHead.Length);
        if (headOnly || responseLength == 0) return;

        using (FileStream file = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
        {
            file.Seek(start, SeekOrigin.Begin);
            byte[] buffer = new byte[65536];
            long remaining = responseLength;
            while (remaining > 0)
            {
                int want = remaining > buffer.Length ? buffer.Length : (int)remaining;
                int read = file.Read(buffer, 0, want);
                if (read <= 0) break;
                stream.Write(buffer, 0, read);
                remaining -= read;
            }
        }
    }

    private static void WriteText(NetworkStream stream, string status, int code, string text)
    {
        byte[] body = Encoding.UTF8.GetBytes(text);
        string head = "HTTP/1.1 " + status + "\r\n" +
            "Content-Type: text/plain; charset=utf-8\r\n" +
            "Content-Length: " + body.Length + "\r\n" +
            "Cache-Control: no-cache\r\n" +
            "Connection: close\r\n\r\n";
        byte[] headBytes = Encoding.ASCII.GetBytes(head);
        stream.Write(headBytes, 0, headBytes.Length);
        stream.Write(body, 0, body.Length);
    }

    private static string ContentType(string extension)
    {
        switch (extension.ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".js": return "text/javascript; charset=utf-8";
            case ".json": return "application/json; charset=utf-8";
            case ".webmanifest": return "application/manifest+json; charset=utf-8";
            case ".svg": return "image/svg+xml";
            case ".png": return "image/png";
            case ".jpg":
            case ".jpeg": return "image/jpeg";
            case ".webp": return "image/webp";
            case ".ico": return "image/x-icon";
            case ".woff2": return "font/woff2";
            case ".woff": return "font/woff";
            case ".wav": return "audio/wav";
            case ".mp3": return "audio/mpeg";
            case ".m4a": return "audio/mp4";
            case ".flac": return "audio/flac";
            case ".ogg": return "audio/ogg";
            case ".txt": return "text/plain; charset=utf-8";
            default: return "application/octet-stream";
        }
    }

    private static bool ProbeServer(int port)
    {
        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/__lumen");
            request.Proxy = null;
            request.Timeout = 1500;
            request.ReadWriteTimeout = 1500;
            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            using (StreamReader reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8))
            {
                return reader.ReadToEnd().IndexOf("lumen", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        }
        catch
        {
            return false;
        }
    }

    private static void WaitForServer(int port, int timeoutMs)
    {
        int waited = 0;
        while (waited < timeoutMs)
        {
            if (ProbeServer(port)) return;
            Thread.Sleep(250);
            waited += 250;
        }
    }

    /* ------------------------------- Browser --------------------------------- */

    private static void LaunchEdge(int port, bool desktop)
    {
        string url = "http://127.0.0.1:" + port + "/";
        string edge = FindEdge();
        if (edge == null)
        {
            Log("Edge not found, opening default browser");
            try { Process.Start(url); } catch (Exception error) { Log("browser error: " + error.Message); }
            MessageBox.Show(
                "Lumen открыт в браузере по умолчанию.\n\nНажмите OK, чтобы остановить локальный сервер.",
                "Lumen", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        Directory.CreateDirectory(ProfileDir);
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        int width;
        int height;
        if (desktop)
        {
            width = Math.Min(1440, Math.Max(1120, area.Width - 120));
            height = Math.Min(940, Math.Max(720, area.Height - 90));
        }
        else
        {
            width = Math.Min(1240, Math.Max(1024, area.Width - 150));
            height = Math.Min(860, Math.Max(660, area.Height - 100));
        }
        int left = area.Left + Math.Max(0, (area.Width - width) / 2);
        int top = area.Top + Math.Max(0, (area.Height - height) / 2);

        string arguments =
            "--app=" + url +
            " --user-data-dir=\"" + ProfileDir + "\"" +
            " --window-size=" + width + "," + height +
            " --window-position=" + left + "," + top +
            " --no-first-run --no-default-browser-check --disable-sync" +
            " --disable-background-mode --disable-background-networking" +
            " --disable-features=msEdgeSidebarV2,msEdgeUndoBar,Translate";

        Interlocked.Exchange(ref lastPingTicks, 0);
        Interlocked.Exchange(ref lastByeTicks, 0);
        Log("launching Edge " + width + "x" + height + " at " + left + "," + top);
        ProcessStartInfo info = new ProcessStartInfo(edge, arguments);
        info.UseShellExecute = false;
        info.WorkingDirectory = Path.GetDirectoryName(edge);
        Process browser = Process.Start(info);
        if (browser == null) throw new InvalidOperationException("Edge не запустился.");
        Log("edge pid " + browser.Id);

        // Edge's launcher process can exit immediately while the real app
        // window keeps running in another process. Never stop the local
        // server just because the first process went away: wait for the
        // page's heartbeat instead.
        long started = DateTime.UtcNow.Ticks;
        bool sawPing = false;
        while (running)
        {
            long ping = Interlocked.Read(ref lastPingTicks);
            long bye = Interlocked.Read(ref lastByeTicks);
            long now = DateTime.UtcNow.Ticks;
            if (ping > 0) sawPing = true;

            if (bye > 0 && now - bye > TimeSpan.FromSeconds(8).Ticks)
            {
                Log("page closed");
                break;
            }
            if (sawPing && now - ping > TimeSpan.FromSeconds(90).Ticks)
            {
                Log("heartbeat timeout");
                break;
            }
            if (!sawPing && now - started > TimeSpan.FromSeconds(75).Ticks)
            {
                Log("edge window did not report ready");
                break;
            }

            try
            {
                if (browser.HasExited) { /* the window may live in another process */ }
            }
            catch { }
            Thread.Sleep(500);
        }
        Log("edge window closed");
    }

    private static string FindEdge()
    {
        List<string> candidates = new List<string>();
        string programFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (!string.IsNullOrEmpty(programFilesX86))
        {
            candidates.Add(Path.Combine(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"));
        }
        if (!string.IsNullOrEmpty(programFiles))
        {
            candidates.Add(Path.Combine(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"));
        }
        if (!string.IsNullOrEmpty(localAppData))
        {
            candidates.Add(Path.Combine(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"));
        }
        foreach (string candidate in candidates)
        {
            if (File.Exists(candidate)) return candidate;
        }
        try
        {
            using (RegistryKey key = Registry.LocalMachine.OpenSubKey(
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe"))
            {
                if (key != null)
                {
                    string path = key.GetValue(string.Empty) as string;
                    if (!string.IsNullOrEmpty(path) && File.Exists(path)) return path;
                }
            }
        }
        catch { }
        return null;
    }

    /* -------------------------------- Log ------------------------------------ */

    private static void Log(string message)
    {
        try
        {
            lock (LogLock)
            {
                File.AppendAllText(LogPath,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + message + Environment.NewLine,
                    new UTF8Encoding(false));
            }
        }
        catch { }
    }

    private static void TrimLog()
    {
        try
        {
            FileInfo info = new FileInfo(LogPath);
            if (info.Exists && info.Length > 512 * 1024)
            {
                File.Delete(LogPath);
            }
        }
        catch { }
    }
}
