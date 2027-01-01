package app.laurdo.run;

import android.app.job.*;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.util.concurrent.Future;

public final class StepSync extends JobService {
    private static final int JOB_ID = 20262;
    private Future<?> running;
    static String status(Context context) {
        return context.getSharedPreferences("step-sync-status", MODE_PRIVATE).getString("message", "Waiting for step sync.");
    }
    private static void status(Context context, String message) {
        context.getSharedPreferences("step-sync-status", MODE_PRIVATE).edit().putString("message", message).apply();
    }

    static void schedule(Context context) {
        String account = RunSync.account(context);
        if (account == null || !RunSync.hasSession(context) || new StepStore(context).pending(account).isEmpty()) return;
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(JOB_ID) != null) return;
        scheduler.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(context, StepSync.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(60000)
            .setBackoffCriteria(30000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
    }

    @Override public boolean onStartJob(JobParameters job) {
        Context app = getApplicationContext();
        running = RunSync.IO.submit(() -> {
            boolean retry = false;
            try {
                String account = RunSync.account(app);
                String session = RunSync.session(app);
                if (account != null && session != null) {
                    StepStore store = new StepStore(app);
                    var days = store.pending(account);
                    if (!days.isEmpty()) {
                        RunSync.Response csrf = RunSync.request("/auth/csrf", session, null, null);
                        String cookie = csrf.cookie("__Host-laurdo_csrf");
                        if (csrf.code() != 200 || cookie == null) throw new java.io.IOException("CSRF unavailable");
                        String token = csrf.json().getString("csrfToken");
                        for (StepStore.Day day : days) {
                            if (Thread.currentThread().isInterrupted() || !account.equals(RunSync.account(app))) break;
                            var body = new JSONObject().put("accountId", account).put("date", day.date()).put("steps", day.steps());
                            var response = RunSync.request("/reports/steps/sync", session + "; " + cookie, token, body);
                            if (response.code() == 401 || response.code() == 403) {
                                RunSync.signInRequired(app);
                                status(app, "Sign in again to sync steps.");
                                break;
                            }
                            if (response.code() != 200) throw new java.io.IOException("Step sync unavailable");
                            store.markSent(account, day);
                            status(app, "Steps synced to Laurdo.");
                        }
                    }
                }
            } catch (Exception error) {
                status(app, "Step sync pending. Will retry when online.");
                retry = true;
            }
            finally {
                jobFinished(job, retry);
                if (!retry) new Handler(Looper.getMainLooper()).postDelayed(() -> schedule(app), 3000);
            }
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters job) {
        if (running != null) running.cancel(true);
        return true;
    }
}
