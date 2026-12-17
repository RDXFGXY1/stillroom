# Stillroom 2.9.0 — Pip DJ and faster music playback

## What's new

- Pip DJ uses listening history and favorites on this device to suggest music and guide autoplay.
- Windows prepares up to three search results while you browse. A peach ring means loading, a mint check means ready, and a hollow circle means the track loads on demand. A new search cancels unused preparations.
- Windows streams a smaller opening chunk and can prepare the next song while the current one plays. New tracks can still take several seconds on slower connections.
- Select the timing badge in Sounds to see how long search, playback and track changes took.

## Get the update

- **Windows** — Use Updates in Stillroom or download [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.0/Stillroom-Setup-x64.exe). Back up your workspace first. If an older updater rolls back, exit Stillroom from the tray and run Setup. The portable ZIP also works when fully extracted.
- **Chrome or Brave** — Extract [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.0/stillroom.zip) into your existing extension folder and reload it. For a new installation, load the extracted folder as an unpacked extension.
- **Web** — [Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/?v=2.9.0).

## Windows playback

Setup and the portable ZIP include [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) and its optional worker. The worker reuses an existing Python installation when available. Otherwise Stillroom uses the yt-dlp executable. YouTube playback also needs Deno or Node.js. Live streams need FFmpeg.

The small in-app update preserves your existing tools. To add the new worker to an older installation, use Setup or the full portable package. The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists the five download checksums.
