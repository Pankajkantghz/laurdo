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

final class RunStore extends SQLiteOpenHelper {
    record Run(long id, long started, long startTick, long durationMs, double meters, double peak, boolean finished) {
        long activeMs() {
            return finished ? durationMs : Math.max(0, SystemClock.elapsedRealtime() - startTick);
        }
    }
    record Point(double lat, double lon, boolean startsSegment) {}

    RunStore(Context context) { super(context, "runs.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE runs (id INTEGER PRIMARY KEY, started INTEGER NOT NULL, tick INTEGER NOT NULL, duration INTEGER NOT NULL DEFAULT 0, meters REAL NOT NULL DEFAULT 0, peak REAL NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0)");
        db.execSQL("CREATE TABLE fixes (id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, tick INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, accuracy REAL NOT NULL, speed REAL NOT NULL, segment_start INTEGER NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}

    long begin() {
        ContentValues values = new ContentValues();
        values.put("started", System.currentTimeMillis());
        values.put("tick", SystemClock.elapsedRealtime());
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
        List<Run> runs = new ArrayList<>();
        try (Cursor c = getReadableDatabase().query("runs", new String[]{"id", "started", "tick", "duration", "meters", "peak", "finished"},
                null, null, null, null, "id DESC", limit)) {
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
