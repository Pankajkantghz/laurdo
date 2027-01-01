package app.laurdo.run;

import android.app.job.*;
import android.content.*;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

public final class RunSync extends JobService {
    private static final String API = "https://laurdo-staging.vercel.app/api";
    private static final String SESSION_COOKIE = "__Host-laurdo_session";
    private static final String CSRF_COOKIE = "__Host-laurdo_csrf";
    private static final String KEY_ALIAS = "laurdo-run-session";
    private static final int JOB_ID = 20261;
    static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private Future<?> running;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("run-sync", MODE_PRIVATE);
    }

    static boolean hasSession(Context context) { return prefs(context).contains("session"); }

    static String session(Context context) throws Exception {
        String encrypted = prefs(context).getString("session", null);
        return encrypted == null ? null : decrypt(encrypted);
    }

    static void signInRequired(Context context) {
        prefs(context).edit().remove("session").putString("status", "Sign in again to resume sync.").apply();
    }

    static String account(Context context) { return prefs(context).getString("account", null); }

    static String status(Context context) {
        return prefs(context).getString("status", "Sign in to sync completed runs to Laurdo.");
    }

    private static void status(Context context, String message) {
        prefs(context).edit().putString("status", message).apply();
    }

    static void schedule(Context context) {
        if (account(context) == null || !prefs(context).contains("session")) return;
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        scheduler.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(context, RunSync.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setBackoffCriteria(30000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
            .build());
    }

    static void login(Context context, String email, String password) throws Exception {
        Response csrf = request("/auth/csrf", null, null, null);
        String csrfToken = csrf.json.getString("csrfToken");
        String csrfCookie = csrf.cookie(CSRF_COOKIE);
        Response login = request("/auth/login", csrfCookie, csrfToken,
            new JSONObject().put("email", email).put("password", password));
        if (login.code != 200) throw new IOException("Sign-in failed. Check your details and connection.");
        String account = login.json.getJSONObject("data").getJSONObject("user").getString("id");
        String session = login.cookie(SESSION_COOKIE);
        if (session == null) throw new IOException("Laurdo did not return a session.");
        String encrypted = encrypt(session);
        String previous = account(context);
        if (previous != null && !previous.equals(account)) StepTrackerService.disable(context);
        try (RunStore store = new RunStore(context)) {
            store.assignLocalRuns(account);
        }
        prefs(context).edit().putString("account", account).putString("session", encrypted)
            .putString("status", "Signed in. Waiting to sync completed runs.").apply();
        schedule(context);
        StepSync.schedule(context);
    }

    @Override public boolean onStartJob(JobParameters job) {
        running = IO.submit(() -> {
            boolean retry = false;
            String owner = account(this);
            try {
                String encrypted = prefs(this).getString("session", null);
                if (owner != null && encrypted != null) retry = upload(owner, decrypt(encrypted));
            } catch (java.security.GeneralSecurityException e) {
                requireSignIn();
            } catch (Exception e) {
                status(this, "Sync pending. Laurdo will retry automatically.");
                retry = true;
            } finally {
                jobFinished(job, retry);
            }
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters job) {
        if (running != null) running.cancel(true);
        return true;
    }

    private boolean upload(String owner, String session) throws Exception {
        try (RunStore store = new RunStore(this)) {
            var pending = store.pending(owner);
            if (pending.isEmpty()) {
                status(this, "All eligible runs synced.");
                return false;
            }
            Response profile = request("/auth/me", session, null, null);
            if (profile.code == 401 || (profile.code == 200 && !owner.equals(profile.json.getJSONObject("data").getString("id")))) {
                requireSignIn();
                return false;
            }
            if (profile.code != 200) throw new IOException("Profile unavailable");
            Response csrf = request("/auth/csrf", session, null, null);
            String csrfToken = csrf.json.getString("csrfToken");
            String csrfCookie = csrf.cookie(CSRF_COOKIE);
            if (csrfCookie == null) throw new IOException("No CSRF cookie");
            boolean localOnly = false;
            for (RunStore.Run run : pending) {
                if (Thread.currentThread().isInterrupted()) return true;
                JSONObject payload = store.uploadPayload(run);
                if (payload == null) {
                    localOnly = true;
                    continue;
                }
                Response saved = request("/runs", session + "; " + csrfCookie, csrfToken, payload);
                if (saved.code == 401) {
                    requireSignIn();
                    return false;
                }
                if (saved.code == 400) {
                    localOnly = true;
                    continue;
                }
                if (saved.code != 201) throw new IOException("Upload unavailable");
                store.markUploaded(run.id());
            }
            status(this, localOnly ? "Some runs remain on this phone because their GPS data could not be uploaded." : "All eligible runs synced.");
            return false;
        }
    }

    private void requireSignIn() {
        prefs(this).edit().remove("session").putString("status", "Sign in again to resume sync.").apply();
    }

    private static SecretKey key() throws Exception {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        if (keys.getKey(KEY_ALIAS, null) instanceof SecretKey key) return key;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    private static String encrypt(String session) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key());
        return Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + "." +
            Base64.encodeToString(cipher.doFinal(session.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
    }

    static String decrypt(String value) throws Exception {
        String[] parts = value.split("\\.", 2);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }

    record Response(int code, JSONObject json, java.util.Map<String, java.util.List<String>> headers) {
        String cookie(String name) {
            for (var entry : headers.entrySet()) {
                if (!"Set-Cookie".equalsIgnoreCase(entry.getKey())) continue;
                for (String value : entry.getValue()) {
                    if (value.startsWith(name + "=")) return value.split(";", 2)[0];
                }
            }
            return null;
        }
    }

    static Response request(String path, String cookie, String csrf, JSONObject body) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(API + path).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("X-Time-Zone", java.util.TimeZone.getDefault().getID());
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(15000);
            if (cookie != null) connection.setRequestProperty("Cookie", cookie);
            if (csrf != null) connection.setRequestProperty("X-CSRF-Token", csrf);
            if (body != null) {
                connection.setRequestMethod("POST");
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                try (var output = connection.getOutputStream()) { output.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            }
            int code = connection.getResponseCode();
            JSONObject json = new JSONObject();
            if (code == 200) {
                try (var input = connection.getInputStream(); var output = new java.io.ByteArrayOutputStream()) {
                    byte[] buffer = new byte[4096];
                    int count;
                    while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                    json = new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
                }
            }
            return new Response(code, json, connection.getHeaderFields());
        } finally {
            connection.disconnect();
        }
    }
}
