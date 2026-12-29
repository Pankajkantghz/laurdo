# Laurdo Run for Android

Open this directory in Android Studio with JDK 17 or newer, Android SDK 35, and Gradle 8.9. Select an Android 8.0 or newer device and run the app. From an installed Gradle 8.9, run `gradle :app:assembleDebug` to build the debug APK.

Start the run with the app visible and grant precise location. Android keeps the GPS recording service active with a notification. A run can be finished from the app or notification. Routes, duration, distance and speed are stored in the app's local database. Use **Sign in to Laurdo** to connect your staging account. Finished GPS runs sync automatically when Android schedules the upload on an available connection. Runs shorter than 10 metres or without a valid route stay on the phone.

For a device test, start outdoors and wait for a GPS fix. Turn off Wi-Fi and mobile data, switch apps and lock the screen while moving, then reopen Laurdo Run. Check that the route and distance advanced. Finish the run, reopen the app, and check Run history. Force-stopping the app ends recording. On reopening, the app recovers the route it had stored.
