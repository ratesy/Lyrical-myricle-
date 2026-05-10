# Lyrical Miricals — Android Beta (phone-only, no computer needed)

Everything below you can do from your phone. The Android `.aab` is built in
the cloud by GitHub Actions, then auto-uploaded to **Play Store Internal
Testing**. Testers install it from a Play Store link like any other app and
get auto-updates.

The app itself is a thin native shell around your published Lovable site
(`https://lyrical-miracle-studios.lovable.app`). Every time you click
**Publish** in Lovable, all installed testers see the change instantly — no
new Play release needed. You only need a fresh `.aab` when you change native
stuff: app version, icons, splash, permissions, plugins.

---

## One-time setup (do these in order, on your phone)

### 1. Connect this project to GitHub

In Lovable: **Plus (+) menu** in chat → **GitHub** → **Connect project** →
authorize → **Create repository**. Done in ~2 min.

### 2. Sign up for Google Play Console ($25 one-time)

Go to <https://play.google.com/console/signup>. Pay $25, fill in the dev
account info. Approval is usually same-day.

### 3. Create the app listing in Play Console

Play Console → **Create app**:

- App name: `Lyrical Miricals`
- Default language: English
- App or game: App
- Free
- Accept the declarations

Then in the left sidebar do the **Set up your app** checklist:
app access, ads declaration, content rating, target audience, news app,
COVID-19 contact tracing, data safety, government app, financial features,
health, store listing (icon, short description, screenshots — you can grab
screenshots from the live site).

You don't need to upload anything yet — that comes in step 7.

### 4. Generate an upload keystore (in the cloud, no command line)

On GitHub: open your repo → **Actions** tab → pick
**"Android Keystore Init (run once)"** in the left sidebar →
**Run workflow** → leave defaults → **Run workflow**.

Wait ~30s. Open the run, expand the **"Encode + print secrets"** step.
You'll see four values to copy:

- `ANDROID_KEYSTORE_BASE64` (one giant line — copy the whole thing)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

**Also download the `upload-keystore` artifact** from the run page and
email it to yourself / save in a password manager. **If you lose this
keystore you can never update the app on Play Store again.**

### 5. Paste the keystore secrets into GitHub

Repo → **Settings** → **Secrets and variables** → **Actions** →
**New repository secret**. Add all four secrets from step 4 with the names
exactly as shown.

Then delete `.github/workflows/android-keystore-init.yml` from the repo
(GitHub web UI → file → trash icon → commit).

### 6. Create a Play service account (so uploads are automatic)

Play Console → **Setup** → **API access** → **Create new service account**
→ follow the link to Google Cloud → **Create service account** → name it
`play-publisher` → **Done**.

Back on the Google Cloud page: click the new account → **Keys** →
**Add key** → **Create new key** → **JSON** → download.

Back in Play Console → **API access** → **Grant access** to the new
account → permission: **Release manager** (or just "Release apps to testing
tracks"). Save.

Open the downloaded JSON file on your phone, copy the entire contents, and
paste into a new GitHub secret called **`PLAY_SERVICE_ACCOUNT_JSON`**.

### 7. First build + first manual upload

On GitHub: **Actions** → **Android Release (Play Internal Testing)** →
**Run workflow** → version: `0.1.0`, upload_to_play: **false** →
**Run workflow**.

Wait ~10 min. Download the `app-release-0.1.0` artifact from the run page.
It contains `app-release.aab`.

In Play Console → your app → **Testing → Internal testing** → **Create new
release** → upload the `.aab` → fill in release notes → **Save** → **Review
release** → **Start rollout to Internal testing**.

(Google requires this very first upload through the web UI so it can prompt
you for content rating, data safety, etc. After this, every release is
fully automatic.)

### 8. Add testers

Internal testing page → **Testers** tab → **Create email list** → paste
tester emails (yours included) → save. Copy the **opt-in URL** at the
bottom and send it to your testers. They tap it once, accept, then install
the app from Play Store like normal. Auto-updates work.

---

## Shipping new versions (~3 taps from your phone)

In the GitHub mobile app or web:

1. Repo → **Releases** → **Draft a new release**
2. **Choose a tag** → type `v0.1.1` (next semver) → **Create new tag**
3. Title: `v0.1.1` → **Publish release**

The `Android Release` workflow runs automatically. ~10 min later the new
`.aab` is live on the Internal track and testers get an update notification.

Alternative: **Actions** → **Android Release** → **Run workflow** → set
version + upload_to_play: **true**.

---

## Brand assets

`/resources/`:

- `icon.png` — 1024×1024 launcher icon
- `splash.png` — 2732×2732 splash
- `notification-icon.png` — 512×512 white-on-transparent status-bar icon

The release workflow regenerates all density variants on every build.
Replace any of these PNGs and ship a new release — that's it.

## App identity (change BEFORE first Play upload)

- **App ID:** `app.lovable.lyricalmiricals` (set in `capacitor.config.ts`)
- **Display name:** `Lyrical Miricals`

The App ID is permanent on Play Store. Change it now if you want a
different one — afterwards it can never change for the same app listing.

## Push notification payload (FCM)

```json
{
  "notification": {
    "title": "New beat dropped",
    "body": "Tap to write to it",
    "android_channel_id": "default",
    "icon": "ic_stat_notification",
    "color": "#7c3aed"
  }
}
```

## Switching the beta to the dev preview URL

Edit `capacitor.config.ts` → change `server.url` to
`https://project--ad31d75f-691e-491a-bd84-e7216ee8c7f4-dev.lovable.app` →
ship a new release.