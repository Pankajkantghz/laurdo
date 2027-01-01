package app.laurdo.run;

import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Local cumulative totals, scoped to the signed-in account. */
final class StepStore {
    record Day(String date, int steps) {}
    private final SharedPreferences prefs;
    private final Context context;

    StepStore(Context context) {
        this.context = context.getApplicationContext();
        prefs = context.getSharedPreferences("daily-step-tracker", Context.MODE_PRIVATE);
    }

    boolean enabled() { return prefs.getBoolean("enabled", false); }
    void enable() { prefs.edit().putBoolean("enabled", true).remove("counter").remove("boot").commit(); }
    void disable() { prefs.edit().putBoolean("enabled", false).remove("counter").remove("boot").commit(); }
    int today(String account) { return prefs.getInt(dayKey(account, LocalDate.now().toString()), 0); }
    private String dayKey(String account, String date) { return "day:" + account + ":" + date; }

    // The hardware counter is cumulative since boot. The first reading is a
    // baseline, so steps taken before opting in are never attributed to Laurdo.
    synchronized boolean record(String account, long counter) {
        if (!enabled() || account == null || counter < 0) return false;
        int boot = Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        long previous = prefs.getLong("counter", -1);
        int previousBoot = prefs.getInt("boot", -2);
        String date = LocalDate.now().toString();
        long delta = previous < 0 || boot != previousBoot || counter < previous ? 0 : counter - previous;
        String key = dayKey(account, date);
        int total = (int) Math.min(200000L, prefs.getInt(key, 0) + delta);
        var edit = prefs.edit().putLong("counter", counter).putInt("boot", boot);
        if (delta > 0) edit.putInt(key, total);
        return edit.commit() && delta > 0;
    }

    synchronized List<Day> pending(String account) {
        String prefix = "day:" + account + ":";
        List<Day> days = new ArrayList<>();
        for (Map.Entry<String, ?> entry : prefs.getAll().entrySet()) {
            if (!entry.getKey().startsWith(prefix) || !(entry.getValue() instanceof Integer count)) continue;
            String date = entry.getKey().substring(prefix.length());
            if (count > prefs.getInt("sent:" + account + ":" + date, 0)) days.add(new Day(date, count));
        }
        days.sort(java.util.Comparator.comparing(Day::date));
        return days;
    }

    synchronized void markSent(String account, Day day) {
        String key = "sent:" + account + ":" + day.date();
        prefs.edit().putInt(key, Math.max(prefs.getInt(key, 0), day.steps())).commit();
    }
}
