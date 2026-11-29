package com.lumen.player;

import android.annotation.SuppressLint;
import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 1002;
    private static final int AUDIO_PERMISSION_REQUEST = 1003;
    private static final int WINDOW_BACKGROUND = Color.rgb(0, 0, 0);
    private static final String[][] LAUNCHER_ALIASES = {
            {"spark", "LogoSpark"},
            {"wave", "LogoWave"},
            {"disc", "LogoDisc"},
            {"moon", "LogoMoon"},
            {"flower", "LogoFlower"},
            {"orbit", "LogoOrbit"},
            {"heart", "LogoHeart"},
            {"equalizer", "LogoEqualizer"},
            {"star", "LogoStar"},
            {"prism", "LogoPrism"},
    };
    private WebView webView;
    private AssetServer server;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingAudioPermission;
    private boolean iconSwitchScheduled;
    private String launchedAlias = "";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        ComponentName launchComponent = getIntent() == null ? null : getIntent().getComponent();
        if (launchComponent != null) launchedAlias = launchComponent.getClassName();
        // The manifest installs LogoSpark by default while the app data keeps
        // the last chosen icon. Trust the alias that actually launched this
        // task so a reinstall cannot leave two launcher entries enabled.
        for (String[] alias : LAUNCHER_ALIASES) {
            if (isLaunchedAlias(alias[1])) {
                getSharedPreferences("lumen-launcher", MODE_PRIVATE)
                        .edit().putString("applied", alias[0]).apply();
                break;
            }
        }

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.clearFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        window.setStatusBarColor(WINDOW_BACKGROUND);
        window.setNavigationBarColor(WINDOW_BACKGROUND);
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attributes = window.getAttributes();
            attributes.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(attributes);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            // Draw the surface behind the bars, then inset the actual app content.
            window.setDecorFitsSystemWindows(false);
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }

        server = new AssetServer(this, "www");
        try {
            server.start();
        } catch (IOException error) {
            throw new RuntimeException("Unable to start the local asset server", error);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(WINDOW_BACKGROUND);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // A native app does not draw desktop-style scrollbars over its content.
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 21) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }
        webView.addJavascriptInterface(new NativeBridge(), "LumenNative");
        webView.addJavascriptInterface(new LauncherBridge(), "LumenLauncher");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                // Karaoke needs the microphone; nothing else is requested by
                // the web app, so unknown resources are denied.
                boolean audioOnly = true;
                for (String resource : request.getResources()) {
                    if (!"android.webkit.resource.AUDIO_CAPTURE".equals(resource)) {
                        audioOnly = false;
                    }
                }
                final boolean grantAudio = audioOnly;
                if (grantAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    pendingAudioPermission = request;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, AUDIO_PERMISSION_REQUEST);
                    return;
                }
                runOnUiThread(() -> {
                    if (grantAudio) request.grant(request.getResources());
                    else request.deny();
                });
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                android.util.Log.d("LumenWeb", message.message() + " @" + message.lineNumber());
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = params.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException error) {
                    filePathCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openExternally(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternally(Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // The page styles a desktop scrollbar; remove it inside the app.
                view.evaluateJavascript(
                        "(function(){var id='lumen-native-scrollbars';"
                                + "if(document.getElementById(id))return;"
                                + "var s=document.createElement('style');s.id=id;"
                                + "s.textContent='@media (max-width:900px){"
                                + "html,body,.screen-scroll,.sheet,.queue-list{"
                                + "scrollbar-width:none!important}"
                                + "*::-webkit-scrollbar{display:none!important;"
                                + "width:0!important;height:0!important}}';"
                                + "document.head.appendChild(s);})()",
                        null);
            }
        });

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(WINDOW_BACKGROUND);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            int left;
            int top;
            int right;
            int bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                int types = WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime();
                Insets bars = windowInsets.getInsets(types);
                left = bars.left;
                top = bars.top;
                right = bars.right;
                bottom = bars.bottom;
            } else {
                left = windowInsets.getSystemWindowInsetLeft();
                top = windowInsets.getSystemWindowInsetTop();
                right = windowInsets.getSystemWindowInsetRight();
                bottom = windowInsets.getSystemWindowInsetBottom();
            }
            view.setPadding(left, top, right, bottom);
            return windowInsets;
        });
        setContentView(root);
        root.requestApplyInsets();
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_PERMISSION_REQUEST);
        }
        webView.loadUrl("http://127.0.0.1:" + server.getPort() + "/");
    }

    private final class NativeBridge {
        @JavascriptInterface
        public String proxyBase() {
            return server == null ? "" : "http://127.0.0.1:" + server.getPort() + "/proxy?url=";
        }

        @JavascriptInterface
        public void setPlaying(boolean playing, String title, String artist) {
            runOnUiThread(() -> updatePlaybackService(playing, title, artist));
        }
    }

    private void updatePlaybackService(boolean playing, String title, String artist) {
        Intent intent = new Intent(this, PlaybackService.class);
        if (playing) {
            intent.setAction(PlaybackService.ACTION_START);
            intent.putExtra(PlaybackService.EXTRA_TITLE, title == null ? "Lumen" : title);
            intent.putExtra(PlaybackService.EXTRA_ARTIST, artist == null ? "" : artist);
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
            else startService(intent);
        } else {
            intent.setAction(PlaybackService.ACTION_STOP);
            try {
                stopService(intent);
            } catch (Exception ignored) {
                // Service is already gone.
            }
        }
    }

    private final class LauncherBridge {
        @JavascriptInterface
        public void setLogo(String id) {
            final String normalized = normalizeLogoId(id);
            runOnUiThread(() -> applyLauncherIcon(normalized));
        }
    }

    private static String normalizeLogoId(String id) {
        String value = id == null ? "" : id.trim().toLowerCase(java.util.Locale.ROOT);
        for (String[] alias : LAUNCHER_ALIASES) {
            if (alias[0].equals(value)) return value;
        }
        return "spark";
    }

    private void applyLauncherIcon(String id) {
        final SharedPreferences prefs = getSharedPreferences("lumen-launcher", MODE_PRIVATE);
        String applied = prefs.getString("applied", "spark");
        String targetAlias = null;
        for (String[] alias : LAUNCHER_ALIASES) {
            if (alias[0].equals(id)) {
                targetAlias = alias[1];
                break;
            }
        }
        if (targetAlias == null) return;

        // Enable the requested launcher entry first. The old entry stays until
        // the new task is ready, otherwise Android tears down the running app.
        setAliasState(targetAlias, true);
        if (id.equals(applied)) {
            // Clean aliases left behind by an interrupted switch, but never
            // disable the entry that launched the running task.
            for (String[] alias : LAUNCHER_ALIASES) {
                if (!alias[1].equals(targetAlias) && !isLaunchedAlias(alias[1])) {
                    setAliasState(alias[1], false);
                }
            }
            return;
        }
        if (iconSwitchScheduled) return;
        iconSwitchScheduled = true;
        prefs.edit().putString("applied", id).apply();

        final String nextAlias = targetAlias;
        Toast.makeText(this, "Иконка обновлена", Toast.LENGTH_SHORT).show();
        // A launcher alias can only be changed by retiring the task that uses
        // it. Close Lumen cleanly, then disable the previous aliases when no
        // activity is attached, so Android cannot lose the task mid-switch.
        scheduleRelaunch(nextAlias);
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (Build.VERSION.SDK_INT >= 21) finishAndRemoveTask();
            else finish();
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                for (String[] alias : LAUNCHER_ALIASES) {
                    if (!alias[1].equals(nextAlias)) setAliasState(alias[1], false);
                }
            }, 420);
        }, 520);
    }

    private void scheduleRelaunch(String aliasName) {
        Intent intent = new Intent(Intent.ACTION_MAIN);
        intent.setComponent(new ComponentName(this, getPackageName() + "." + aliasName));
        intent.addCategory(Intent.CATEGORY_LAUNCHER);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getActivity(this, 1201, intent, flags);
        AlarmManager alarms = (AlarmManager) getSystemService(ALARM_SERVICE);
        if (alarms == null) return;
        try {
            // The switch closes the old task; let the system reopen Lumen with
            // the new icon instead of dropping the listener onto the launcher.
            alarms.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + 1500, pending);
        } catch (Exception ignored) {
            // The icon is already changed; the listener can open Lumen again.
        }
    }

    private boolean isLaunchedAlias(String aliasName) {
        return launchedAlias != null && launchedAlias.endsWith("." + aliasName);
    }

    private void setAliasState(String aliasName, boolean enabled) {
        ComponentName component = new ComponentName(this, getPackageName() + "." + aliasName);
        int state = enabled
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        try {
            getPackageManager().setComponentEnabledSetting(
                    component, state, PackageManager.DONT_KILL_APP);
        } catch (Exception ignored) {
            // Alias may be missing in a stripped build; the current icon stays.
        }
    }

    private boolean openExternally(Uri uri) {
        String host = uri.getHost();
        if (host == null || "127.0.0.1".equals(host) || "localhost".equals(host)) {
            return false;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
            // No app can handle this link.
        }
        return true;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == AUDIO_PERMISSION_REQUEST) {
            PermissionRequest request = pendingAudioPermission;
            pendingAudioPermission = null;
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (request != null) {
                if (granted) request.grant(request.getResources());
                else request.deny();
            }
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback == null) {
                super.onActivityResult(requestCode, resultCode, data);
                return;
            }
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){try{return window.LumenBack?window.LumenBack():false}catch(e){return false}})()",
                value -> {
                    boolean handled = value != null && "true".equals(value.replace("\"", ""));
                    if (!handled) {
                        if (webView.canGoBack()) {
                            webView.goBack();
                        } else {
                            finish();
                        }
                    }
                });
    }

    @Override
    protected void onDestroy() {
        try {
            stopService(new Intent(this, PlaybackService.class));
        } catch (Exception ignored) {
            // Nothing to stop.
        }
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        if (server != null) {
            server.stop();
            server = null;
        }
        super.onDestroy();
    }
}
