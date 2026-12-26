package app.bloomstudio;

import android.app.Application;

import com.google.firebase.FirebaseApp;

public class BloomApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try {
            if (FirebaseApp.getApps(this).isEmpty()) {
                FirebaseApp.initializeApp(this);
            }
        } catch (Throwable ignored) {
            // Приложение должно открываться даже при недоступном Firebase.
        }
    }
}
