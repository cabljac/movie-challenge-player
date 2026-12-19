# Changelog

Versions match `expo.version` in `app.json`. Each release on GitHub has the signed APK and its SHA-256 checksum.

## [Unreleased]

- No film needs a volunteer PIN by default. Turn on **Volunteer PIN required** in settings for each film that needs it. Tablets that already have saved settings keep them.
- A short volunteer guide shows each time the app starts. Skip it with **Skip** or the back button. It goes to the start screen after 60 seconds untouched. Turn it off in settings with **Show the guide when the app opens**.

## [1.0.0]

First public release.

- Age-group home screen with three default groups: Under 13, 13-14 and 15+.
- Offline playback of videos imported on the tablet.
- Volunteer PIN for settings, plus an optional approval-only PIN. Any video can require a PIN before it plays (on by default for Uncensored).
- Warning screen before graphic videos, and a thank-you screen after.
- PIN lockout after 5 wrong tries, remembered across restarts for 15 minutes.
- Returns to the start screen if a video is left paused for 2 minutes or never starts.
- Logo and colour branding. The "Unofficial" label always shows on public screens.
- Release build without internet access or backups.
