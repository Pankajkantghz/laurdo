package app.laurdo.run;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.location.Location;
import android.os.SystemClock;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.time.Instant;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;

final class RunStore extends SQLiteOpenHelper {
    record Run(long id, long started, long startTick, long durationMs, double meters, double peak, boolean finished) {
        long activeMs() {
            return finished ? durationMs : Math.max(0, SystemClock.elapsedRealtime() - startTick);
        }
    }
    record Point(double lat, double lon, boolean startsSegment) {}

    private final Context context;

    RunStore(Context context) {
        super(context, "runs.db", null, 2);
        this.context = context.getApplicationContext();
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE runs (id INTEGER PRIMARY KEY, started INTEGER NOT NULL, tick INTEGER NOT NULL, duration INTEGER NOT NULL DEFAULT 0, meters REAL NOT NULL DEFAULT 0, peak REAL NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0)");
        addSyncFields(db);
        db.execSQL("CREATE TABLE fixes (id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, tick INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, accuracy REAL NOT NULL, speed REAL NOT NULL, segment_start INTEGER NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        if (oldVersion < 2) addSyncFields(db);
    }

    private void addSyncFields(SQLiteDatabase db) {
        db.execSQL("ALTER TABLE runs ADD COLUMN sync_id TEXT");
        db.execSQL("ALTER TABLE runs ADD COLUMN account_id TEXT");
        db.execSQL("ALTER TABLE runs ADD COLUMN uploaded INTEGER NOT NULL DEFAULT 0");
    }

    void assignLocalRuns(String accountId) {
        getWritableDatabase().execSQL("UPDATE runs SET account_id = ? WHERE account_id IS NULL", new Object[]{accountId});
    }

    List<Run> pending(String accountId) {
        return readRuns(null, "finished = 1 AND uploaded = 0 AND account_id = ?", new String[]{accountId});
    }

    void markUploaded(long id) {
        getWritableDatabase().execSQL("UPDATE runs SET uploaded = 1 WHERE id = ?", new Object[]{id});
    }

    JSONObject uploadPayload(Run run) throws JSONException {
        JSONArray points = new JSONArray();
        Location previous = null;
        long previousTick = 0;
        int segment = -1;
        double kilometers = 0;
        try (Cursor c = getReadableDatabase().rawQuery(
                "SELECT tick, lat, lon, accuracy, speed, segment_start FROM fixes WHERE run_id = ? ORDER BY id",
                new String[]{Long.toString(run.id())})) {
            while (c.moveToNext()) {
                long tick = c.getLong(0);
                Location fix = new Location("gps");
                fix.setLatitude(c.getDouble(1));
                fix.setLongitude(c.getDouble(2));
                if (previous != null && tick <= previousTick) continue;
                if (previous == null || c.getInt(5) != 0 || tick - previousTick > 60000) {
                    segment++;
                } else {
                    double distance = distanceMeters(previous, fix);
                    if (distance < 3 || distance * 1000 / (tick - previousTick) > 12) continue;
                    kilometers += distance / 1000;
                }
                points.put(new JSONObject().put("timestamp", run.started() + tick - run.startTick())
                    .put("latitude", fix.getLatitude()).put("longitude", fix.getLongitude())
                    .put("accuracy", c.getDouble(3)).put("altitude", JSONObject.NULL)
                    .put("segment", segment).put("speedKmh", Math.min(43.2, c.getDouble(4))));
                previous = fix;
                previousTick = tick;
            }
        }
        if (points.length() < 2 || points.length() > 10000 || kilometers < 0.01 ||
                run.durationMs() < 1000 || run.durationMs() > 604800000) return null;
        SQLiteDatabase db = getWritableDatabase();
        db.execSQL("UPDATE runs SET sync_id = ? WHERE id = ? AND sync_id IS NULL",
            new Object[]{UUID.randomUUID().toString(), run.id()});
        try (Cursor c = db.rawQuery("SELECT sync_id FROM runs WHERE id = ?", new String[]{Long.toString(run.id())})) {
            if (!c.moveToFirst()) return null;
            return new JSONObject().put("trackingId", c.getString(0)).put("routePoints", points)
                .put("distanceKm", kilometers).put("durationSeconds", run.durationMs() / 1000)
                .put("activeMs", run.durationMs()).put("elapsedSeconds", (run.durationMs() + 999) / 1000)
                .put("ranAt", Instant.ofEpochMilli(run.started()).toString()).put("elevationM", JSONObject.NULL)
                .put("maxSpeedKmh", Math.min(43.2, run.peak()));
        }
    }

    static double distanceMeters(Location a, Location b) {
        double lat = Math.toRadians(b.getLatitude() - a.getLatitude());
        double lon = Math.toRadians(b.getLongitude() - a.getLongitude());
        double h = Math.pow(Math.sin(lat / 2), 2) + Math.cos(Math.toRadians(a.getLatitude())) *
            Math.cos(Math.toRadians(b.getLatitude())) * Math.pow(Math.sin(lon / 2), 2);
        return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
    }

    long begin() {
        ContentValues values = new ContentValues();
        values.put("started", System.currentTimeMillis());
        values.put("tick", SystemClock.elapsedRealtime());
        String account = RunSync.account(context);
        if (account != null) values.put("account_id", account);
        return getWritableDatabase().insertOrThrow("runs", null, values);
    }

    void append(long id, Location fix, double meters, double speed, boolean segmentStart) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            ContentValues values = new ContentValues();
            values.put("run_id", id);
            values.put("tick", fix.getElapsedRealtimeNanos() / 1_000_000);
            values.put("lat", fix.getLatitude());
            values.put("lon", fix.getLongitude());
            values.put("accuracy", fix.getAccuracy());
            values.put("speed", speed);
            values.put("segment_start", segmentStart ? 1 : 0);
            db.insertOrThrow("fixes", null, values);
            db.execSQL("UPDATE runs SET meters = meters + ?, peak = MAX(peak, ?), duration = MAX(duration, ?) WHERE id = ?",
                new Object[]{meters, speed, fix.getElapsedRealtimeNanos() / 1_000_000, id});
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    void finish(long id) {
        getWritableDatabase().execSQL("UPDATE runs SET finished = 1, duration = MAX(0, ? - tick) WHERE id = ? AND finished = 0",
            new Object[]{SystemClock.elapsedRealtime(), id});
    }

    void recoverInterrupted() {
        getWritableDatabase().execSQL("UPDATE runs SET finished = 1, duration = MAX(0, duration - tick) WHERE finished = 0");
    }

    Run latest() {
        var runs = readRuns("1");
        return runs.isEmpty() ? null : runs.get(0);
    }

    List<Run> readRuns(String limit) {
        return readRuns(limit, null, null);
    }

    private List<Run> readRuns(String limit, String selection, String[] args) {
        List<Run> runs = new ArrayList<>();
        try (Cursor c = getReadableDatabase().query("runs", new String[]{"id", "started", "tick", "duration", "meters", "peak", "finished"},
                selection, args, null, null, "id DESC", limit)) {
            while (c.moveToNext()) runs.add(new Run(c.getLong(0), c.getLong(1), c.getLong(2), c.getLong(3), c.getDouble(4), c.getDouble(5), c.getInt(6) != 0));
        }
        return runs;
    }

    List<Point> route(long id) {
        List<Point> points = new ArrayList<>();
        try (Cursor c = getReadableDatabase().rawQuery(
                "SELECT lat, lon, segment_start FROM fixes WHERE run_id = ? ORDER BY id", new String[]{Long.toString(id)})) {
            while (c.moveToNext()) points.add(new Point(c.getDouble(0), c.getDouble(1), c.getInt(2) != 0));
        }
        return points;
    }
}
