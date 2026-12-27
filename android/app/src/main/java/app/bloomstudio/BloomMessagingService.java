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
    @Override public void onNewToken(String token) { super.onNewToken(token); try { getSharedPreferences("bloom",0).edit().putString("fcm_token",token).apply(); } catch (Throwable ignored) { } }
    @Override public void onMessageReceived(RemoteMessage msg) {
        super.onMessageReceived(msg);
        try {
            String title="Bloom Studio", body="Новое уведомление", url="", type="";
            if (msg.getData()!=null) { if(msg.getData().get("title")!=null) title=msg.getData().get("title"); if(msg.getData().get("body")!=null) body=msg.getData().get("body"); if(msg.getData().get("url")!=null) url=msg.getData().get("url"); if(msg.getData().get("type")!=null) type=msg.getData().get("type"); }
            if (msg.getNotification()!=null) { if(msg.getNotification().getTitle()!=null) title=msg.getNotification().getTitle(); if(msg.getNotification().getBody()!=null) body=msg.getNotification().getBody(); }
            boolean isCall = "call".equalsIgnoreCase(type) || (title+" "+body).toLowerCase().contains("входящий звонок");
            if (isCall) showCall(body,url); else show(title,body,url);
        } catch (Throwable ignored) { }
    }
    private PendingIntent pi(Intent i, int req) { int f=PendingIntent.FLAG_UPDATE_CURRENT; if(Build.VERSION.SDK_INT>=23) f|=PendingIntent.FLAG_IMMUTABLE; return PendingIntent.getActivity(this,req,i,f); }
    private void channel(String id,String name,boolean sound) {
        if (Build.VERSION.SDK_INT<26) return;
        NotificationManager nm=(NotificationManager)getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch=new NotificationChannel(id,name,NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true); ch.setVibrationPattern(new long[]{0,700,500,700});
        if (sound) ch.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        nm.createNotificationChannel(ch);
    }
    private void show(String title,String body,String url) {
        channel(CHANNEL,"Bloom Studio",false);
        Intent i=new Intent(this,MainActivity.class); i.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP); if(url!=null&&!url.isEmpty()) i.putExtra("url",url);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi(i,0));
        if(Build.VERSION.SDK_INT<26) b.setPriority(Notification.PRIORITY_HIGH);
        ((NotificationManager)getSystemService(Context.NOTIFICATION_SERVICE)).notify((int)(System.currentTimeMillis()%100000),b.build());
    }
    private void showCall(String body,String url) {
        channel(CALL_CHANNEL,"Входящие звонки",true);
        String clean=url==null?"":url.replaceFirst("^#?/?","");
        Intent ci=new Intent(this,IncomingCallActivity.class); ci.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP); ci.putExtra("url",clean.isEmpty()?"messages":clean); ci.putExtra("name",body==null||body.trim().isEmpty()?"Входящий звонок":body);
        PendingIntent full=pi(ci,9001);
        Intent ac=new Intent(ci); ac.putExtra("url",(clean.isEmpty()?"messages":clean)+"&call_action=accept");
        Intent dc=new Intent(ci); dc.putExtra("url",(clean.isEmpty()?"messages":clean)+"&call_action=decline");
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CALL_CHANNEL):new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Входящий звонок").setContentText(body==null?"":body).setCategory(Notification.CATEGORY_CALL).setOngoing(true).setAutoCancel(false).setFullScreenIntent(full,true).setContentIntent(full);
        if(Build.VERSION.SDK_INT>=26){ b.addAction(new Notification.Action.Builder(null,"Принять",pi(ac,9002)).build()); b.addAction(new Notification.Action.Builder(null,"Отклонить",pi(dc,9003)).build()); }
        ((NotificationManager)getSystemService(Context.NOTIFICATION_SERVICE)).notify(9001,b.build());
    }
}
