# Stillroom 2.9.1 — Rooms connection fix

- Fixed the server access rule that caused “Failed to fetch” when opening the private beta on Windows and in the Python preview.
- The sign-up screens now distinguish the STB- invitation code from the STA- activation key. If you paste an activation key into the first field, Rooms explains where to use it.
- Already registered? Choose **Sign in**. You can keep your existing account and activation.

## Get the update

- **Windows** — Use Updates in Stillroom or download [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.1/Stillroom-Setup-x64.exe). Back up your workspace first. If an older updater rolls back, exit Stillroom from the tray and run Setup. The portable ZIP also works when fully extracted.
- **Chrome or Brave** — Extract [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.1/stillroom.zip) into your existing extension folder and reload it. For a new installation, load the extracted folder as an unpacked extension.
- **Web** — [Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/?v=2.9.1).

## Windows playback

Setup and the portable ZIP include [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) and its optional worker. The worker reuses an existing Python installation when available. Otherwise Stillroom uses the yt-dlp executable. YouTube playback also needs Deno or Node.js. Live streams need FFmpeg.

The small in-app update preserves your existing tools. To add the new worker to an older installation, use Setup or the full portable package. The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists the five download checksums.
