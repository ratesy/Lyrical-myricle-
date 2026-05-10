# Native Apps — iOS, Android, Desktop

The native shells all load the published web app at
`https://lyrical-miracle-studios.lovable.app`, so any change you publish in
Lovable ships to all platforms without rebuilding the native projects.

App ID: `com.lyricalmiracle.studios`
App Name: `Lyrical Miricals`

---

## Mobile (iOS + Android) — Capacitor

Capacitor is already configured (`capacitor.config.ts`). Run these on your
own machine after exporting / cloning the repo:

```bash
npm install
npm run build           # builds the (unused) web shell into android-shell/

# Android (any OS, requires Android Studio + JDK 17)
npx cap add android     # first time only
npx cap sync android
npx cap open android    # opens in Android Studio → Run / Build APK / AAB

# iOS (Mac only, requires Xcode)
npx cap add ios         # first time only
npx cap sync ios
npx cap open ios        # opens in Xcode → Run / Archive for App Store
```

### Permissions to add

**iOS** — in `ios/App/App/Info.plist`:
```xml
<key>NSMicrophoneUsageDescription</key>
<string>Used to record vocals over your beats.</string>
```

**Android** — in `android/app/src/main/AndroidManifest.xml` (inside `<manifest>`):
```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.INTERNET" />
```

### Apple Sign-In

In Xcode → Signing & Capabilities → `+ Capability` → **Sign In with Apple**.
Requires a paid Apple Developer account.

---

## Desktop (Mac, Windows, Linux) — Electron

The Electron main process lives at `electron/main.cjs` and just opens a
`BrowserWindow` pointing at the published URL.

### One-time setup on your machine

```bash
npm install --save-dev electron @electron/packager
```

Then add these scripts to `package.json` (kept out of this repo so they
don't conflict with Lovable's managed scripts):

```json
"electron":        "electron electron/main.cjs",
"electron:mac":    "electron-packager . \"Lyrical Miricals\" --platform=darwin  --arch=universal --out=electron-release --overwrite",
"electron:win":    "electron-packager . \"Lyrical Miricals\" --platform=win32   --arch=x64       --out=electron-release --overwrite",
"electron:linux":  "electron-packager . \"Lyrical Miricals\" --platform=linux   --arch=x64       --out=electron-release --overwrite"
```

### Run / package

```bash
npm run electron          # launch the desktop app
npm run electron:mac      # → electron-release/Lyrical Miricals-darwin-universal/
npm run electron:win      # → .../Lyrical Miricals-win32-x64/
npm run electron:linux    # → .../Lyrical Miricals-linux-x64/
```

### Notes
- Signed/notarized macOS `.dmg` and Mac App Store builds require a Mac +
  Apple Developer account ($99/yr).
- Windows code signing requires a code-signing certificate.
- Override the URL with `LM_APP_URL=https://... npm run electron` to point
  at preview builds.