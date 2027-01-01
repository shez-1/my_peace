// Configures the generated Capacitor Android project for Peace on Samsung Galaxy Z Fold:
// - Dark crimson (#1b060b) system bars & zero white flash on launch
// - Custom adaptive launcher icon (using unique resource names so Capacitor defaults never override it)
// - Fold/unfold continuity (configChanges including density/screenLayout/smallestScreenSize)
// - PeaceMediaService + PeaceMediaPlugin for lock-screen audio playback, AudioFocus, and Back handling
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const androidMainDir = path.join(root, 'android', 'app', 'src', 'main');
const manifestPath = path.join(androidMainDir, 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml not found at', manifestPath);
  process.exit(1);
}

// 1. Permissions, Fold continuity configChanges, and Foreground MediaPlayback Service
let xml = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.WAKE_LOCK',
  'android.permission.VIBRATE'
];

const toInsert = permissions
  .filter(p => !xml.includes(p))
  .map(p => `    <uses-permission android:name="${p}" />`)
  .join('\n');

if (toInsert) {
  xml = xml.replace('<application', `${toInsert}\n\n    <application`);
}

// Ensure density is in MainActivity configChanges for smooth Galaxy Z Fold fold/unfold transitions
xml = xml.replace(
  /android:configChanges="([^"]+)"/,
  (match, val) => (val.includes('density') ? match : `android:configChanges="${val}|density"`)
);

if (!xml.includes('PeaceMediaService')) {
  const serviceDecl = `
        <service
            android:name=".PeaceMediaService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
    </application>`;
  xml = xml.replace('</application>', serviceDecl);
}

fs.writeFileSync(manifestPath, xml, 'utf8');
console.log('Updated AndroidManifest.xml');

// 2. Dark crimson status/navigation bars & zero white flash on launch
const resDir = path.join(androidMainDir, 'res');
const valuesDir = path.join(resDir, 'values');
const drawableDir = path.join(resDir, 'drawable');
const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
const xxhdpiDir = path.join(resDir, 'mipmap-xxhdpi');
[valuesDir, drawableDir, anydpiDir, xxhdpiDir].forEach(d => fs.mkdirSync(d, { recursive: true }));

const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('#1b060b')) {
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBar"[^>]*>)/,
      `$1\n        <item name="android:statusBarColor">#1b060b</item>\n        <item name="android:navigationBarColor">#1b060b</item>\n        <item name="android:windowLightStatusBar">false</item>\n        <item name="android:windowBackground">#1b060b</item>`
    );
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)/,
      `$1\n        <item name="android:windowBackground">#1b060b</item>\n        <item name="android:statusBarColor">#1b060b</item>\n        <item name="android:navigationBarColor">#1b060b</item>`
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('Configured dark crimson theme colors in styles.xml');
  }
}

// 3. Custom Adaptive Launcher Icon (unique names so Capacitor defaults never override)
const icon512 = path.join(root, 'icon-512.png');
if (fs.existsSync(icon512)) {
  fs.copyFileSync(icon512, path.join(drawableDir, 'ic_peace_fg_raw.png'));
  fs.copyFileSync(icon512, path.join(xxhdpiDir, 'ic_launcher.png'));
  fs.copyFileSync(icon512, path.join(xxhdpiDir, 'ic_launcher_round.png'));
}

const fgInsetXml = `<?xml version="1.0" encoding="utf-8"?>
<inset xmlns:android="http://schemas.android.com/apk/res/android"
    android:drawable="@drawable/ic_peace_fg_raw"
    android:inset="16%" />
`;
fs.writeFileSync(path.join(drawableDir, 'ic_peace_fg.xml'), fgInsetXml, 'utf8');

const bgColorXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_peace_bg">#1b060b</color>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'ic_peace_colors.xml'), bgColorXml, 'utf8');

const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_peace_bg" />
    <foreground android:drawable="@drawable/ic_peace_fg" />
</adaptive-icon>
`;
fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveIconXml, 'utf8');
fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveIconXml, 'utf8');

// Pure-white 24dp vector star icon for the lock-screen media notification
const notifIconXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,2 L14.5,9.5 L22,12 L14.5,14.5 L12,22 L9.5,14.5 L2,12 L9.5,9.5 Z" />
</vector>
`;
fs.writeFileSync(path.join(drawableDir, 'ic_stat_peace.xml'), notifIconXml, 'utf8');
console.log('Configured custom Peace adaptive icon and notification icon');

