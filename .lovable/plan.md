Your app is currently a TanStack Start web app. To ship it as iOS, Android, and desktop apps without rewriting it, wrap the existing web build in two native shells:

- **Mobile (iOS + Android)** → Capacitor
- **Desktop (Mac, Windows, Linux)** → Electron

Both shells just load your already-built web app, so all current features (BeatPlayer, NowPlayingBar, recorder, auth) work as-is.

## 1. Mobile — Capacitor (iOS + Android)

Capacitor wraps the web build into a native iOS/Android project. You get App Store / Play Store distribution and access to native APIs (mic, files, share).

Steps:
1. Install Capacitor + iOS + Android platforms.
2. Add `capacitor.config.ts` (app id, name, points to `dist/` web output).
3. Run `npx cap add ios` and `npx cap add android` — generates native projects.
4. Build web (`vite build`), then `npx cap sync` to copy assets in.
5. Open in Xcode (`npx cap open ios`) or Android Studio (`npx cap open android`) to run on simulator/device and submit to stores.

Notes:
- iOS build / App Store submission **must be done on a Mac with Xcode**. Lovable's sandbox cannot produce a signed `.ipa`.
- Android `.apk`/`.aab` can be built locally in Android Studio.
- Mic recording (your RecorderPanel) needs `NSMicrophoneUsageDescription` (iOS) and `RECORD_AUDIO` permission (Android) — added once in the native projects.
- Apple Sign-In already in your app needs the Apple capability enabled in Xcode + Apple Developer account ($99/yr).

## 2. Desktop — Electron

Electron wraps the same web build into a `.app` (Mac), `.exe` (Windows), and `.AppImage`/`.deb` (Linux).

Steps:
1. Install `electron` + `@electron/packager` as dev deps.
2. Set `base: './'` in `vite.config.ts` (required so assets load from `file://`).
3. Add `electron/main.cjs` that opens a `BrowserWindow` loading `dist/index.html`.
4. Set `"main": "electron/main.cjs"` in `package.json`.
5. Package per platform: `npx @electron/packager . "Lyrical Miricals" --platform=darwin|win32|linux --arch=x64`.

Notes:
- Lovable's sandbox can build Linux/Windows/Mac packages but **cannot produce signed/notarized macOS `.dmg`** — code signing for Mac App Store needs a real Mac + Apple Developer account.
- Mic access works out of the box on desktop Electron.

## Recommended order

1. **Keep the web app as the source of truth.** All features stay in the current TanStack codebase.
2. **Add Capacitor first** (biggest win — phones). I'll set up the config + native projects in this repo. You then open in Xcode/Android Studio on your machine to run/submit.
3. **Add Electron second** for desktop. I'll set it up so you can run `npm run electron:build` to produce installers.
4. **Each new feature you add to the web app** automatically ships to all three by re-running `vite build` + `npx cap sync` (mobile) or repackaging (desktop).

## What I need from you to start

Pick one (or all three — I can do them in sequence):
- **A.** Set up Capacitor (iOS + Android) now.
- **B.** Set up Electron (desktop) now.
- **C.** Both, in one go.

For mobile, also confirm:
- **App ID** (reverse-DNS, e.g. `com.lyricalmiricals.app`)
- **Display name** (default: "Lyrical Miricals")

## Limitations to know up front
- Lovable sandbox can scaffold and build the projects but **cannot submit to App Store / Play Store / Mac App Store** — those final steps happen on your machine with the relevant developer accounts.
- iOS dev requires a Mac. Android dev works on any OS.
- Some web-only things (e.g. service workers, `window`-only APIs in your studio) may need small tweaks once running natively — I'll handle those if any pop up after setup.
