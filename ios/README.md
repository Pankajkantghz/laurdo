# Laurdo iPhone steps companion

Open `LaurdoSteps.xcodeproj` in Xcode on a Mac. Choose your signing team and a unique bundle identifier, enable HealthKit and HealthKit background delivery for the app identifier, and install on an iPhone. HealthKit requires a real device and appropriate provisioning.

Sign in to Laurdo Staging, tap **Enable Apple Health steps**, and grant step access. The companion reads daily totals from HealthKit and syncs them to the staging account on opening and on HealthKit background notifications. iOS controls delivery timing. If sync is interrupted, open the app while online to retry. Use **Disable automatic steps** to stop observation.

The app reads the last seven days on sync to include delayed Watch updates. The server retains the highest synced total for each date and preserves manual corrections. HealthKit does not reveal whether read access was denied, so check Health settings if no steps appear.

The staging API URL is in `LaurdoSteps/LaurdoStepsApp.swift`. Building and signing this target requires Xcode and an Apple developer team.
