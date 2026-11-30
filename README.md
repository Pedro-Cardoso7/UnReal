# UnReal

Instagram without the endless scroll. An Android app that wraps instagram.com in a WebView and keeps everything useful — DMs, search, profiles, posts, stories, notifications, posting — while removing:

- the **Home feed** (redirects to Explore)
- the **Reels tab** (redirects to Explore)
- **scrolling the Explore grid** — you see the first screen of it, nothing more
- **scrolling from one reel to the next** — a reel sent to you in a DM, or opened from a profile, plays on its own; swiping to the next one is blocked

You log in through Instagram's own web login. No unofficial APIs are used.

The app opens on Instagram's **Explore page**, which is its main page: the grid is visible but can't be scrolled, the search bar works, and the bottom tab bar (minus Home and Reels) gets you to DMs, notifications and your profile. Back goes to the previous page; on Explore, press back twice to exit.

## How it works

Blocking happens in two layers that share the same route table:

| Path | Action |
|---|---|
| `/` (Home) | redirect to `/explore/` |
| `/reels/` (Reels tab) | redirect to `/explore/` |
| `/explore/` (grid) | allowed, scrolling blocked |
| anything else | allowed |

- **`RouteRules.kt`** — applied to full page loads via `shouldOverrideUrlLoading`.
- **`blocker.js`** — injected at document start; Instagram is a single-page app, so it hooks `history.pushState` / `replaceState` / `popstate` and applies the same rules to in-app navigation. It also implements the **one-reel lock**: once a reel is opened, navigating to a different reel id reverts to the original, and vertical swipes are blocked on reel pages and on the Explore grid. CSS hides the Home / Reels links (cosmetic only — blocking relies on URLs, not page layout).
- Links outside Instagram open in the system browser.

## Project layout

```
app/src/main/assets/blocker.js                 injected JS (route rules, reel lock, swipe block, CSS)
app/src/main/java/com/unreal/app/RouteRules.kt Kotlin route table + Instagram host check
app/src/main/java/com/unreal/app/MainActivity.kt WebView shell
app/src/test/java/com/unreal/app/RouteRulesTest.kt
tests/js/blocker.test.js                       Node tests for blocker.js logic
docs/superpowers/specs/                        design spec
docs/superpowers/plans/                        implementation plan
```

## Requirements

- JDK 17+ (built with JDK 21)
- Android SDK with platform `android-36` and build-tools `36.1.0`
- Node 18+ (for JS tests)
- `local.properties` with `sdk.dir=<path to Android SDK>` (not committed)

## Build

```bash
./gradlew :app:assembleDebug
```

APK: `app/build/outputs/apk/debug/app-debug.apk`

## Test

```bash
./gradlew :app:testDebugUnitTest
node --test tests/js/blocker.test.js
```

## Install

- **USB:** enable USB debugging on the phone, then `adb install -r app/build/outputs/apk/debug/app-debug.apk`
- **Manual:** copy the APK to the phone, open it, allow "Install unknown apps".

## Limitations

- If Instagram changes its URL scheme, route rules need updating (one table in `RouteRules.kt`, one in `blocker.js`).
- If Instagram changes its page layout, a hidden icon may reappear; blocking itself is unaffected.
- Vertical swipes are blocked on reel pages, which also stops scrolling a reel's comment sheet.
- This is a self-control tool, not tamper-proof: the official app or a browser still work.

## Auto-update

Every push to `master` runs [`.github/workflows/release.yml`](.github/workflows/release.yml): tests, builds a signed release APK and publishes it as a GitHub Release tagged `v<100 + run number>`. On launch the app checks the repo's latest release; if its tag is newer than the installed `versionCode` it offers to download and install it (Android always asks you to confirm the install).

Setup (once):

1. Make the GitHub repo **public** (the app reads releases without a token).
2. Add repository secrets (Settings → Secrets and variables → Actions) from `D:\Projects\tools\unreal-signing\SECRETS.txt`: `UNREAL_KEYSTORE_BASE64`, `UNREAL_KEYSTORE_PASSWORD`, `UNREAL_KEY_ALIAS`, `UNREAL_KEY_PASSWORD`.
3. Push to `master`, wait for the Release workflow, then on the phone uninstall any debug build and install the APK from the release page. From then on updates come in through the app.

The signing key (`release.jks`) must never be committed or lost: updates only install if signed with the same key.

Build a signed release locally:

```bash
export UNREAL_KEYSTORE_PATH=... UNREAL_KEYSTORE_PASSWORD=... UNREAL_KEY_ALIAS=unreal UNREAL_KEY_PASSWORD=...
./gradlew :app:assembleRelease
```
