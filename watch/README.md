# Goal tracker watch app (Wear OS)

A Wear OS app and tile for the two daily goals: Exercise done and Treadmill minutes.
Tap at the gym, and the watch keeps the entry in a queue. Once the watch is on home
Wi-Fi it sends the entry to the Pi API (`http://192.168.15.10:3005`) with the tap time.

- **Exercise done** (tile): queues the entry and closes at once.
- **Treadmill** (tile or app list): pick minutes, tap "Log". The app screen also has "Exercise done" and the server URL setting.
- The tile's top line shows how many entries wait for Wi-Fi, or the last sync result,
  such as "Exercise already logged today" (the API allows one entry per goal per day).
  A sync result shows only on the day it happened.

## How the sync works

`SyncWorker` (WorkManager) runs after each tap and each time the app opens with entries
waiting. It asks Wear OS for Wi-Fi with `ConnectivityManager.requestNetwork`, then calls
`GET /goals` and `POST /goals/:id/entries` for each queued entry. 201 or 409 drops the entry,
any other answer keeps it. With no Wi-Fi in 30 seconds the job retries later (linear backoff
from 10 minutes).

## Build

The Pi has the JDK, the Android SDK and an arm64 `aapt2`, so the build runs there:

```sh
watch/build-on-pi.sh                 # unit tests + debug APK
watch/build-on-pi.sh assembleDebug   # APK only
```

The APK lands on the Pi at `~/builds/goal-tracker-watch/app/build/outputs/apk/debug/app-debug.apk`.

## Install on the watch

Run adb on the Mac, with the watch on the same Wi-Fi. The `adb` in the Pi's Android SDK is built for
x86-64 and doesn't start on the Pi's ARM CPU. Once, install adb with
`brew install --cask android-platform-tools`. Then:

1. On the watch: Settings > About watch > Software information, tap "Software version" 5 times to turn on Developer options.
2. Developer options > Wireless debugging > on, then "Pair new device". The watch shows an IP, a pairing port and a code.
3. `adb pair <ip>:<pairing port>` and type the code.
4. `adb connect <ip>:<port>` with the port shown on the Wireless debugging screen (not the pairing port).
5. Copy the APK from the Pi: `scp pi:builds/goal-tracker-watch/app/build/outputs/apk/debug/app-debug.apk /tmp/`
6. `adb install -r /tmp/app-debug.apk`
7. On the watch, add the "Goals" tile: swipe to the end of the tiles, tap "+".
