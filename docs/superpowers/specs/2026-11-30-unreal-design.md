# UnReal — Instagram without Home feed or Reels (design)

Date: 2026-11-30
Status: approved design, pending spec review

## Goal

Android app that gives full access to Instagram (DMs, search, profiles, posts, stories,
notifications, own profile, posting, settings) **except**:

- the Home feed
- the Reels tab
- the Explore suggestion grid
- scrolling from one reel to the next

Reels sent in DMs or opened from a profile remain watchable, one at a time.

## Non-goals

- No unofficial/private Instagram API (ToS violation, ban risk).
- No iOS / desktop build.
- No Play Store publishing; installed by sideloading the APK.
- No parental-control-grade tamper resistance. User can always uninstall the app or use
  the official app; this is a self-control tool.

## Approach

Native Kotlin app, single Activity hosting a full-screen `WebView` on `https://www.instagram.com/`.
User logs in through Instagram's own web login. Cookies persist via `CookieManager`
(persist across launches). No address bar.

Rejected alternatives:
- Capacitor/JS wrapper — extra layers, no benefit.
- Firefox + uBlock filters — escapable via address bar.

## Components

### 1. `MainActivity` (Kotlin)
- Creates WebView: JavaScript on, DOM storage on, third-party cookies on for instagram.com,
  mobile user agent (default WebView UA).
- Start URL: `https://www.instagram.com/direct/inbox/`.
- Back button: `webView.goBack()` if possible, else exit app.
- File chooser support (`onShowFileChooser`) so posting / sending photos works.
- Injects `blocker.js` (from `assets/`) at document start via
  `WebViewCompat.addDocumentStartJavaScript` (androidx.webkit), restricted to
  `https://www.instagram.com`. Fallback if feature unsupported: inject in `onPageStarted`
  and `onPageFinished`.

### 2. `RouteRules` (Kotlin, pure, unit-tested)
`fun decide(path: String): Decision` where `Decision` is `Allow` or `Redirect(path)`.
Used by `shouldOverrideUrlLoading` for full-page navigations.

| Path (normalized, trailing slash optional) | Decision |
|---|---|
| `/` | Redirect `/direct/inbox/` |
| `/reels/` exactly | Redirect `/direct/inbox/` |
| `/explore/` exactly | Redirect `/explore/search/` |
| anything else | Allow |

`/reels/<id>/` and `/reel/<id>/` are **allowed** (single reel viewing).

### 3. `blocker.js` (asset, logic unit-tested with Node)
Instagram is a single-page app; most navigation happens via `history.pushState` /
`replaceState` / `popstate`, which never reaches `shouldOverrideUrlLoading`. So the same
rules are mirrored in JS:

- Wrap `history.pushState` and `history.replaceState`; listen to `popstate`.
- On every URL change, apply the route table above; redirects use `location.replace(...)`.
- **One-reel lock:**
  - Reel path regex: `^/reels?/([A-Za-z0-9_-]+)/?$`.
  - When entering a reel path from a non-reel path, store `lockedReelId`.
  - While locked, navigation to a *different* reel id is reverted:
    `history.back()` if it came via `pushState`, `location.replace(lockedUrl)` otherwise.
  - Navigation to any non-reel path clears the lock (back button works normally).
  - Block vertical swipe on reel pages: `touchmove` listener (capture, `passive:false`)
    calling `preventDefault()` when vertical delta dominates; also block `wheel`.
- Pure decision logic lives in functions with no DOM access so it can be tested in Node:
  `decideRoute(path)`, `reelLockStep(state, newPath) -> {state, action}`.

### 4. Cosmetic CSS (injected by `blocker.js`)
Hide links to blocked destinations:
`a[href="/"], a[href="/reels/"], a[href="/explore/"]` → `display:none !important`.
Also hide the Explore grid if rendered under `/explore/search/`.
Cosmetic only — blocking correctness never depends on CSS selectors.

### 5. External links
URLs whose host is not `instagram.com` / `*.instagram.com` / `*.cdninstagram.com` /
`*.fbcdn.net` open in the system browser via `Intent.ACTION_VIEW`.

## Data flow

```
user tap -> Instagram SPA -> history.pushState -> blocker.js decide -> allow | replace/back
full load -> shouldOverrideUrlLoading -> RouteRules.decide -> allow | loadUrl(redirect)
```

## Error handling

- Instagram layout changes: worst case a hidden icon reappears; route blocking unaffected.
- Instagram URL scheme changes: blocking may leak; fix = update route table (one place per
  layer).
- No network: WebView default error page; pull-to-refresh not needed (back/relaunch).

## Testing

- JVM unit tests for `RouteRules`.
- Node tests for `blocker.js` pure functions (`decideRoute`, `reelLockStep`).
- Manual device checklist:
  1. Fresh launch lands on DM inbox, login persists after restart.
  2. Tap where Home would be / navigate to `/` → back in inbox.
  3. `/reels/` unreachable.
  4. Open reel from a DM → plays; swipe up/down does nothing; back returns to chat.
  5. Explore → lands on search; search a profile, open it.
  6. Open a reel from that profile → plays, no swipe to next.
  7. Send a photo in DM (file chooser works).
  8. External link opens system browser.

## Build / install

Machine state (2026-11-30): JDK 21 present at `C:\Program Files\Java\jdk-21.0.12`
(use for Gradle); Node present; **no Android SDK / adb** — must be installed
(Android Studio, or command-line tools + `sdkmanager`) before building.

Gradle Android project, minSdk 26, targetSdk latest stable. Debug APK built via
`gradlew assembleDebug`, installed via `adb install` or copying APK to phone.
