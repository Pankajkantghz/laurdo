package app.laurdo.run;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class StepBootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) && new StepStore(context).enabled()) {
            // Some devices restrict foreground services at boot. Opening the
            // companion can resume tracking if the system declines this start.
            try { context.startForegroundService(new Intent(context, StepTrackerService.class)); }
            catch (RuntimeException ignored) { }
            StepSync.schedule(context);
        }
    }
}
