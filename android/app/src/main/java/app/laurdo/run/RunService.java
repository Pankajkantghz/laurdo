package app.laurdo.run;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;

public final class RunService extends Service implements LocationListener {
    static boolean recording;
    static String status = "";
    static final String STOP = "app.laurdo.run.FINISH";
    private RunStore store;
    private LocationManager gps;
    private Location anchor;
    private long lastFixNanos;
    static long lastAccurateFixNanos;
    private long runId;

    @Override public void onCreate() {
        super.onCreate();
        store = new RunStore(this);
        gps = getSystemService(LocationManager.class);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && STOP.equals(intent.getAction())) {
            finish();
            return START_NOT_STICKY;
        }
        if (recording) return START_NOT_STICKY;
        if (checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED ||
                !gps.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
            status = "Turn on precise location and GPS to start.";
            stopSelf();
            return START_NOT_STICKY;
        }

        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel("run", "Active run", NotificationManager.IMPORTANCE_LOW));
        int pendingFlags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, RunActivity.class), pendingFlags);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, RunService.class).setAction(STOP), pendingFlags);
        Notification notification = new Notification.Builder(this, "run")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("Laurdo is recording your run")
            .setContentText("GPS tracking works without mobile data or Wi-Fi.")
            .setContentIntent(open).setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Finish run", stop).build()).build();
        try {
            startForeground(1, notification);
            store.recoverInterrupted();
            runId = store.begin();
            lastAccurateFixNanos = 0;
            recording = true;
            status = "Waiting for an accurate GPS fix";
            gps.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this);
        } catch (SecurityException | IllegalArgumentException error) {
            status = "GPS could not start. Check your location settings.";
            finish();
        }
        return START_NOT_STICKY;
    }

    @Override public void onLocationChanged(Location fix) {
        if (!recording) return;
        long now = SystemClock.elapsedRealtimeNanos();
        long tick = fix.getElapsedRealtimeNanos();
        if (tick <= lastFixNanos || tick > now || now - tick > 5_000_000_000L || !fix.hasAccuracy() ||
                !Float.isFinite(fix.getAccuracy()) || fix.getAccuracy() <= 0 || fix.getAccuracy() > 25) return;
        lastFixNanos = tick;
        double seconds = anchor == null ? 0 : (tick - anchor.getElapsedRealtimeNanos()) / 1e9;
        boolean newSegment = anchor == null || tick - lastAccurateFixNanos > 15_000_000_000L;
        double meters = newSegment ? 0 : RunStore.distanceMeters(anchor, fix);
        if (!newSegment && (seconds <= 0 || meters / seconds > 12)) return;
        double speed = fix.hasSpeed() ? fix.getSpeed() : newSegment ? 0 : meters / seconds;
        if (fix.hasSpeedAccuracy() && fix.getSpeedAccuracyMetersPerSecond() > 2) speed = 0;
        if (!Double.isFinite(speed) || speed < 0 || speed > 12) speed = 0;
        lastAccurateFixNanos = tick;
        status = "GPS accuracy " + Math.round(fix.getAccuracy()) + " m";
        if (!newSegment && meters < Math.max(3, (anchor.getAccuracy() + fix.getAccuracy()) / 4.0)) return;
        store.append(runId, fix, meters, speed * 3.6, newSegment);
        anchor = fix;
    }

    @Override public void onProviderDisabled(String provider) { status = "GPS is off. Turn it back on to continue."; }
    @Override public void onProviderEnabled(String provider) { status = "Waiting for an accurate GPS fix"; }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public IBinder onBind(Intent intent) { return null; }

    private void finish() {
        if (runId != 0) {
            store.finish(runId);
            RunSync.schedule(this);
            runId = 0;
            status = "Run saved on this phone";
        }
        recording = false;
        gps.removeUpdates(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onDestroy() {
        gps.removeUpdates(this);
        if (runId != 0) {
            store.finish(runId);
            RunSync.schedule(this);
        }
        recording = false;
        store.close();
        super.onDestroy();
    }
}
