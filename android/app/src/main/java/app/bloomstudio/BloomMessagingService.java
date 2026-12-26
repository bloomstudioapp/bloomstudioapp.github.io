package app.bloomstudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public class BloomMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "bloom_push";

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        try {
            getSharedPreferences("bloom", 0).edit().putString("fcm_token", token).apply();
        } catch (Exception e) { /* ignore */ }
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        try {
            String title = "Bloom Studio";
            String body = "Новое уведомление";
            String url = "";
            if (message.getData() != null) {
                if (message.getData().get("title") != null) title = message.getData().get("title");
                if (message.getData().get("body") != null) body = message.getData().get("body");
                if (message.getData().get("url") != null) url = message.getData().get("url");
            }
            if (message.getNotification() != null) {
                if (message.getNotification().getTitle() != null) title = message.getNotification().getTitle();
                if (message.getNotification().getBody() != null) body = message.getNotification().getBody();
            }
            showNotification(title, body, url);
        } catch (Exception e) { /* ignore */ }
    }

    private void showNotification(String title, String body, String url) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Bloom Studio", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Сообщения и звонки");
            nm.createNotificationChannel(ch);
        }
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (url != null && !url.isEmpty()) intent.putExtra("url", url);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 0, intent, flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL)
            : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_dialog_info)
         .setContentTitle(title)
         .setContentText(body)
         .setAutoCancel(true)
         .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
        nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }
}
