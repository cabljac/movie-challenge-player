# Movie Challenge Player for Android and Fire tablets (UNOFFICIAL)

> **Unofficial.** This is a volunteer-made player for running 3 Minute Movie Challenge stalls. It is not made, endorsed or supported by We The Free. The app shows this on every public screen.

An offline video player with age-group routing for 3 Minute Movie Challenge outreach.

## What it does

- The home screen shows big age-group buttons (editable), and each one plays the video you've assigned to it.
- Videos are picked on the tablet and copied into the app, so they play with no Wi-Fi.
- You can add extra video slots for special event films.
- Optional warning screen before graphic videos, a thank-you screen afterwards, then it goes back home automatically.
- Any video can be set to **need the volunteer PIN before it plays** (on by default for Uncensored), so nobody can start it just by tapping "16+".
- Settings are protected by a PIN: **hold the title for 2 seconds**. The default PIN is **1234**, so change it.
- The screen stays awake, and the back button never exits mid-video.

## Branding

- **Logo:** open settings → Look → **Choose logo** and pick an image file on the tablet (PNG with a transparent background looks best). The app doesn't include WTF's logo; organisers can export it from the Canva design assets in the WTF organiser wiki.
- **Colours:** pick a preset or type hex codes (e.g. `#14213d`) to match the official design assets. Text switches between black and white automatically so it stays readable.
- **The "Unofficial app · not made or endorsed by We The Free" label always shows** on the start, warning and thank-you screens and can't be turned off. It's hidden only while a film plays.

## Build the APK (local, no Expo account)

You need macOS or Linux with Node.js 24, pnpm 10, JDK 21 and the Android SDK (`ANDROID_HOME`, default `~/Library/Android/sdk`). Run `pnpm check` (lint, typecheck, format and unit tests) before you build.

```bash
pnpm install
pnpm setup:signing   # once per computer
pnpm build:apk
```

`pnpm build:apk` runs `expo prebuild --clean` and `./gradlew assembleRelease`. It writes `dist/movie-challenge-player-<version>.apk`. The JavaScript is bundled into the APK, so it runs without a computer or Metro. The script fails if the APK has no JS bundle or is signed with the debug key.

### Release signing

`pnpm setup:signing` creates a keystore and a credentials file outside the repo:

| File                                                  | Contents                                                                   |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| `~/.config/movie-challenge-player/release.jks`        | Release key (PKCS12, RSA 4096)                                             |
| `~/.config/movie-challenge-player/signing.properties` | `storeFile`, `storePassword`, `keyAlias`, `keyPassword` (random, mode 600) |

The script does nothing if the files already exist. Set `MOVIE_PLAYER_SIGNING=/path/to/signing.properties` to use another file. Gradle reads the file at build time (`plugins/withReleaseSigning.js`), so the generated `android/` folder holds no secrets. Without the file, the release build fails.

**Back up both files.** Android only installs an update over an existing copy if the same key signed it. If you lose the key, uninstall the app first (this deletes the imported videos and settings).

### Release hardening

`app.json` and `plugins/withReleaseVariant.js` set these for the release build:

- `allowBackup` is off, so `adb backup` cannot copy the PIN or the settings.
- `INTERNET`, `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` and `VIBRATE` are removed. Debug builds keep `INTERNET` to reach Metro. The video player library still adds `WAKE_LOCK` and `ACCESS_NETWORK_STATE`.
- Native code is ARM only (`armeabi-v7a`, `arm64-v8a`).

## Install on an Android tablet with USB

Turn on **Developer options → USB debugging** on the tablet, connect it, then:

```bash
adb install -r dist/movie-challenge-player-1.0.0.apk
```

## Install on the Fire tablet (sideload)

1. Copy the APK to the tablet: USB file transfer into `Download`, or upload it to Google Drive and download it in **Silk**.
2. Go to **Settings → Security & Privacy → Apps from Unknown Sources** and allow **Files** (or **Silk Browser** if you downloaded it there).
3. Open the APK in Files (or from Silk's downloads) and tap **Install**.

To use `adb` instead: **Settings → Device Options → About Fire Tablet**, tap **Serial Number** 7 times, then turn on **Developer Options → Enable ADB** and use the `adb install` command above.

## Tests on a tablet emulator

```bash
pnpm emulator:tablet   # creates and boots a Pixel Tablet (API 34) emulator as emulator-5580
pnpm e2e               # installs dist/*.apk and runs the Maestro flows in .maestro/
pnpm verify            # pnpm check + build:apk + emulator:tablet + e2e
```

You need an Apple Silicon Mac (the APK is ARM only, so it can't install on an x86_64 emulator), [Maestro](https://maestro.dev) and `ffmpeg` (it makes a 3-second test clip in `dist/e2e/`). `HEADLESS=1 pnpm emulator:tablet` runs the emulator without a window.

The emulator hides the soft keyboard so it can't cover elements by chance. Flows tagged `soft-keyboard` run in a second pass with the keyboard shown, to check that the PIN prompt stays usable.

## Getting videos onto the tablet

The Fire has no Google Drive app by default. The simplest route:

- Open drive.google.com in **Silk**, open each video, choose **⋮ → Download**, and it saves to Downloads.
- Or plug the tablet into a computer with USB and copy the MP4s into `Download`.

Then open the app → hold the title → enter PIN → **Choose file** for each video.
Once imported, you can delete the copy in Downloads to free space.

**Tip:** MP4 (H.264 video + AAC audio) at 720p or 1080p is the safest format for Fire tablets.

## Limits to know about

- **Age is self-reported.** The buttons go by what people tap. Turn on "Volunteer PIN required" for any film that needs an adult's OK.
- **The Home and Recents buttons can't be blocked** by an ordinary app. Back is blocked, and if someone does leave with Home the app resets to the start screen. Turn on **App Pinning** for events. It locks the tablet to one app and hides the taskbar. On Fire OS: Settings → Security & Privacy. On Android: Settings → Security → App pinning.
- **Use an approval PIN in public.** People can watch you type. In settings you can set a second PIN that only approves videos and can't open settings.
- **PIN guessing:** 5 wrong tries locks the PIN prompt for 60 seconds. Wrong tries are remembered across app restarts for 15 minutes, so closing the app doesn't reset the count.
- **Walk-aways:** a video left paused for 2 minutes, or one that never starts playing, goes back to the start screen.
- **Forgot the PIN?** Clear the app's data: on Fire OS, Settings → Apps & Notifications → Movie Challenge Player → Storage → Clear data; on Android, Settings → Apps → Movie Challenge Player → Storage → Clear storage. This resets the app to the defaults (PIN 1234) and removes the imported videos.

## Notes

- Android 7 or newer is required. It is tested on an Android 14 tablet emulator. On Fire tablets, use Fire OS 7 or newer (any Fire HD 10 from 2019 onwards).
- To try a change during development: `pnpm android` builds a debug version and runs it on a connected device or emulator.
