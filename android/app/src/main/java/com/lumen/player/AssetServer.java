package com.lumen.player;

import android.content.Context;
import android.content.res.AssetManager;
import android.util.Log;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Serves the bundled web app from a loopback HTTP origin so that WebView gets a
 * secure context: service workers, IndexedDB and cross-origin fetches work.
 */
final class AssetServer {
    private static final int PREFERRED_PORT = 47821;
    private static final int MAX_PROXY_BYTES = 8 * 1024 * 1024;
    private static final Set<String> PROXY_HOSTS = new HashSet<>(Arrays.asList(
            "api.spotify.com",
            "open.spotify.com",
            "api-v2.soundcloud.com",
            "soundcloud.com",
            "www.soundcloud.com",
            "w.soundcloud.com",
            "playback.media-streaming.soundcloud.cloud",
            "music.youtube.com",
            "www.youtube.com",
            "youtube.com",
            "i.ytimg.com"
    ));
    private final AssetManager assets;
    private final String root;
    private final ExecutorService workers = Executors.newFixedThreadPool(4);
    private ServerSocket socket;
    private Thread thread;
    private volatile boolean running;
    private int port;

    AssetServer(Context context, String root) {
        this.assets = context.getAssets();
        this.root = root;
    }

    int getPort() {
        return port;
    }

    void start() throws IOException {
        InetAddress loopback = InetAddress.getByName("127.0.0.1");
        ServerSocket candidate = new ServerSocket();
        candidate.setReuseAddress(true);
        try {
            // A stable origin keeps IndexedDB, localStorage and the service worker
            // alive between launches. The fallback keeps the app usable if the
            // preferred loopback port is already taken.
            candidate.bind(new InetSocketAddress(loopback, PREFERRED_PORT), 32);
        } catch (IOException busy) {
            candidate.close();
            candidate = new ServerSocket();
            candidate.setReuseAddress(true);
            candidate.bind(new InetSocketAddress(loopback, 0), 32);
        }
        socket = candidate;
        port = socket.getLocalPort();
        running = true;
        thread = new Thread(() -> {
            while (running) {
                try {
                    final Socket client = socket.accept();
                    workers.execute(() -> handle(client));
                } catch (IOException error) {
                    if (running) Log.w("LumenAssets", "accept failed", error);
                }
            }
        }, "lumen-assets");
        thread.setDaemon(true);
        thread.start();
        Log.d("LumenAssets", "serving at http://127.0.0.1:" + port + "/");
    }

    void stop() {
        running = false;
        try {
            if (socket != null) socket.close();
        } catch (IOException ignored) {
        }
        workers.shutdownNow();
    }

