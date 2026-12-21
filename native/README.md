# GymAssistant Go · native Android preview

Open this directory as a standalone Android project. Kotlin, Jetpack Compose and Material 3. No WebView, browser, network permission, account or remote database. Requires Android 8 (API 26) or newer. The application ID is pl.gymassistant.mobile so the previous preview can remain installed.

## Build

Use JDK 17, Gradle 8.11.1 and Android SDK 35. With ANDROID_HOME configured, run:

    gradle testDebugUnitTest assembleDebug

Install the debug APK from build/outputs/apk/debug. Keep a stable signing key for updates. Builds from different ephemeral CI workers may have different debug certificates. Export before uninstalling. A separate unsigned release build can be generated with gradle assembleRelease and signed locally. No signing material is included.

## Migration and storage

Export gym.json from the previous app, then choose Import gym.json. Confirm only after checking the number of profiles. Import replaces all profiles after validation. The app keeps the previous successful snapshot privately. Save a separate JSON copy before clearing storage. Exported JSON contains personal information and is not encrypted. Plans use the most recent revision on or before the selected date. Each muscle is counted once per completed workout.

## Device checks before release

1. Test new profile creation and an import from the Windows app. Verify that a malformed file does not overwrite the current data.
2. Schedule a plan next week, include a timed plank and a weighted exercise. Verify date boundaries and the weekly summary.
3. Switch between shared and individual weights, rotate during a workout and check the rest timer. Save and restart.
4. Check measurements, editing history, language and theme changes, then export and re-import the file.
