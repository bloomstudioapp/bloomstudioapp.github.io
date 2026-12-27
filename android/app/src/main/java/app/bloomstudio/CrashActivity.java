package app.bloomstudio;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.LinearLayout;
public class CrashActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(24,24,24,24);
    TextView tv = new TextView(this); tv.setTextSize(12); tv.setText("Ошибка приложения (пришлите этот текст):\n\n" + String.valueOf(getIntent()!=null?getIntent().getStringExtra("log"):""));
    Button btn = new Button(this); btn.setText("Закрыть");
    btn.setOnClickListener(v -> { try { startActivity(new Intent(this, MainActivity.class)); } catch (Throwable ignored) { } finish(); });
    ScrollView sv = new ScrollView(this); sv.addView(tv);
    box.addView(sv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)); box.addView(btn);
    setContentView(box);
  }
}
