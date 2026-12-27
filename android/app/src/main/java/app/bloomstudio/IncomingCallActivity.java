package app.bloomstudio;

import android.app.Activity;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class IncomingCallActivity extends Activity {
    private Ringtone ringtone;
    private Vibrator vibrator;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        } catch (Throwable ignored) { }
        String name = getIntent() != null && getIntent().getStringExtra("name") != null ? getIntent().getStringExtra("name") : "Входящий звонок";
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(60, 60, 60, 60);
        box.setBackgroundColor(0xFF0A0F1C);
        TextView who = new TextView(this);
        who.setText(name);
        who.setTextColor(0xFFFFFFFF);
        who.setTextSize(28);
        who.setGravity(Gravity.CENTER);
        TextView sub = new TextView(this);
        sub.setText("Входящий звонок");
        sub.setTextColor(0xFFB9C3D6);
        sub.setTextSize(16);
        sub.setGravity(Gravity.CENTER);
        Button accept = new Button(this);
        accept.setText("Принять");
        accept.setTextColor(0xFFFFFFFF);
        accept.setBackgroundColor(0xFF25B36B);
        accept.setOnClickListener(v -> openApp("accept"));
        Button decline = new Button(this);
        decline.setText("Отклонить");
        decline.setTextColor(0xFFFFFFFF);
        decline.setBackgroundColor(0xFFE0485A);
        decline.setOnClickListener(v -> openApp("decline"));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 24, 0, 0);
        box.addView(who); box.addView(sub); box.addView(accept, lp); box.addView(decline, lp);
        setContentView(box);
        try {
            Uri ringUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            ringtone = RingtoneManager.getRingtone(this, ringUri);
            if (Build.VERSION.SDK_INT >= 21) ringtone.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ringtone.play();
        } catch (Throwable ignored) { }
        try {
            vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            long[] pattern = {0, 700, 500, 700};
            if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0)); else vibrator.vibrate(pattern, 0);
        } catch (Throwable ignored) { }
    }

    private void openApp(String action) {
        try { if (ringtone != null) ringtone.stop(); } catch (Throwable ignored) { }
        try { if (vibrator != null) vibrator.cancel(); } catch (Throwable ignored) { }
        String url = getIntent() != null && getIntent().getStringExtra("url") != null ? getIntent().getStringExtra("url") : "messages";
        if (url.indexOf("call_action=") < 0) url += (url.indexOf('?') >= 0 ? "&" : "?") + "call_action=" + action;
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra("url", url);
        startActivity(i);
        finish();
    }

    @Override
    protected void onDestroy() {
        try { if (ringtone != null) ringtone.stop(); } catch (Throwable ignored) { }
        try { if (vibrator != null) vibrator.cancel(); } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
