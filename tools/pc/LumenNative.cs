using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Lumen")]
[assembly: AssemblyDescription("Lumen — музыкальный плеер для Windows")]
[assembly: AssemblyProduct("Lumen")]
[assembly: AssemblyCompany("Lumen")]
[assembly: AssemblyCopyright("2026")]
[assembly: AssemblyVersion("1.5.0.0")]
[assembly: AssemblyFileVersion("1.5.0.0")]
[assembly: AssemblyInformationalVersion("1.5")]

internal static class LumenNative
{
    private const string AppTitle = "Lumen";
    private const string AppHost = "lumen.local";
    private const string ProxyHost = "lumen-proxy.local";
    private const string MutexName = "Local\\LumenDesktopNative";
    private const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;
    private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    private const int DWMWCP_ROUND = 2;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int command);

    private const int SW_RESTORE = 9;

    private static Mutex mutex;
    private static string dataRoot;
    internal static string WwwRoot;
    private static LumenAudioHost audioHost;
    private static string windowStatePath;
    private static Form form;
    private static WebView2 webView;
    private static NotifyIcon tray;
    private static ToolStripMenuItem trayPlayItem;
    private static bool allowClose;
    private static bool isFullscreen;
    private static FormBorderStyle savedBorder;
    private static FormWindowState savedState;
    private static bool darkTitle = true;
    private static readonly HttpClient httpClient = CreateHttpClient();
    private static readonly HashSet<string> proxyHosts = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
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
        "i.ytimg.com",
    };
    private static readonly HashSet<string> iconPresets = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "spark", "wave", "disc", "moon", "flower", "orbit", "heart", "equalizer", "star", "prism",
    };

    [STAThread]
    private static void Main(string[] args)
    {
        try
        {
            SetProcessDpiAwarenessContext(new IntPtr(-4));
        }
        catch
        {
        }

        bool createdNew;
        mutex = new Mutex(true, MutexName, out createdNew);
        if (!createdNew)
        {
            ActivateExistingWindow();
            return;
        }

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        dataRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Lumen");
        Directory.CreateDirectory(dataRoot);
        windowStatePath = Path.Combine(dataRoot, "window.ini");

        string www = Path.Combine(AppContext.BaseDirectory, "www");
        if (!File.Exists(Path.Combine(www, "index.html")))
        {
            MessageBox.Show(
                "Не найдена папка www рядом с Lumen.exe.\n\nРаспакуй архив Lumen полностью и запусти Lumen.exe из его папки.",
                AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        Application.ThreadException += (sender, eventArgs) => Log("thread: " + eventArgs.Exception);
        AppDomain.CurrentDomain.UnhandledException += (sender, eventArgs) => Log("domain: " + eventArgs.ExceptionObject);

        form = new Form
        {
            Text = AppTitle,
            StartPosition = FormStartPosition.CenterScreen,
            MinimumSize = new Size(1040, 680),
            Size = new Size(1440, 900),
            BackColor = Color.FromArgb(20, 18, 24),
            KeyPreview = true,
            AutoScaleMode = AutoScaleMode.Dpi,
        };
        form.Icon = LoadAppIcon();
        RestoreWindowState();
        form.HandleCreated += (sender, eventArgs) => ApplyNativeWindowStyle();
        form.Shown += async (sender, eventArgs) => await CreateWebViewAsync(www);
        form.FormClosing += (sender, eventArgs) =>
        {
            SaveWindowState();
            if (!allowClose && tray != null)
            {
                tray.Visible = false;
            }
        };
        form.Resize += (sender, eventArgs) =>
        {
            if (form.WindowState == FormWindowState.Minimized) SaveWindowState();
        };

        webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(20, 18, 24),
            AllowExternalDrop = true,
        };
        form.Controls.Add(webView);
        Application.AddMessageFilter(new ShortcutFilter());

        CreateTrayIcon();
        Application.Run(form);
    }

    private static Icon LoadAppIcon()
    {
        try
        {
            string path = Path.Combine(AppContext.BaseDirectory, "Lumen.ico");
            if (File.Exists(path)) return new Icon(path);
        }
        catch
        {
        }
        return SystemIcons.Application;
    }

    private static HttpClient CreateHttpClient()
    {
        try
        {
            ServicePointManager.SecurityProtocol =
                (SecurityProtocolType)(3072 | 768 | 192); // TLS 1.2, 1.1, 1.0
            ServicePointManager.DefaultConnectionLimit = 8;
            ServicePointManager.Expect100Continue = false;
        }
        catch
        {
        }
        HttpClient client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        client.DefaultRequestHeaders.TryAddWithoutValidation(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36");
        client.DefaultRequestHeaders.TryAddWithoutValidation(
            "Accept", "application/json,text/html;q=0.9,*/*;q=0.8");
        client.DefaultRequestHeaders.TryAddWithoutValidation("Accept-Language", "ru-RU,ru;q=0.9,en;q=0.8");
        return client;
    }

    private static string QueryValue(string query, string key)
    {
        if (string.IsNullOrEmpty(query)) return null;
        foreach (string pair in query.TrimStart('?').Split('&'))
        {
            int equals = pair.IndexOf('=');
            if (equals <= 0) continue;
            string name;
            try
            {
                name = Uri.UnescapeDataString(pair.Substring(0, equals));
            }
            catch
            {
                continue;
            }
            if (!string.Equals(name, key, StringComparison.OrdinalIgnoreCase)) continue;
            try
            {
                return Uri.UnescapeDataString(pair.Substring(equals + 1));
            }
            catch
            {
                return null;
            }
        }
        return null;
    }

    private static CoreWebView2WebResourceResponse ProxyResponse(CoreWebView2 core, int status, string reason, string body)
    {
        if (core == null) return null;
        byte[] bytes = Encoding.UTF8.GetBytes(body);
        return core.Environment.CreateWebResourceResponse(
            new MemoryStream(bytes), status, reason,
            "Content-Type: application/json; charset=utf-8\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\n");
    }

    private static async void OnWebResourceRequested(object sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
        if (args.Request.Uri.IndexOf("/__proxy", StringComparison.OrdinalIgnoreCase) < 0) return;
        Log("proxy enter: " + args.Request.Uri);
        CoreWebView2Deferral deferral = args.GetDeferral();
        try
        {
            CoreWebView2 core = webView == null ? null : webView.CoreWebView2;
            Uri request;
            if (!Uri.TryCreate(args.Request.Uri, UriKind.Absolute, out request))
            {
                args.Response = ProxyResponse(core, 400, "Bad Request", "{\"error\":\"bad-request\"}");
                return;
            }
            string target = QueryValue(request.Query, "url");
            Uri targetUri;
            if (!Uri.TryCreate(target, UriKind.Absolute, out targetUri)
                || targetUri.Scheme != Uri.UriSchemeHttps
                || !proxyHosts.Contains(targetUri.Host))
            {
                Log("proxy blocked: " + (target ?? "null"));
                args.Response = ProxyResponse(core, 403, "Forbidden", "{\"error\":\"blocked-host\"}");
                return;
            }
            Log("proxy fetch: " + targetUri);
            using (HttpResponseMessage response = await httpClient.GetAsync(targetUri))
            {
                byte[] body = await response.Content.ReadAsByteArrayAsync();
                Log("proxy got: " + (int)response.StatusCode + " " + body.Length);
                string contentType = response.Content.Headers.ContentType == null
                    ? "application/json; charset=utf-8"
                    : response.Content.Headers.ContentType.ToString();
                string headers = "Content-Type: " + contentType + "\r\n"
                    + "Access-Control-Allow-Origin: *\r\n"
                    + "Cache-Control: no-store\r\n";
                args.Response = core.Environment.CreateWebResourceResponse(
                    new MemoryStream(body),
                    (int)response.StatusCode,
                    string.IsNullOrWhiteSpace(response.ReasonPhrase) ? "Upstream" : response.ReasonPhrase,
                    headers);
                Log("proxy response set");
            }
        }
        catch (Exception error)
        {
            Log("proxy: " + error);
            try
            {
                args.Response = ProxyResponse(webView == null ? null : webView.CoreWebView2, 502, "Bad Gateway",
                    "{\"error\":\"proxy-unavailable\"}");
            }
            catch
            {
            }
        }
        finally
        {
            deferral.Complete();
        }
    }

    private static void ApplyNativeWindowStyle()
    {
        try
        {
            int enabled = darkTitle ? 1 : 0;
            DwmSetWindowAttribute(form.Handle, DWMWA_USE_IMMERSIVE_DARK_MODE, ref enabled, sizeof(int));
            int corner = DWMWCP_ROUND;
            DwmSetWindowAttribute(form.Handle, DWMWA_WINDOW_CORNER_PREFERENCE, ref corner, sizeof(int));
        }
        catch
        {
        }
    }

    private static async System.Threading.Tasks.Task CreateWebViewAsync(string www)
    {
        try
        {
            string profile = Path.Combine(dataRoot, "WebView2");
            Directory.CreateDirectory(profile);
            CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, profile);
            await webView.EnsureCoreWebView2Async(environment);

            CoreWebView2 core = webView.CoreWebView2;
            WwwRoot = www;
            core.SetVirtualHostNameToFolderMapping(AppHost, www, CoreWebView2HostResourceAccessKind.DenyCors);

            try
            {
                audioHost = new LumenAudioHost();
                core.AddHostObjectToScript("lumenAudio", audioHost);
            }
            catch (Exception error)
            {
                Log("native audio bridge: " + error.Message);
                audioHost = null;
            }

            CoreWebView2Settings settings = core.Settings;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreDevToolsEnabled = Environment.GetEnvironmentVariable("LUMEN_DEV") == "1";
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.IsGeneralAutofillEnabled = false;
            settings.IsPasswordAutosaveEnabled = false;
            settings.IsBuiltInErrorPageEnabled = true;
            settings.AreDefaultScriptDialogsEnabled = true;

            core.NewWindowRequested += OnNewWindowRequested;
            core.NavigationStarting += OnNavigationStarting;
            core.WebMessageReceived += OnWebMessageReceived;
            core.AddWebResourceRequestedFilter("https://" + ProxyHost + "/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += OnWebResourceRequested;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                "window.LumenProxyBase='https://" + ProxyHost + "/__proxy?url=';");
            core.DocumentTitleChanged += (sender, args) =>
            {
                string title = core.DocumentTitle;
                if (!string.IsNullOrWhiteSpace(title) && title != AppTitle)
                {
                    form.Text = title + " — " + AppTitle;
                }
            };
            core.PermissionRequested += (sender, args) =>
            {
                if (args.PermissionKind == CoreWebView2PermissionKind.ClipboardRead)
                {
                    args.State = CoreWebView2PermissionState.Allow;
                }
                else
                {
                    args.State = CoreWebView2PermissionState.Deny;
                }
            };
            core.ProcessFailed += (sender, args) =>
            {
                Log("webview process failed: " + args.ProcessFailedKind);
                if (args.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
                {
                    MessageBox.Show(
                        "Процесс отображения Lumen завершился. Перезапусти приложение.",
                        AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };

            webView.Source = new Uri("https://" + AppHost + "/index.html");
        }
        catch (WebView2RuntimeNotFoundException)
        {
            ShowRuntimeError();
        }
        catch (Exception error)
        {
            Log("webview init: " + error);
            MessageBox.Show(
                "Не удалось запустить движок WebView2.\n\n" + error.Message +
                "\n\nУстанови Microsoft Edge WebView2 Runtime и попробуй снова.",
                AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private static void ShowRuntimeError()
    {
        DialogResult result = MessageBox.Show(
            "Для Lumen нужен компонент Microsoft Edge WebView2 Runtime.\n\n" +
            "Он уже входит в Windows 11 и большинство сборок Windows 10, но на этом компьютере не найден.\n\n" +
            "Открыть страницу загрузки?",
            AppTitle, MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
        if (result == DialogResult.Yes)
        {
            try
            {
                Process.Start(new ProcessStartInfo("https://go.microsoft.com/fwlink/p/?LinkId=2124703")
                {
                    UseShellExecute = true,
                });
            }
            catch
            {
            }
        }
    }

    private static void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs args)
    {
        Uri uri;
        if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out uri)) return;
        if (uri.Scheme == "https" && string.Equals(uri.Host, AppHost, StringComparison.OrdinalIgnoreCase)) return;
        if (uri.Scheme == "about") return;
        args.Cancel = true;
        OpenExternal(uri.ToString());
    }

    private static void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs args)
    {
        args.Handled = true;
        OpenExternal(args.Uri);
    }

    private static void OpenExternal(string url)
    {
        try
        {
            Uri uri;
            if (!Uri.TryCreate(url, UriKind.Absolute, out uri)) return;
            if (uri.Scheme != "http" && uri.Scheme != "https" && uri.Scheme != "mailto") return;
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
        }
    }

    private static void OnWebMessageReceived(object sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        string message;
        try
        {
            message = args.TryGetWebMessageAsString();
        }
        catch
        {
            return;
        }
        if (string.IsNullOrWhiteSpace(message)) return;
        if (message.StartsWith("state|", StringComparison.Ordinal))
        {
            string[] parts = message.Split(new[] { '|' }, 4);
            bool playing = parts.Length > 1 && parts[1] == "1";
            string title = parts.Length > 2 ? parts[2] : "";
            if (trayPlayItem != null)
            {
                trayPlayItem.Text = playing ? "Пауза" : "Играть";
            }
            if (tray != null)
            {
                string tip = string.IsNullOrWhiteSpace(title) ? AppTitle : AppTitle + " — " + title;
                tray.Text = tip.Length > 63 ? tip.Substring(0, 60) + "…" : tip;
            }
        }
        else if (message.StartsWith("icon|", StringComparison.Ordinal))
        {
            ApplyLauncherIcon(message.Substring(5));
        }
        else if (message == "theme|light")
        {
            darkTitle = false;
            form.BackColor = Color.FromArgb(245, 248, 244);
            webView.DefaultBackgroundColor = Color.FromArgb(245, 248, 244);
            ApplyNativeWindowStyle();
        }
        else if (message == "theme|dark")
        {
            darkTitle = true;
            form.BackColor = Color.FromArgb(20, 18, 24);
            webView.DefaultBackgroundColor = Color.FromArgb(20, 18, 24);
            ApplyNativeWindowStyle();
        }
    }

    private static void ApplyLauncherIcon(string raw)
    {
        string id = (raw ?? "").Trim().ToLowerInvariant();
        if (!iconPresets.Contains(id)) return;
        string iconPath = Path.Combine(AppContext.BaseDirectory, "www", "assets", "icons", "logo-" + id + ".ico");
        if (!File.Exists(iconPath)) iconPath = Path.Combine(AppContext.BaseDirectory, "Lumen.ico");
        if (!File.Exists(iconPath)) return;
        try
        {
            form.Icon = new Icon(iconPath);
        }
        catch (Exception error)
        {
            Log("window icon: " + error);
        }
        if (tray != null && form.Icon != null)
        {
            try
            {
                tray.Icon = form.Icon;
            }
            catch
            {
            }
        }
        UpdateShortcuts(iconPath);
    }

    private static void UpdateShortcuts(string iconPath)
    {
        List<string> shortcuts = new List<string>
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Lumen.lnk"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory), "Lumen.lnk"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Lumen.lnk"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Lumen", "Lumen.lnk"),
            Path.Combine(AppContext.BaseDirectory, "Lumen.lnk"),
        };
        foreach (string shortcut in shortcuts)
        {
            if (!File.Exists(shortcut)) continue;
            UpdateShortcut(shortcut, iconPath);
        }
    }

    private static void UpdateShortcut(string shortcutPath, string iconPath)
    {
        object shell = null;
        object shortcut = null;
        try
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            shell = Activator.CreateInstance(shellType);
            shortcut = shellType.InvokeMember(
                "CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { shortcutPath });
            if (shortcut == null) return;
            shortcut.GetType().InvokeMember(
                "IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconPath + ",0" });
            shortcut.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }
        catch (Exception error)
        {
            Log("shortcut icon " + shortcutPath + ": " + error.Message);
        }
        finally
        {
            if (shortcut != null && Marshal.IsComObject(shortcut)) Marshal.ReleaseComObject(shortcut);
            if (shell != null && Marshal.IsComObject(shell)) Marshal.ReleaseComObject(shell);
        }
    }

    private static bool OnAcceleratorKeyPressed(Keys key, bool ctrl, bool alt, bool shift)
    {
        if (key == Keys.F11)
        {
            ToggleFullscreen();
            return true;
        }
        if (key == Keys.Escape && isFullscreen)
        {
            ToggleFullscreen();
            return true;
        }
        if (key == Keys.F5)
        {
            webView.Reload();
            return true;
        }
        if (key == Keys.Q && ctrl)
        {
            allowClose = true;
            form.Close();
            return true;
        }
        if (key == Keys.Left && alt)
        {
            webView.ExecuteScriptAsync("window.LumenBack ? window.LumenBack() : false");
            return true;
        }
        if (key == Keys.I && ctrl && shift && Environment.GetEnvironmentVariable("LUMEN_DEV") == "1")
        {
            webView.CoreWebView2.OpenDevToolsWindow();
            return true;
        }
        return false;
    }

    private sealed class ShortcutFilter : IMessageFilter
    {
        public bool PreFilterMessage(ref Message message)
        {
            if (message.Msg != 0x100 && message.Msg != 0x104) return false;
            Keys key = (Keys)(int)message.WParam;
            bool ctrl = (Control.ModifierKeys & Keys.Control) == Keys.Control;
            bool alt = (Control.ModifierKeys & Keys.Alt) == Keys.Alt;
            bool shift = (Control.ModifierKeys & Keys.Shift) == Keys.Shift;
            return OnAcceleratorKeyPressed(key, ctrl, alt, shift);
        }
    }

    private static void ToggleFullscreen()
    {
        if (!isFullscreen)
        {
            savedBorder = form.FormBorderStyle;
            savedState = form.WindowState;
            form.FormBorderStyle = FormBorderStyle.None;
            form.WindowState = FormWindowState.Normal;
            form.WindowState = FormWindowState.Maximized;
            isFullscreen = true;
        }
        else
        {
            form.WindowState = FormWindowState.Normal;
            form.FormBorderStyle = savedBorder;
            form.WindowState = savedState;
            isFullscreen = false;
        }
    }

    private static void CreateTrayIcon()
    {
        try
        {
            ContextMenuStrip menu = new ContextMenuStrip();
            menu.Items.Add("Открыть Lumen", null, (sender, args) => ShowWindow());

            trayPlayItem = new ToolStripMenuItem("Играть", null, (sender, args) => SendCommand("toggle"));
            menu.Items.Add(trayPlayItem);
            menu.Items.Add("Следующий трек", null, (sender, args) => SendCommand("next"));
            menu.Items.Add("Предыдущий трек", null, (sender, args) => SendCommand("prev"));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Выход", null, (sender, args) =>
            {
                allowClose = true;
                form.Close();
            });

            tray = new NotifyIcon
            {
                Icon = form.Icon,
                Text = AppTitle,
                Visible = true,
                ContextMenuStrip = menu,
            };
            tray.DoubleClick += (sender, args) => ShowWindow();
        }
        catch (Exception error)
        {
            Log("tray: " + error);
        }
    }

    private static void ShowWindow()
    {
        if (form == null) return;
        if (form.WindowState == FormWindowState.Minimized) form.WindowState = FormWindowState.Normal;
        form.Show();
        form.Activate();
        SetForegroundWindow(form.Handle);
    }

    private static void SendCommand(string command)
    {
        if (webView == null || webView.CoreWebView2 == null) return;
        string script = "window.LumenNativeCommand && window.LumenNativeCommand('" + command + "')";
        webView.ExecuteScriptAsync(script);
    }

    private static void ActivateExistingWindow()
    {
        try
        {
            Process current = Process.GetCurrentProcess();
            foreach (Process process in Process.GetProcessesByName(current.ProcessName))
            {
                if (process.Id == current.Id) continue;
                IntPtr handle = process.MainWindowHandle;
                if (handle != IntPtr.Zero)
                {
                    ShowWindow(handle, SW_RESTORE);
                    SetForegroundWindow(handle);
                    break;
                }
            }
        }
        catch
        {
        }
    }

    /* ------------------------------ Window state ------------------------------ */

    private static void RestoreWindowState()
    {
        try
        {
            if (!File.Exists(windowStatePath)) return;
            string[] parts = File.ReadAllText(windowStatePath).Split(';');
            if (parts.Length < 5) return;
            int x, y, width, height;
            if (!int.TryParse(parts[0], out x) || !int.TryParse(parts[1], out y) ||
                !int.TryParse(parts[2], out width) || !int.TryParse(parts[3], out height)) return;
            Rectangle bounds = new Rectangle(x, y, Math.Max(width, 1040), Math.Max(height, 680));
            bool visible = false;
            foreach (Screen screen in Screen.AllScreens)
            {
                if (screen.WorkingArea.IntersectsWith(bounds))
                {
                    visible = true;
                    break;
                }
            }
            if (!visible) return;
            form.StartPosition = FormStartPosition.Manual;
            form.Bounds = bounds;
            if (parts[4] == "1") form.WindowState = FormWindowState.Maximized;
        }
        catch
        {
        }
    }

    private static void SaveWindowState()
    {
        try
        {
            Rectangle bounds = form.WindowState == FormWindowState.Normal ? form.Bounds : form.RestoreBounds;
            bool maximized = form.WindowState == FormWindowState.Maximized;
            File.WriteAllText(windowStatePath,
                bounds.X + ";" + bounds.Y + ";" + bounds.Width + ";" + bounds.Height + ";" + (maximized ? "1" : "0"),
                Encoding.UTF8);
        }
        catch
        {
        }
    }

    private static void Log(string message)
    {
        try
        {
            File.AppendAllText(
                Path.Combine(dataRoot ?? Path.GetTempPath(), "lumen-native.log"),
                DateTime.Now.ToString("s") + "  " + message + Environment.NewLine,
                Encoding.UTF8);
        }
        catch
        {
        }
    }
}