    private void handle(Socket client) {
        try (Socket connection = client) {
            connection.setSoTimeout(15000);
            InputStream input = connection.getInputStream();
            String requestLine = readLine(input);
            if (requestLine == null || requestLine.isEmpty()) return;
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0].toUpperCase(Locale.ROOT);
            String rawTarget = parts[1];

            Map<String, String> headers = new HashMap<>();
            String line;
            while ((line = readLine(input)) != null && !line.isEmpty()) {
                int colon = line.indexOf(':');
                if (colon > 0) {
                    headers.put(line.substring(0, colon).trim().toLowerCase(Locale.ROOT), line.substring(colon + 1).trim());
                }
            }

            String rawQuery = "";
            int query = rawTarget.indexOf('?');
            if (query >= 0) {
                rawQuery = rawTarget.substring(query + 1);
                rawTarget = rawTarget.substring(0, query);
            }
            String path = URLDecoder.decode(rawTarget, StandardCharsets.UTF_8.name());
            if (path.equals("/proxy")) {
                handleProxy(connection, rawQuery, method);
                return;
            }
            if (path.equals("/") || path.isEmpty()) path = "/index.html";
            if (path.contains("..")) {
                respond(connection, 403, "Forbidden", "text/plain; charset=utf-8", "Forbidden".getBytes(StandardCharsets.UTF_8), null, method);
                return;
            }

            byte[] data;
            try (InputStream asset = assets.open(root + path)) {
                data = readAll(asset);
            } catch (IOException missing) {
                byte[] message = ("Not found: " + path).getBytes(StandardCharsets.UTF_8);
                respond(connection, 404, "Not Found", "text/plain; charset=utf-8", message, null, method);
                return;
            }
            respond(connection, 200, "OK", contentType(path), data, headers.get("range"), method);
        } catch (Exception error) {
            Log.w("LumenAssets", "request failed", error);
        }
    }

    private void handleProxy(Socket connection, String rawQuery, String method) throws IOException {
        String target = null;
        for (String part : rawQuery.split("&")) {
            int equals = part.indexOf('=');
            if (equals <= 0) continue;
            String key = URLDecoder.decode(part.substring(0, equals), StandardCharsets.UTF_8.name());
            if (!"url".equals(key)) continue;
            target = URLDecoder.decode(part.substring(equals + 1), StandardCharsets.UTF_8.name());
        }
        if (target == null || target.isEmpty()) {
            respond(connection, 400, "Bad Request", "application/json; charset=utf-8",
                    "{\"error\":\"missing-url\"}".getBytes(StandardCharsets.UTF_8), null, method);
            return;
        }

        HttpURLConnection remote = null;
        try {
            remote = openProxy(target);
            int status = remote.getResponseCode();
            InputStream stream = status >= 400 ? remote.getErrorStream() : remote.getInputStream();
            byte[] body = stream == null ? new byte[0] : readLimited(stream, MAX_PROXY_BYTES);
            String type = remote.getContentType();
            if (type == null || type.isEmpty()) {
                type = target.contains("soundcloud.com") ? "application/json; charset=utf-8" : "text/html; charset=utf-8";
            }
            type = type.replace("\r", "").replace("\n", "");
            respond(connection, status, status == 200 ? "OK" : "Upstream", type, body, null, method);
        } catch (Exception error) {
            byte[] body = ("{\"error\":\"" + error.getClass().getSimpleName() + "\"}").getBytes(StandardCharsets.UTF_8);
            respond(connection, 502, "Bad Gateway", "application/json; charset=utf-8", body, null, method);
        } finally {
            if (remote != null) remote.disconnect();
        }
    }

    private static HttpURLConnection openProxy(String target) throws IOException {
        URL url = new URL(target);
        for (int hop = 0; hop < 4; hop += 1) {
            if (!"https".equalsIgnoreCase(url.getProtocol())
                    || !PROXY_HOSTS.contains(url.getHost().toLowerCase(Locale.ROOT))) {
                throw new IOException("blocked-host");
            }
            HttpURLConnection remote = (HttpURLConnection) url.openConnection();
            remote.setConnectTimeout(12000);
            remote.setReadTimeout(18000);
            remote.setInstanceFollowRedirects(false);
            remote.setRequestProperty("User-Agent",
                    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36");
            remote.setRequestProperty("Accept", "application/json,text/html;q=0.9,*/*;q=0.8");
            remote.setRequestProperty("Accept-Language", "ru-RU,ru;q=0.9,en;q=0.8");
            remote.setRequestProperty("Accept-Encoding", "identity");
            int status = remote.getResponseCode();
            if (status >= 300 && status < 400) {
                String location = remote.getHeaderField("Location");
                remote.disconnect();
                if (location == null) throw new IOException("redirect");
                url = new URL(url, location);
                continue;
            }
            return remote;
        }
        throw new IOException("too-many-redirects");
    }

    private void respond(Socket connection, int status, String reason, String type, byte[] data,
                         String rangeHeader, String method) throws IOException {
        int start = 0;
        int end = data.length - 1;
        boolean partial = false;
        if (rangeHeader != null && rangeHeader.startsWith("bytes=")) {
            String[] range = rangeHeader.substring(6).split("-", 2);
            try {
                if (!range[0].isEmpty()) start = Integer.parseInt(range[0].trim());
                if (range.length > 1 && !range[1].isEmpty()) end = Integer.parseInt(range[1].trim());
                end = Math.min(end, data.length - 1);
                if (start >= 0 && start <= end) {
                    partial = true;
                } else {
                    start = 0;
                    end = data.length - 1;
                }
            } catch (NumberFormatException ignored) {
                start = 0;
                end = data.length - 1;
            }
        }
        int length = end - start + 1;
        BufferedOutputStream output = new BufferedOutputStream(connection.getOutputStream());
        StringBuilder head = new StringBuilder();
        head.append("HTTP/1.1 ").append(status).append(' ').append(reason).append("\r\n");
        head.append("Content-Type: ").append(type).append("\r\n");
        head.append("Content-Length: ").append(length).append("\r\n");
        head.append("Accept-Ranges: bytes\r\n");
        head.append("Cache-Control: no-cache\r\n");
        head.append("Access-Control-Allow-Origin: *\r\n");
        head.append("Connection: close\r\n");
        if (partial) {
            head.append("Content-Range: bytes ").append(start).append('-').append(end).append('/').append(data.length).append("\r\n");
        }
        head.append("\r\n");
        output.write(head.toString().getBytes(StandardCharsets.US_ASCII));
        if (!"HEAD".equals(method)) {
            output.write(data, start, length);
        }
        output.flush();
    }

    private static String contentType(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".wav")) return "audio/wav";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".m4a") || lower.endsWith(".mp4")) return "audio/mp4";
        if (lower.endsWith(".ogg") || lower.endsWith(".opus")) return "audio/ogg";
        if (lower.endsWith(".flac")) return "audio/flac";
        return "application/octet-stream";
    }

    private static String readLine(InputStream input) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        int current;
        while ((current = input.read()) != -1) {
            if (current == '\n') break;
            if (current != '\r') buffer.write(current);
        }
        if (current == -1 && buffer.size() == 0) return null;
        return buffer.toString(StandardCharsets.US_ASCII.name());
    }

    private static byte[] readAll(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int count;
        while ((count = input.read(chunk)) != -1) {
            output.write(chunk, 0, count);
        }
        return output.toByteArray();
    }

    private static byte[] readLimited(InputStream input, int limit) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int count;
        while ((count = input.read(chunk)) != -1) {
            output.write(chunk, 0, count);
            if (output.size() > limit) throw new IOException("response-too-large");
        }
        return output.toByteArray();
    }
}
