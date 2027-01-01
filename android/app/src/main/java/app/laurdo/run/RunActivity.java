package app.laurdo.run;

import android.Manifest;
import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.text.DateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public final class RunActivity extends Activity {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private RunStore store;
    private TextView stats;
    private Button action;
    private TextView syncStatus;
    private TextView stepStatus;
    private Button stepAction;
    private final Runnable refresh = new Runnable() {
        @Override public void run() {
            updateStats();
            handler.postDelayed(this, 1000);
        }
    };

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        store = new RunStore(this);
        if (!RunService.recording) store.recoverInterrupted();
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(dp(20), dp(56), dp(20), dp(24));
        layout.setBackgroundColor(0xff1c1a1f);
        TextView title = label("Laurdo Run", 30);
        layout.addView(title);
        stats = label("", 19);
        stats.setPadding(0, dp(24), 0, dp(20));
        layout.addView(stats);
        action = new Button(this);
        action.setOnClickListener(v -> {
            if (RunService.recording) startService(new Intent(this, RunService.class).setAction(RunService.STOP));
            else startRun();
        });
        layout.addView(action);
        Button history = new Button(this);
        history.setText("Run history");
        history.setOnClickListener(v -> showHistory());
        layout.addView(history);
        Button connect = new Button(this);
        connect.setText("Sign in to Laurdo");
        connect.setOnClickListener(v -> signIn());
        layout.addView(connect);
        stepStatus = label("", 16);
        stepStatus.setPadding(0, dp(20), 0, dp(8));
        layout.addView(stepStatus);
        stepAction = new Button(this);
        stepAction.setOnClickListener(v -> toggleSteps());
        layout.addView(stepAction);
        syncStatus = label("", 14);
        layout.addView(syncStatus);
        setContentView(layout);
        RunSync.schedule(this);
    }

    private void toggleSteps() {
        StepStore steps = new StepStore(this);
        if (steps.enabled()) {
            StepTrackerService.disable(this);
            updateStats();
            return;
        }
        if (RunSync.account(this) == null || !RunSync.hasSession(this)) {
            Toast.makeText(this, "Sign in before enabling daily steps.", Toast.LENGTH_LONG).show();
            return;
        }
        if (!StepTrackerService.available(this)) {
            Toast.makeText(this, "This phone has no step counter sensor.", Toast.LENGTH_LONG).show();
            return;
        }
        if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, 3);
            return;
        }
        requestStepNotifications();
    }

    private void requestStepNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !getPreferences(MODE_PRIVATE).getBoolean("stepNotificationPrompt", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("stepNotificationPrompt", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4);
        } else startSteps();
    }

    private void startSteps() {
        try { StepTrackerService.start(this); }
        catch (RuntimeException error) {
            Toast.makeText(this, "Could not start step tracking on this device.", Toast.LENGTH_LONG).show();
        }
        updateStats();
    }

    private void signIn() {
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(20), 0, dp(20), 0);
        EditText email = new EditText(this);
        email.setHint("Email");
        email.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = new EditText(this);
        password.setHint("Password");
        password.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        form.addView(email);
        form.addView(password);
        new AlertDialog.Builder(this).setTitle("Sign in to Laurdo Staging")
            .setMessage("Finished runs will sync to this account when you’re online.")
            .setView(form).setNegativeButton("Cancel", null)
            .setPositiveButton("Sign in", (dialog, which) -> {
                String address = email.getText().toString().trim();
                String secret = password.getText().toString();
                password.getText().clear();
                Context app = getApplicationContext();
                RunSync.IO.submit(() -> {
                    try {
                        RunSync.login(app, address, secret);
                    } catch (Exception error) {
                        runOnUiThread(() -> Toast.makeText(this, "Couldn’t sign in. Check your details and connection.", Toast.LENGTH_LONG).show());
                    }
                });
            }).show();
    }

    private TextView label(String text, int size) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextColor(Color.WHITE);
        view.setTextSize(size);
        return view;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private void startRun() {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
        } else if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !getPreferences(MODE_PRIVATE).getBoolean("notificationPromptShown", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("notificationPromptShown", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2);
        } else {
            startForegroundService(new Intent(this, RunService.class));
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 3) {
            if (Build.VERSION.SDK_INT < 29 || checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED)
                requestStepNotifications();
            else Toast.makeText(this, "Motion permission is needed to count steps.", Toast.LENGTH_LONG).show();
            return;
        }
        if (code == 4) { startSteps(); return; }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) startRun();
        else RunService.status = "Allow precise location to record a run.";
    }

    private void updateStats() {
        StepStore steps = new StepStore(this);
        String account = RunSync.account(this);
        stepStatus.setText("Daily steps · " + (steps.enabled() && account != null
            ? String.format(Locale.getDefault(), "%,d today%s", steps.today(account), StepTrackerService.running ? "" : " · tap to stop and restart")
            : "Automatic tracking off"));
        if (steps.enabled()) stepStatus.append("\n" + StepSync.status(this));
        stepAction.setText(steps.enabled() ? "Stop automatic steps" : "Enable automatic steps");
        syncStatus.setText(RunSync.status(this));
        RunStore.Run latest = store.latest();
        action.setText(RunService.recording ? "Finish run" : "Start run");
        String summary = latest == null ? "Ready to run" : summarize(latest);
        String status = RunService.status;
        if (RunService.recording && status.startsWith("GPS accuracy") &&
                SystemClock.elapsedRealtimeNanos() - RunService.lastAccurateFixNanos > 10_000_000_000L) {
            status = "Waiting for a fresh GPS fix";
        }
        stats.setText(summary + (status.isEmpty() ? "" : "\n\n" + status));
    }

    private String summarize(RunStore.Run run) {
        long ms = run.activeMs();
        double average = ms > 0 ? run.meters() * 3600 / ms : 0;
        return String.format(Locale.getDefault(), "%.2f km   %d:%02d\nAverage %.1f km/h   Max %.1f km/h",
            run.meters() / 1000, ms / 60000, ms / 1000 % 60, average, run.peak());
    }

    private void showHistory() {
        List<RunStore.Run> runs = store.readRuns(null).stream().filter(RunStore.Run::finished).collect(java.util.stream.Collectors.toList());
        if (runs.isEmpty()) {
            new AlertDialog.Builder(this).setTitle("Run history").setMessage("Finished runs will appear here.").setPositiveButton("Close", null).show();
            return;
        }
        String[] titles = runs.stream().map(run -> DateFormat.getDateTimeInstance().format(new Date(run.started()))
            + String.format(Locale.getDefault(), "  ·  %.2f km", run.meters() / 1000)).toArray(String[]::new);
        new AlertDialog.Builder(this).setTitle("Run history").setItems(titles, (dialog, index) -> showRoute(runs.get(index)))
            .setNegativeButton("Close", null).show();
    }

    private void showRoute(RunStore.Run run) {
        List<RunStore.Point> points = store.route(run.id());
        View map = new View(this) {
            private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas canvas) {
                super.onDraw(canvas);
                if (points.isEmpty()) return;
                double minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
                for (RunStore.Point point : points) {
                    minLat = Math.min(minLat, point.lat()); maxLat = Math.max(maxLat, point.lat());
                    minLon = Math.min(minLon, point.lon()); maxLon = Math.max(maxLon, point.lon());
                }
                double longitudeScale = Math.max(0.01, Math.cos(Math.toRadians((minLat + maxLat) / 2)));
                double scale = Math.min((getWidth() - dp(32)) / Math.max(0.00001, (maxLon - minLon) * longitudeScale),
                    (getHeight() - dp(32)) / Math.max(0.00001, maxLat - minLat));
                Path path = new Path();
                float x = 0, y = 0;
                for (RunStore.Point point : points) {
                    x = (float) (getWidth() / 2.0 + (point.lon() - (minLon + maxLon) / 2) * longitudeScale * scale);
                    y = (float) (getHeight() / 2.0 - (point.lat() - (minLat + maxLat) / 2) * scale);
                    if (point.startsSegment()) path.moveTo(x, y);
                    else path.lineTo(x, y);
                }
                paint.setColor(0xffff895b);
                paint.setStrokeWidth(dp(4));
                paint.setStyle(Paint.Style.STROKE);
                canvas.drawPath(path, paint);
                paint.setStyle(Paint.Style.FILL);
                canvas.drawCircle(x, y, dp(4), paint);
            }
        };
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(20), dp(12), dp(20), 0);
        panel.addView(label(summarize(run), 16));
        if (points.isEmpty()) panel.addView(label("No GPS route recorded", 14));
        else panel.addView(map, new LinearLayout.LayoutParams(-1, dp(200)));
        new AlertDialog.Builder(this).setTitle("Run details").setView(panel).setPositiveButton("Close", null).show();
    }

    @Override protected void onStart() {
        super.onStart();
        if (new StepStore(this).enabled() && !StepTrackerService.running) {
            try { startForegroundService(new Intent(this, StepTrackerService.class)); }
            catch (RuntimeException ignored) { }
        }
        StepSync.schedule(this);
        handler.post(refresh);
    }
    @Override protected void onStop() { handler.removeCallbacks(refresh); super.onStop(); }
    @Override protected void onDestroy() { store.close(); super.onDestroy(); }
}