// 4. Native Foreground Media Service + Capacitor Plugin + MainActivity (Samsung Fold & One UI safe)
const javaPkgDir = path.join(androidMainDir, 'java', 'com', 'shez', 'peace');
fs.mkdirSync(javaPkgDir, { recursive: true });

const mediaServiceJava = `package com.shez.peace;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

public class PeaceMediaService extends Service {
    public static final String CHANNEL_ID = "peace_ruhani_playback";
    public static final int NOTIFICATION_ID = 7101;

    public static final String ACTION_START = "com.shez.peace.action.START";
    public static final String ACTION_UPDATE = "com.shez.peace.action.UPDATE";
    public static final String ACTION_TOGGLE = "com.shez.peace.action.TOGGLE";
    public static final String ACTION_NEXT = "com.shez.peace.action.NEXT";
    public static final String ACTION_STOP = "com.shez.peace.action.STOP";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_ARTIST = "artist";
    public static final String EXTRA_PLAYING = "playing";

    public static volatile boolean isPlaying = false;

    private PowerManager.WakeLock wakeLock;
    private String currentTitle = "Peace";
    private String currentArtist = "Ruhani";

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            isPlaying = false;
            releaseWakeLock();
            PeaceMediaPlugin.dispatchJs("window.__peaceControl && window.__peaceControl.pauseAll();");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            PeaceMediaPlugin.dispatchJs("window.__peaceControl && window.__peaceControl.togglePlay();");
            return START_NOT_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            PeaceMediaPlugin.dispatchJs("window.__peaceControl && window.__peaceControl.nextTrack();");
            return START_NOT_STICKY;
        }

        String title = intent.getStringExtra(EXTRA_TITLE);
        String artist = intent.getStringExtra(EXTRA_ARTIST);
        boolean playing = intent.getBooleanExtra(EXTRA_PLAYING, true);
        if (title != null && !title.isEmpty()) currentTitle = title;
        if (artist != null && !artist.isEmpty()) currentArtist = artist;
        isPlaying = playing;

        if (playing) {
            acquireWakeLock();
        } else {
            releaseWakeLock();
        }

        Notification notif = buildNotification(currentTitle, currentArtist, playing);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notif);
        }
        return START_NOT_STICKY;
    }

    private Notification buildNotification(String title, String artist, boolean playing) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            this, 0, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent togglePending = PendingIntent.getService(
            this, 1, new Intent(this, PeaceMediaService.class).setAction(ACTION_TOGGLE),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent nextPending = PendingIntent.getService(
            this, 2, new Intent(this, PeaceMediaService.class).setAction(ACTION_NEXT),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent stopPending = PendingIntent.getService(
            this, 3, new Intent(this, PeaceMediaService.class).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_peace)
            .setContentTitle(title)
            .setContentText(artist)
            .setContentIntent(contentPending)
            .setOngoing(playing)
            .setSilent(true)
            .setColor(0xFF6E1424)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, playing ? "Pause" : "Play", togglePending)
            .addAction(0, "Next", nextPending)
            .addAction(0, "Close", stopPending)
            .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Ruhani Playback",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Keeps Sufi & devotional audio playing calmly with the screen off");
            channel.setShowBadge(false);
            NotificationManager mgr = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (mgr != null) mgr.createNotificationChannel(channel);
        }
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Peace::RuhaniAudio");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(45 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        isPlaying = false;
        releaseWakeLock();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;
fs.writeFileSync(path.join(javaPkgDir, 'PeaceMediaService.java'), mediaServiceJava, 'utf8');

const mediaPluginJava = `package com.shez.peace;

import android.Manifest;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.Bridge;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PeaceMedia")
public class PeaceMediaPlugin extends Plugin {
    private static volatile Bridge activeBridge;

    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean noisyRegistered = false;
    private boolean notificationPermissionRequested = false;

