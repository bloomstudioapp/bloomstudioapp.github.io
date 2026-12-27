package app.bloomstudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Build;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public class BloomMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "bloom_push";
    private static final String CALL_CHANNEL = "bloom_calls";

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        try { getSharedPreferences("bloom", 0).edit().putString("fcm_token", token).apply(); } catch (Throwable ignored) { }
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        try {
            String title = "Bloom Studio";
            String body = "Новое уведомление";
            String url = "";
            String type = "";
            if (message.getData() != null) {
                if (message.getData().get("title") != null) title = message.getData().get("title");
                if (message.getData().get("body") != null) body = message.getData().get("body");
                if (message.getData().get("url") != null) url = message.getData().get("url");
                if (message.getData().get("type") != null) type = message.getData().get("type");
            }
            if (message.getNotification() != null) {
                if (message.getNotification().getTitle() != null) title = message.getNotification().getTitle();
                if (message.getNotification().getBody() != null) body = message.getNotification().getBody();
            }
            boolean isCall = "call".equalsIgnoreCase(type) || (title + " " + body).toUpperCase().contains("ВХОДЯЩИЙ ЗВОНОК") || (title + " " + body).toLowerCase().contains("входящий звонок");
            if (isCall) showCallNotification(title, body, url); else showNotification(title, body, url);
        } catch (Throwable ignored) { }
    }

    private PendingIntent pi(Intent intent, int req, int flags) {
        int f = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) f |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, req, intent, f);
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
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi(intent, 0, 0));
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
        nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }

    private void showCallNotification(String title, String body, String url) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CALL_CHANNEL, "Входящие звонки", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Входящие звонки Bloom Studio");
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 700, 500, 700});
            ch.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            nm.createNotificationChannel(ch);
        }
        Intent callIntent = new Intent(this, IncomingCallActivity.class);
        callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        String clean = url == null ? "" : url.replaceFirst("^#?/?", "");
        callIntent.putExtra("url", clean.isEmpty() ? "messages" : clean);
        callIntent.putExtra("name", body == null || body.trim().isEmpty() ? "Входящий звонок" : body);
        PendingIntent full = pi(callIntent, 9001, 0);
        Intent accept = new Intent(callIntent); accept.setAction("ACCEPT_CALL"); accept.putExtra("url", (clean.isEmpty() ? "messages" : clean + "&call_action=accept"));
        Intent decline = new Intent(callIntent); decline.setAction("DECLINE_CALL"); decline.putExtra("url", (clean.isEmpty() ? "messages" : clean + "&call_action=decline"));
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CALL_CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Входящий звонок").setContentText(body == null ? "" : body)
         .setCategory(Notification.CATEGORY_CALL).setOngoing(true).setAutoCancel(false).setFullScreenIntent(full, true).setContentIntent(full);
        if (Build.VERSION.SDK_INT >= 26) {
            b.addAction(new Notification.Action.Builder(null, "Принять", pi(accept, 9002, 0)).build());
            b.addAction(new Notification.Action.Builder(null, "Отклонить", pi(decline, 9003, 0)).build());
        }
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_MAX);
        nm.notify(9001, b.build());
    }
}
