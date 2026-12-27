package app.bloomstudio;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://bloomstudioapp.github.io/";
    private WebView web;
    private boolean askedPermissions = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try { createChannel(); } catch (Throwable ignored) { }
        try {
            setupWebView();
        } catch (Throwable t) {
            web = null;
            showFallback();
        }
        if (web != null) {
            try { openFromIntent(getIntent()); } catch (Throwable ignored) { }
        }
    }

    private void setupWebView() {
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setAllowFileAccess(true);

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        try { request.grant(request.getResources()); } catch (Throwable e) { /* ignore */ }
                    }
                });
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String host = u.getHost();
                if (host != null && host.equals("bloomstudioapp.github.io")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Throwable e) { /* ignore */ }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!askedPermissions) {
                    askedPermissions = true;
                    requestAppPermissions();
                }
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(web);
    }

    private void showFallback() {
        try {
            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setGravity(Gravity.CENTER);
            box.setPadding(64, 64, 64, 64);
            TextView tv = new TextView(this);
            tv.setText("Не удалось открыть встроенный браузер. Обновите Android System WebView или откройте сайт в браузере.");
            tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            tv.setGravity(Gravity.CENTER);
            Button btn = new Button(this);
            btn.setText("Открыть сайт в браузере");
            btn.setOnClickListener(v -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APP_URL))); } catch (Throwable ignored) { }
            });
            box.addView(tv);
            box.addView(btn);
            setContentView(box);
        } catch (Throwable ignored) { }
    }

    private void requestAppPermissions() {
        try {
            ArrayList<String> list = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) list.add(Manifest.permission.CAMERA);
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) list.add(Manifest.permission.RECORD_AUDIO);
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                list.add(Manifest.permission.POST_NOTIFICATIONS);
            }
            if (!list.isEmpty()) requestPermissions(list.toArray(new String[0]), 101);
        } catch (Throwable ignored) { }
    }

    private void openFromIntent(Intent intent) {
        String url = "";
        if (intent != null) url = intent.getStringExtra("url");
        String target = APP_URL;
        if (url != null && !url.trim().isEmpty()) {
            target = APP_URL + "#/" + url.replaceFirst("^#?/", "");
        }
        if (web != null) web.loadUrl(target);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openFromIntent(intent);
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                NotificationChannel ch = new NotificationChannel("bloom_push", "Bloom Studio", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Сообщения и звонки");
                nm.createNotificationChannel(ch);
            } catch (Throwable ignored) { }
        }
    }

    class Bridge {
        @JavascriptInterface
        public void notify(String title, String body) {
            try {
                Intent intent = new Intent(MainActivity.this, MainActivity.class);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
                PendingIntent pi = PendingIntent.getActivity(MainActivity.this, 0, intent, flags);
                Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(MainActivity.this, "bloom_push")
                    : new Notification.Builder(MainActivity.this);
                b.setSmallIcon(android.R.drawable.ic_dialog_info)
                 .setContentTitle(title)
                 .setContentText(body)
                 .setAutoCancel(true)
                 .setContentIntent(pi);
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
            } catch (Throwable ignored) { }
        }

        @JavascriptInterface
        public String getFcmToken() { return ""; }

        @JavascriptInterface
        public String platform() { return "android"; }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
