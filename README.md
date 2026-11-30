# UnReal

Instagram without the endless scroll. An Android app that wraps instagram.com in a WebView and keeps everything useful — DMs, search, profiles, posts, stories, notifications, posting — while removing:

- the **Home feed** (redirects to search)
- the **Reels tab** (redirects to search)
- the **Explore grid** (redirects to search)
- **scrolling from one reel to the next** — a reel sent to you in a DM, or opened from a profile, plays on its own; swiping to the next one is blocked

You log in through Instagram's own web login. No unofficial APIs are used.

The app opens on Instagram's **search page**, which is its main page: it has the bottom tab bar (minus Home and Reels) for getting to DMs, notifications and your profile. Back goes to the previous page; on the search page, press back twice to exit.

## How it works

Blocking happens in two layers that share the same route table:

| Path | Action |
|---|---|
| `/` (Home) | redirect to `/explore/search/` |
| `/reels/` (Reels tab) | redirect to `/explore/search/` |
| `/explore/` (grid) | redirect to `/explore/search/` |
| anything else | allowed |

- **`RouteRules.kt`** — applied to full page loads via `shouldOverrideUrlLoading`.
- **`blocker.js`** — injected at document start; Instagram is a single-page app, so it hooks `history.pushState` / `replaceState` / `popstate` and applies the same rules to in-app navigation. It also implements the **one-reel lock**: once a reel is opened, navigating to a different reel id reverts to the original, and vertical swipes on reel pages are blocked. CSS hides the Home / Reels links (cosmetic only — blocking relies on URLs, not page layout).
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
