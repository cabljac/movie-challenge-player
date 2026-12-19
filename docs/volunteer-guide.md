# Volunteer guide

This guide is for people who set up a tablet and run a stall. To install the app, see the [README](../README.md#install).

## Volunteer guide in the app

Each time the app starts, it shows a short guide: how to open settings, the PIN, films and App Pinning. Tap **Skip** to go to the start screen. The back button also skips it. If nobody touches it for 60 seconds, it goes to the start screen by itself.

Visitors can see the guide too, for example after the tablet restarts. The guide can't change anything. It names the PIN 1234 only while the PIN is still the default.

To stop the guide, open settings and turn off **Show the guide when the app opens**.

## Open settings

1. On the home screen, **hold the title for 2 seconds**. If you added a logo, you can hold the logo too.
2. Enter the settings PIN. The first time, this is **1234**.
3. Tap **Open**.

Settings has no back button. Tap **Save & close** when you are done. The app checks your changes first, and warns you about anything that could go wrong at the stall.

## Set up a tablet

### Videos

1. Get the films onto the tablet:
   - **Fire tablet:** open drive.google.com in **Silk**, open each video and choose **⋮ → Download**. Or copy the files into `Download` with a USB cable.
   - **Other Android:** use the Google Drive app (**⋮ → Download**), or a USB cable.
2. In settings, under **Videos**, tap **Choose file** for each film.
3. When a film is imported, you can delete the copy in `Download` to free space.

MP4 files (H.264 video, AAC audio) at 720p or 1080p work best.

Each video has two switches:

- **Graphic content:** show the "Before you watch" warning screen first.
- **Volunteer PIN required:** a volunteer must enter a PIN before the film plays. This is off by default for every film.

Tap **+ Add video** for an extra film, for example for a special event.

### Age groups

Each age group is a button on the home screen. Under **Age groups → video**, tap the film that each group plays.

| Default group | Plays      |
| ------------- | ---------- |
| Under 13      | Cartoon    |
| 13-14         | Censored   |
| 15+           | Uncensored |

You can rename groups, add groups and remove groups.

### Look

- **Logo:** tap **Choose logo** and pick an image on the tablet. A PNG with a transparent background looks best.
- **Colours:** pick a preset, or type hex codes such as `#14213d`. Text changes between black and white so that it is easy to read.

The "Unofficial app · not made or endorsed by We The Free" label always shows on the start, warning and thank-you screens. You can't turn it off.

### PINs

- **Settings PIN:** opens settings, and also approves films. Change it from 1234 before your first event.
- **Approval PIN (optional):** only approves films. It can't open settings. People can watch you type, so use the approval PIN in public and keep the settings PIN private.

## Run a stall

1. Turn on **App Pinning** so that people can't leave the app. It also hides the taskbar.
   - **Fire OS:** Settings → Security & Privacy → App Pinning.
   - **Android:** Settings → Security → App pinning.
2. Open the app and pin it.
3. Tap the visitor's age group. The film plays, then the thank-you screen shows, then the app goes back to the start.

During a film:

- Tap the screen to pause or continue. If **Show seek / pause controls** is on, use those controls instead.
- **Hold "Hold to stop"** in the top corner to stop the film early.

### Parental consent for 13 and 14 year olds

If a parent agrees that their 13 or 14 year old can watch the uncensored film, tell the parent the topic of the film first. Then tap **15+**. If **Volunteer PIN required** is on for that film, approve it with your PIN.

## Good to know

- **Age is self-reported.** The app plays the film for the group that you tap. Turn on "Volunteer PIN required" for any film that needs an adult's OK.
- **The Home and Recents buttons can't be blocked** by an app. Use App Pinning. If someone leaves the app, it goes back to the start screen.
- **Wrong PINs:** 5 wrong tries lock the PIN prompt for 60 seconds. The app remembers wrong tries for 15 minutes, even if it is closed.
- **Walk-aways:** a film left paused for 2 minutes, or one that never starts, goes back to the start screen.
- **Changing the default groups** only affects new installs. A tablet that already has the app keeps its own groups.

## Troubleshooting

**"Video not set"**
That age group has no film, or the film was deleted. Open settings and choose a file for it.

**"Could not play this video"**
The file may be damaged or in a format the tablet can't play. Convert it to MP4 (H.264 and AAC) and import it again.

**Forgot the PIN**
Clear the app's data. This resets the PIN to 1234 and **removes the imported films**.

- **Fire OS:** Settings → Apps & Notifications → Movie Challenge Player → Storage → Clear data.
- **Android:** Settings → Apps → Movie Challenge Player → Storage → Clear storage.

**Update won't install**
Install only APKs from this project's Releases page. Android installs an update only when the same key signed both versions.
