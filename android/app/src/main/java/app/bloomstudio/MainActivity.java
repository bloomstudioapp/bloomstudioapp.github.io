package app.bloomstudio;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;


import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://bloomstudioapp.github.io/";
    private WebView web;
    private boolean askedPermissions = false;
    private boolean fcmStarted = false;
    private String fcmToken = "";
    private ValueCallback<Uri[]> fileChooserCallback = null;
    private static final int FILE_CHOOSER_REQUEST = 301;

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
        s.setAllowContentAccess(true);
        s.setDatabaseEnabled(true);
        try { CookieManager cm = CookieManager.getInstance(); cm.setAcceptCookie(true); cm.setAcceptThirdPartyCookies(web, true); } catch (Throwable ignored) { }

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                try {
                    if (fileChooserCallback != null) { fileChooserCallback.onReceiveValue(null); fileChooserCallback = null; }
                    fileChooserCallback = filePathCallback;
                    Intent intent;
                    try { intent = fileChooserParams != null ? fileChooserParams.createIntent() : null; } catch (Throwable e) { intent = null; }
                    if (intent == null) {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                    }
                    if (fileChooserParams != null && fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(Intent.createChooser(intent, "Выберите файл"), FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Throwable e) {
                    if (fileChooserCallback != null) { try { fileChooserCallback.onReceiveValue(null); } catch (Throwable ignored) { } fileChooserCallback = null; }
                    return false;
                }
            }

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
                startFcm();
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
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            Uri[] results = null;
            try {
                if (resultCode == RESULT_OK && data != null) {
                    ClipData clip = data.getClipData();
                    if (clip != null && clip.getItemCount() > 0) {
                        results = new Uri[clip.getItemCount()];
                        for (int i = 0; i < clip.getItemCount(); i++) results[i] = clip.getItemAt(i).getUri();
                    } else if (data.getData() != null) {
                        results = new Uri[] { data.getData() };
                    }
                }
            } catch (Throwable ignored) { }
            if (fileChooserCallback != null) { try { fileChooserCallback.onReceiveValue(results); } catch (Throwable ignored) { } fileChooserCallback = null; }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openFromIntent(intent);
    }

    private void startFcm() {
        if (fcmStarted) return;
        try { if (getSharedPreferences("bloom", 0).getBoolean("disable_firebase", false)) return; } catch (Throwable ignored) { }
        fcmStarted = true;
        try { fcmToken = getSharedPreferences("bloom", 0).getString("fcm_token", ""); } catch (Throwable ignored) { }
        pushTokenToWeb(fcmToken);
        try {
            try { if (FirebaseApp.getApps(this).isEmpty()) FirebaseApp.initializeApp(this); } catch (Throwable ignored) { }
            if (FirebaseApp.getApps(this).isEmpty()) return;
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                try {
                    if (task.isSuccessful() && task.getResult() != null) {
                        fcmToken = task.getResult();
                        getSharedPreferences("bloom", 0).edit().putString("fcm_token", fcmToken).apply();
                        runOnUiThread(() -> pushTokenToWeb(fcmToken));
                    }
                } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
    }

    private void pushTokenToWeb(String token) {
        if (web == null || token == null || token.isEmpty()) return;
        try {
            web.evaluateJavascript("window.__androidFcmToken && window.__androidFcmToken(" + org.json.JSONObject.quote(token) + ")", null);
        } catch (Throwable ignored) { }
    }

    @Override
    protected void onResume() {
        super.onResume();
        pushTokenToWeb(fcmToken);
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
        public String getFcmToken() {
            if (fcmToken != null && !fcmToken.isEmpty()) return fcmToken;
            try { return getSharedPreferences("bloom", 0).getString("fcm_token", ""); } catch (Throwable e) { return ""; }
        }

        @JavascriptInterface
        public String platform() { return "android"; }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