    private final AudioManager.OnAudioFocusChangeListener focusListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS
                || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            dispatchJs("window.__peaceControl && window.__peaceControl.pauseAll();");
        }
    };

    private final BroadcastReceiver noisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                dispatchJs("window.__peaceControl && window.__peaceControl.pauseAll();");
            }
        }
    };

    public static void dispatchJs(String js) {
        Bridge bridge = activeBridge;
        if (bridge == null || bridge.getWebView() == null) return;
        bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    @Override
    public void load() {
        super.load();
        activeBridge = getBridge();
        if (getContext() != null) {
            audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        }
    }

    private void requestFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attrs)
                    .setOnAudioFocusChangeListener(focusListener)
                    .build();
                audioManager.requestAudioFocus(focusRequest);
            } else {
                audioManager.requestAudioFocus(
                    focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN
                );
            }
        } catch (Exception ignored) {}
    }

    private void abandonFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                audioManager.abandonAudioFocusRequest(focusRequest);
            } else {
                audioManager.abandonAudioFocus(focusListener);
            }
        } catch (Exception ignored) {}
    }

    private void registerNoisy() {
        if (noisyRegistered || getContext() == null) return;
        try {
            IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
            ContextCompat.registerReceiver(
                getContext(), noisyReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED
            );
            noisyRegistered = true;
        } catch (Exception ignored) {}
    }

    private void unregisterNoisy() {
        if (!noisyRegistered || getContext() == null) return;
        try {
            getContext().unregisterReceiver(noisyReceiver);
        } catch (Exception ignored) {}
        noisyRegistered = false;
    }

    @PluginMethod
    public void startPlayback(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.resolve();
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notificationPermissionRequested) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                Activity activity = getActivity();
                if (activity != null) {
                    notificationPermissionRequested = true;
                    ActivityCompat.requestPermissions(
                        activity,
                        new String[] { Manifest.permission.POST_NOTIFICATIONS },
                        7102
                    );
                }
            }
        }
        String title = call.getString("title", "Peace");
        String artist = call.getString("artist", "Ruhani");
        requestFocus();
        registerNoisy();

        Intent svc = new Intent(ctx, PeaceMediaService.class);
        svc.setAction(PeaceMediaService.ACTION_START);
        svc.putExtra(PeaceMediaService.EXTRA_TITLE, title);
        svc.putExtra(PeaceMediaService.EXTRA_ARTIST, artist);
        svc.putExtra(PeaceMediaService.EXTRA_PLAYING, true);
        try {
            ContextCompat.startForegroundService(ctx, svc);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void updatePlayback(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.resolve();
            return;
        }
        String title = call.getString("title", "Peace");
        String artist = call.getString("artist", "Ruhani");
        boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
        if (!playing) {
            unregisterNoisy();
        }
        Intent svc = new Intent(ctx, PeaceMediaService.class);
        svc.setAction(PeaceMediaService.ACTION_UPDATE);
        svc.putExtra(PeaceMediaService.EXTRA_TITLE, title);
        svc.putExtra(PeaceMediaService.EXTRA_ARTIST, artist);
        svc.putExtra(PeaceMediaService.EXTRA_PLAYING, playing);
        try {
            ctx.startService(svc);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void stopPlayback(PluginCall call) {
        Context ctx = getContext();
        unregisterNoisy();
        abandonFocus();
        if (ctx != null) {
            try {
                ctx.stopService(new Intent(ctx, PeaceMediaService.class));
            } catch (Exception ignored) {}
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        unregisterNoisy();
        abandonFocus();
        if (activeBridge == getBridge()) {
            activeBridge = null;
        }
        super.handleOnDestroy();
    }
}
`;
fs.writeFileSync(path.join(javaPkgDir, 'PeaceMediaPlugin.java'), mediaPluginJava, 'utf8');

const mainActivityJava = `package com.shez.peace;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PeaceMediaPlugin.class);
        super.onCreate(savedInstanceState);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.setBackgroundColor(Color.parseColor("#1b060b"));
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) {
                    finish();
                    return;
                }
                wv.evaluateJavascript(
                    "(function(){ return window.__peaceControl ? window.__peaceControl.handleBack() : false; })()",
                    value -> {
                        if (!"true".equals(value)) {
                            if (PeaceMediaService.isPlaying) {
                                moveTaskToBack(true);
                            } else {
                                finish();
                            }
                        }
                    }
                );
            }
        });
    }

    @Override
    public void onPause() {
        super.onPause();
        // Keep WebView JS/audio alive on Samsung One UI while Ruhani audio is playing
        if (PeaceMediaService.isPlaying && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        }
    }
}
`;
fs.writeFileSync(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log('Injected PeaceMediaService, PeaceMediaPlugin & MainActivity.java');
