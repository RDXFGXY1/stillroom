# Stillroom 2.9.4 — Updates at your pace

Install this Windows update once to get separate updates for the page and the launcher.

- **Your page updates quietly.** Stillroom checks every two minutes and refreshes after your work is saved, once the timer, music, editing and room sessions are clear. Turn this off in the launcher anytime.
- **You decide when to update the launcher.** It checks every ten minutes. Pip will tell you if new features need a newer launcher. Open **Check for updates** and choose **Install and restart** when ready.
- **What’s new** in the page’s Updates menu shows both versions and the latest page changes.
- **Start with Windows** is selected during a fresh setup. You can uncheck it. Existing startup settings are kept.
- **Discord timer sharing is on if you have no saved choice.** Open **Discord** on the Stillroom page to turn it off. The public **Get started** button links to Stillroom. No private room links, tasks or notes are shared.

## Get the update

- **Windows** — Use Updates in Stillroom or download [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.4/Stillroom-Setup-x64.exe). Back up your workspace first. If an older updater rolls back, exit Stillroom from the tray and run Setup. The portable ZIP also works when fully extracted.
- **Chrome or Brave** — Extract [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.4/stillroom.zip) into your existing extension folder and reload it. For a new installation, load the extracted folder as an unpacked extension.
- **Web** — [Open Stillroom online](https://stillroom.nullstudio.org/app/?v=2.9.4).

## Windows playback

Setup and the portable ZIP include [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) and its optional worker. The worker reuses an existing Python installation when available. Otherwise Stillroom uses the yt-dlp executable. YouTube playback also needs Deno or Node.js. Live streams need FFmpeg.

The small in-app update preserves your existing tools. To add the new worker to an older installation, use Setup or the full portable package. The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists the five download checksums.
