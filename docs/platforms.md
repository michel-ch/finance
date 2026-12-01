# Platforms: web bundle, Android, and the online version

One source tree, `webapp/`, ships four ways. The development server on 8765 serves
`webapp/` directly; the folders below are **packaging targets**, regenerated from it
and gitignored, never edited by hand.

| Target | Folder | What it is | How it is built |
|---|---|---|---|
| Development | `webapp/` | pages + compiled `build/**/*.js`, React and pdf.js from unpkg | `npm run build:jsx` after a `.jsx` edit |
| Web (offline) | `web/dist/` | the same pages with React, ReactDOM, pdf.js and its worker vendored into `vendor/`; no `.jsx`, no `serve.py`; host it anywhere static | `npm run build:web` (compiles the JSX first) |
| Android (offline) | `android/` → `app/build/outputs/apk/debug/FN-<version>-debug.apk` | a Gradle/Kotlin app whose single `MainActivity` runs the web bundle in a WebView, served from the APK's assets by `androidx.webkit.WebViewAssetLoader` at `https://appassets.androidplatform.net/assets/www/` | `android/build-apk.bat`, or `npm run build:web` then `gradlew assembleDebug` |
| Online | `online/dist/`, served by `server/` | the web bundle with `online/src/auth.js` in place of `webapp/auth.js`: email + password accounts, data in Postgres, the device's `localStorage` as a cache. A separate product, not a mode of the offline one — see `docs/plans/server-plan.md` | `npm run build:online`; `server/docker-compose.yml` bakes it into the app image |

iOS is deliberately not started; the design handoff's SwiftUI / Jetpack Compose rebuilds
are a later effort. The Android shell exists so the full app is installable today with
the same data model and `localStorage` database.

## Why the Android shell is a WebView

Everything Finch knows lives in `localStorage`. `WebViewAssetLoader` gives the bundle a
real `https://` origin, so storage persists across launches, relative script paths
resolve, and none of the `file://` restrictions (storage, workers, mixed origins) apply.
Back walks the WebView history; any navigation to another host — only the opt-in
TradingView chart can produce one — is handed to the system browser so the app never
leaves its origin. `INTERNET` is declared solely for that chart. System backup is off
(`allowBackup="false"` plus data-extraction rules that exclude cloud backup and device
transfer), so the plaintext `localStorage` never leaves the phone; a phone change goes
through Settings' JSON export.

## `tests/scripts/build-web.mjs`

- Copies `webapp/` minus `.jsx`, `serve.py`, `__pycache__` and `_template.html`.
- `--online` writes `online/dist/` instead: same copy and vendoring, then
  `online/src/auth.js` replaces `auth.js` and three strings of offline-only copy
  (the "never leaves this machine" lines, the signup `minlength`) are reworded; the
  build fails if a string is not found exactly once. No Android mirror.
- Downloads the four CDN files once into `web/.vendor-cache/` (gitignored) and copies
  them into `dist/vendor/`; a rebuild never touches the network. Each file carries a
  `sha384` pin in `VENDOR`, checked on the download and on every cached copy, so a
  tampered CDN response or cache fails the build instead of shipping.
- Rewrites every `https://unpkg.com/...` script tag to `../vendor/<file>` (all React
  pages sit one folder below the bundle root) and drops the CDN-only `crossorigin`.
  `import-flow.jsx` resolves the pdf.js worker next to whichever `pdf.min.js` loaded, so
  it needs no rewrite.
- Mirrors `dist/` into `android/app/src/main/assets/www/` unless `--no-android`.
- `--check` (`npm run build:web:check`) fails if `dist/` is missing or any page still
  references unpkg. The Gradle build fails with a clear message if the assets are
  missing.

## Visual styles

`webapp/tokens.css` carries the design handoff's three styles — Glass (default), Vault,
Mono — in light and dark, keyed by `data-style` / `data-theme` / `data-accent` on `<html>`
and chosen in Settings → Appearance → Style (persisted as `profile.style`). The handoff's
token names are aliases of the names components already use, so no component changed
to adopt them. Glass paints a gradient page (`--frame-bg`) behind translucent, blurred
cards; Vault is navy and gold with mono numerals; Mono is black-and-white with one blue
and no borders. All six families are self-hosted in `webapp/fonts/` (Space Grotesk and
JetBrains Mono were added for Vault with `tests/scripts/fetch-fonts.mjs`); the stacks still fall
through to Geist / Geist Mono if a file is missing.

Contrast was re-measured after mapping (worst-case surface per style). Primary and
secondary text clear AA everywhere. The handoff's tertiary text did not (3.1, 3.7, 3.4
and 3.0:1), so `--text-tertiary` is darkened per theme to clear 4.5:1; the values and
reasons are commented in `tokens.css`. Still short of 4.5:1 and left for a designer:
white on the Glass-light teal button fill (3.7), white on Mono-dark blue (3.7), the
Glass-light `positive` green as 13 px text (2.9), and `--accent` as small text (3.3;
`--accent-ink` is the AA-safe choice).

## Verified on the emulator (2026-10-31, Medium_Phone_API_35)

`adb install -r` of the debug APK, launch, sign-up, force-stop and relaunch: the app
came back in the signed-in session on onboarding, not at the sign-up form, so the
`localStorage` database persists under the asset-loader origin. Fonts, CSS, React and
the engines all load from the APK; the Glass gradient fills the screen. The desktop
shell's root is `minHeight: 100vh` because the WebView does not paint the canvas below
a shorter document with the page background (it showed as a black band).

## Verified: signed release build (2026-11-01, same emulator)

`apksigner verify` on `FN-<version>-release.apk` confirmed APK Signature Scheme v2 with the
`CN=FN` certificate. Installed over the previous debug build (required an uninstall
first — debug and release keys differ, so Android refuses the update otherwise),
launched, reached the sign-up screen. Home screen and app drawer both show the "FN"
label and the white/navy launcher icon.

## App identity and release signing

The installed app's label and launcher icon are **"FN"** (white background, dark blue
letters — `android/app/src/main/res/drawable/ic_launcher_foreground.png` over
`@color/ic_launcher_bg`), set in `strings.xml`/`colors.xml` and distinct from the web
app's own in-page "Finch" branding. `app/build.gradle.kts` sets
`base.archivesName = "FN-<version>"` (the version is `appVersion` in `app/build.gradle.kts`), so builds output `FN-<version>-debug.apk` / `FN-<version>-release.apk`.

`assembleRelease` signs automatically when `android/keystore.properties` exists (store
path, passwords, key alias — all local-only, gitignored alongside the `.jks` itself);
without it, `assembleRelease` has no signing config. Generate one with `keytool`
(see `android/README.md` for the exact command) and verify a built APK with:

```bash
<ANDROID_SDK>/build-tools/<version>/apksigner verify --verbose --print-certs \
  app/build/outputs/apk/release/FN-<version>-release.apk
```

## What is not done

- Per-screen refinement from the handoff's `screens.md`; this pass is tokens, the style
  switch and the page background only.
- A `WebChromeClient.onShowFileChooser` for devices whose WebView does not open the
  CSV/PDF picker on its own.
