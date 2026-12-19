# Movie Challenge Player (Unofficial)

An offline video player for Android and Fire tablets, made for running 3 Minute Movie Challenge stalls. A volunteer taps each visitor's age group, and the tablet plays the film you chose for that group.

> **Unofficial.** Volunteers made this app. We The Free did not make, endorse or support it. The app says so on every public screen.

## Download

Get the latest APK from the [**Releases page**](../../releases/latest). Each release has:

- `movie-challenge-player-<version>.apk`: the app.
- `movie-challenge-player-<version>.apk.sha256`: a checksum, to check that the download is complete.

The app needs Android 7 or newer. On Fire tablets, use Fire OS 7 or newer (any Fire HD 10 from 2019 onwards).

## Install

**Fire tablet**

1. Download the APK in **Silk**, or copy it to the tablet's `Download` folder with a USB cable.
2. Open **Settings → Security & Privacy → Apps from Unknown Sources**. Allow **Silk Browser** or **Files**, whichever you will open the APK with.
3. Open the APK and tap **Install**.

**Other Android tablets**

1. Download the APK in the browser, or copy it to the tablet.
2. Open it. When Android asks, allow your browser or file manager to install unknown apps.
3. Tap **Install**.

To update, install the newer APK over the old one. Your videos and settings stay.

## Quick start

1. Open the app. A short guide shows how to use it. Tap **Skip** or go through it.
2. **Hold the title for 2 seconds**, then enter the PIN **1234**.
3. Change the PIN (under **Security**).
4. Under **Videos**, tap **Choose file** for each film.
5. Tap **Save & close**.

The [volunteer guide](docs/volunteer-guide.md) explains every setting and how to run a stall.

## What it does

- Big age-group buttons on the home screen: **Under 13**, **13-14** and **15+** by default. You can rename them, add more and choose which film each one plays.
- Videos are copied into the app, so they play with no Wi-Fi.
- Any film can need a volunteer PIN before it plays. This is off by default.
- An optional warning screen before graphic films, and a thank-you screen after.
- The screen stays awake. The back button never leaves the app.
- If a film is left paused, or never starts, the app goes back to the start screen.
- Your own logo and colours.

## Documentation

- [Volunteer guide](docs/volunteer-guide.md): setting up a tablet and running a stall.
- [Development guide](docs/development.md): building, testing and releasing the app.
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE).
