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
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://bloomstudioapp.github.io/";
    private WebView web;
    private String fcmToken = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestPermissions(new String[]{
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.POST_NOTIFICATIONS
        }, 101);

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
                        try { request.grant(request.getResources()); } catch (Exception e) { /* ignore */ }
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
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* ignore */ }
                return true;
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        createChannel();
        setContentView(web);
        initFcm();
        openFromIntent(getIntent());
    }

    private void initFcm() {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (task.isSuccessful() && task.getResult() != null) {
                    fcmToken = task.getResult();
                    getSharedPreferences("bloom", 0).edit().putString("fcm_token", fcmToken).apply();
                    runOnUiThread(() -> pushTokenToWeb(fcmToken));
                }
            });
        } catch (Exception e) { /* ignore */ }
    }

    private void pushTokenToWeb(String token) {
        if (web == null || token == null || token.isEmpty()) return;
        try {
            String js = "window.__androidFcmToken && window.__androidFcmToken(" + JSONObject.quote(token) + ")";
            web.evaluateJavascript(js, null);
        } catch (Exception e) { /* ignore */ }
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
            } catch (Exception e) { /* ignore */ }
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
            } catch (Exception e) { /* ignore */ }
        }

        @JavascriptInterface
        public String getFcmToken() {
            if (fcmToken != null && !fcmToken.isEmpty()) return fcmToken;
            try { return getSharedPreferences("bloom", 0).getString("fcm_token", ""); } catch (Exception e) { return ""; }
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
