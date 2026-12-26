package app.bloomstudio;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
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

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://bloomstudioapp.github.io/";
    private WebView web;
    private String fcmToken = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            setupWebView();
        } catch (Throwable t) {
            web = null;
            showFallback();
        }
        try { createChannel(); } catch (Throwable ignored) { }
        try { requestAppPermissions(); } catch (Throwable ignored) { }
        if (web != null) {
            try { openFromIntent(getIntent()); } catch (Throwable ignored) { }
            try {
                web.postDelayed(new Runnable() {
                    @Override public void run() { initFcm(); }
                }, 1200);
            } catch (Throwable ignored) { }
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
        ArrayList<String> list = new ArrayList<>();
        list.add(Manifest.permission.CAMERA);
        list.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33) list.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(list.toArray(new String[0]), 101);
    }

    private void initFcm() {
        try {
            FirebaseApp app = FirebaseApp.getApps(this).isEmpty()
                ? FirebaseApp.initializeApp(this)
                : FirebaseApp.getInstance();
            if (app == null) return;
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
            String js = "window.__androidFcmToken && window.__androidFcmToken(" + JSONObject.quote(token) + ")";
            web.evaluateJavascript(js, null);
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
        pushTokenToWeb(fcmToken);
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
