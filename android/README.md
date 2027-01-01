# Laurdo Run for Android

Open this directory in Android Studio with JDK 17 or newer, Android SDK 35, and Gradle 8.9. Select an Android 8.0 or newer device and run the app. From an installed Gradle 8.9, run `gradle :app:assembleDebug` to build the debug APK.

Start the run with the app visible and grant precise location. Android keeps the GPS recording service active with a notification. A run can be finished from the app or notification. Routes, duration, distance and speed are stored in the app's local database. Use **Sign in to Laurdo** to connect your staging account. Finished GPS runs sync automatically when Android schedules the upload on an available connection. Runs shorter than 10 metres or without a valid route stay on the phone.

For a device test, start outdoors and wait for a GPS fix. Turn off Wi-Fi and mobile data, switch apps and lock the screen while moving, then reopen Laurdo Run. Check that the route and distance advanced. Finish the run, reopen the app, and check Run history. Force-stopping the app ends recording. On reopening, the app recovers the route it had stored.

## Automatic daily steps

Install the updated debug APK, sign in to Laurdo Staging, and select **Enable automatic steps**. Grant motion permission and, if prompted, notification permission. The phone's step counter runs in a foreground health service with an ongoing notification. GPS stays off for step counting. The first sensor reading establishes a baseline, so Android counts steps from when you enable tracking. The service attempts to resume after reboot; opening the companion can resume it if the device restricts startup.

The companion queues daily totals locally and syncs when a network is available. The Home step card refreshes on focus and while visible. Manually editing a day's total preserves that correction. Changing only the goal does not override automatic steps. On devices without a step counter, use manual logging.

To test, enable tracking, walk with the phone locked, wait for the background sync, and open Home in the same staging account. Stop tracking using the app or its notification. Device power restrictions and force-stopping can interrupt tracking. Totals spanning midnight are assigned to the day the sensor reports the change.
