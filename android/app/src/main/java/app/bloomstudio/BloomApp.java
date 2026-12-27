package app.bloomstudio;
import android.app.Application;
import android.content.Intent;
import java.io.PrintWriter;
import java.io.StringWriter;
public class BloomApp extends Application {
  @Override public void onCreate() {
    super.onCreate();
    final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
    Thread.setDefaultUncaughtExceptionHandler((thread, ex) -> {
      try {
        StringWriter sw = new StringWriter(); ex.printStackTrace(new PrintWriter(sw));
        String log = sw.toString();
        getSharedPreferences("bloom",0).edit().putString("last_crash", log).putBoolean("disable_firebase", true).commit();
        Intent i = new Intent(this, CrashActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        i.putExtra("log", log);
        startActivity(i);
      } catch (Throwable ignored) { }
      if (prev != null) { try { prev.uncaughtException(thread, ex); } catch (Throwable ignored) { } }
      else { android.os.Process.killProcess(android.os.Process.myPid()); System.exit(1); }
    });
  }
}
