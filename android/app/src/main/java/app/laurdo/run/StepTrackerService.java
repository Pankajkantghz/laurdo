package app.laurdo.run;

import android.Manifest;
import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.*;
import android.os.Build;
import android.os.IBinder;

public final class StepTrackerService extends Service implements SensorEventListener {
    static volatile boolean running = false;
    private static final String CHANNEL = "daily-steps";
    private SensorManager sensors;
    private StepStore store;
    private String account;

    static boolean available(Context context) {
        return context.getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    static void start(Context context) {
        new StepStore(context).enable();
        try {
            context.startForegroundService(new Intent(context, StepTrackerService.class));
        } catch (RuntimeException error) {
            new StepStore(context).disable();
            throw error;
        }
    }

    static void disable(Context context) {
        new StepStore(context).disable();
        context.stopService(new Intent(context, StepTrackerService.class));
        StepSync.schedule(context);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        store = new StepStore(this);
        account = RunSync.account(this);
        if (intent != null && "stop".equals(intent.getAction())) {
            disable(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!store.enabled() || account == null ||
                (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED)) {
            store.disable();
            stopSelf();
            return START_NOT_STICKY;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Daily steps", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, RunActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, StepTrackerService.class).setAction("stop"),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_run).setContentTitle("Laurdo is tracking steps")
            .setContentText("Daily steps sync when a connection is available.")
            .setContentIntent(open).setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Stop tracking", stop).build()).build();
        startForeground(3101, notification);
        sensors = getSystemService(SensorManager.class);
        Sensor counter = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (counter == null || !sensors.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL)) {
            store.disable();
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        StepSync.schedule(this);
        return START_STICKY;
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (!store.enabled() || !account.equals(RunSync.account(this))) {
            store.disable();
            stopSelf();
            return;
        }
        if (event.values.length > 0 && store.record(account, (long) event.values[0])) StepSync.schedule(this);
    }
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    @Override public void onDestroy() {
        running = false;
        if (sensors != null) sensors.unregisterListener(this);
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
