# Movie Challenge Player (Fire tablet) (UNOFFICIAL)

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

## Build the APK (on any computer with Node.js 18+)

```bash
# 1. Create a blank Expo project
npx create-expo-app@latest wtf-player --template blank
cd wtf-player

# 2. Install the libraries (expo install picks versions that match your SDK)
npx expo install expo-video expo-document-picker expo-file-system expo-keep-awake @react-native-async-storage/async-storage

# 3. Copy App.js and eas.json from this zip into the project folder (overwrite App.js)

# 4. In app.json, under "expo", set:
#      "name": "Movie Challenge Player (Unofficial)",
#      "orientation": "landscape",
#      "android": { "package": "org.wethefree.player" }   (any unique id is fine)

# 5. Build in the cloud (free Expo account needed)
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

When the build finishes (about 10–15 minutes), EAS prints a link and a QR code to the `.apk`.

## Install on the Fire tablet

1. Go to **Settings → Security & Privacy → Apps from Unknown Sources** and allow **Silk Browser** (or Files).
2. Open the EAS link in Silk on the tablet, download the APK and tap it to install.

## Getting videos onto the tablet

The Fire has no Google Drive app by default. The simplest route:

- Open drive.google.com in **Silk**, open each video, choose **⋮ → Download**, and it saves to Downloads.
- Or plug the tablet into a computer with USB and copy the MP4s into `Download`.

Then open the app → hold the title → enter PIN → **Choose file** for each video.
Once imported, you can delete the copy in Downloads to free space.

**Tip:** MP4 (H.264 video + AAC audio) at 720p or 1080p is the safest format for Fire tablets.

## Limits to know about

- **Age is self-reported.** The buttons go by what people tap. Turn on "Volunteer PIN required" for any film that needs an adult's OK.
- **The Home and Recents buttons can't be blocked** by an ordinary app. Back is blocked, and if someone does leave with Home the app resets to the start screen. Fire OS has its own **App Pinning** (Settings → Security & Privacy) which locks the tablet to one app; it's worth turning on for events.
- **Use an approval PIN in public.** People can watch you type. In settings you can set a second PIN that only approves videos and can't open settings.
- **PIN guessing:** 5 wrong tries locks the PIN prompt for 60 seconds.
- **Walk-aways:** a video left paused for 2 minutes goes back to the start screen.
- **Forgot the PIN?** Go to Fire Settings → Apps & Notifications → Movie Challenge Player → Storage → Clear data. This resets the app to the defaults (PIN 1234) and removes the imported videos.

## Notes

- This requires Fire OS 7 or newer (Android 9+). Any Fire HD 10 from 2019 onwards is fine.
- To test before building: `npx expo start`, then open it in the Expo Go app on an Android phone.
  (Expo Go isn't in the Amazon Appstore, so test on a phone or go straight to the APK.)
