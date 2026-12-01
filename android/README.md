# FN for Android

A native Android app that runs the same local-first Finch web app that ships in
`../web/`, inside a WebView. Same screens, same data model, same `localStorage`
database — nothing leaves the device. Installed app name/icon: **FN** (white
background, dark blue letters); the web app's own in-page branding still reads
"Finch" — that's the product's UI copy, not the Android package identity.

- Package `app.finch`, min SDK 26, target/compile SDK 35, Kotlin, AGP 8.7.
- `MainActivity` serves the bundle from the APK's assets through
  `androidx.webkit.WebViewAssetLoader` at `https://appassets.androidplatform.net/assets/www/`,
  so the app has a real origin: `localStorage` persists across launches, relative
  script paths resolve, and none of the `file://` restrictions apply.
- Back button walks the WebView history; any link to another host (only the
  opt-in TradingView chart) opens in the system browser instead of the app.
- No analytics, no network at run time. `INTERNET` is declared solely for that
  opt-in chart.
- No system backup: `allowBackup="false"` plus `res/xml/data_extraction_rules.xml`
  (excludes everything from cloud backup and device-to-device transfer), so the
  plaintext ledger never leaves the device that way. Moving to a new phone means
  Settings -> Backup -> Export as JSON, then Import on the new one.

## Build

Prerequisites (all present on this machine): JDK 17 (`JAVA_HOME`), Android SDK
with platform 35 and build-tools 35 (`ANDROID_HOME`), Node 18+ for the bundle
script. Gradle itself is fetched by the wrapper on first run.

```bat
build-apk.bat
```

which is the same as:

```bash
cd ../tests && npm run build:web        # compiles the JSX, writes web/dist and app/src/main/assets/www
cd ../android && gradlew.bat assembleDebug
```

Output: `app/build/outputs/apk/debug/FN-<version>-debug.apk` (about 5 MB). Install on a
connected device or emulator with:

```bash
adb install -r app/build/outputs/apk/debug/FN-<version>-debug.apk
```

`app/src/main/assets/www/` is generated and gitignored; the Gradle build fails
with a clear message if it is missing, so run the bundle step first.

## Release build

`assembleRelease` signs automatically when `android/keystore.properties` exists
(path to the `.jks`, store/key passwords, key alias — all local-only, gitignored,
never committed) by wiring a `signingConfigs.release` block in
`app/build.gradle.kts`. Without that file, `assembleRelease` falls through with
no signing config and produces an unsigned APK.

Generate a local release keystore once:

```bash
cd android
keytool -genkeypair -v -keystore fn-release.jks -alias fn-release \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass <password> -keypass <password> -dname "CN=FN, OU=Finch, O=Finch, C=FR"
cat > keystore.properties <<EOF
storeFile=fn-release.jks
storePassword=<password>
keyAlias=fn-release
keyPassword=<password>
EOF
```

Verify a built APK's signature:

```bash
<ANDROID_SDK>/build-tools/<version>/apksigner verify --verbose --print-certs \
  app/build/outputs/apk/release/FN-<version>-release.apk
```

Output: `app/build/outputs/apk/release/FN-<version>-release.apk`.

## What the shell does not do yet

- No native navigation, sheets or dialogs: the web app's own desktop/mobile
  shells render inside the WebView (phone widths get the mobile shell). The
  design handoff's Jetpack Compose rebuild is a separate, later effort.
- File pickers (CSV/PDF import) use the WebView's default `<input type=file>`
  handling; if a device's WebView does not open the chooser, a
  `WebChromeClient.onShowFileChooser` implementation is the fix.
