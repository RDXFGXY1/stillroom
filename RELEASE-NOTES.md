# Stillroom 2.9.3 - Pip's interactive guide

- Pip walks between real controls as you select **Next** or **Previous**. The tour opens on your first idle Timer visit and remembers your step if you refresh. Finish or skip it to dismiss it in that browser. Select **Guide** to replay it anytime.
- Follow one example from a Math module through an Algebra chapter to a 25-minute study block in Planner. The example leaves no sample tasks or study blocks behind.
- Hover over, focus, or tap a **?** for a quick tip. Choose **Show me** to jump to that part of the tour. Press Escape to dismiss it.

Available on Windows, in the browser extension, and on the web. Direct room invitations open without interrupting you with the tour.

## Get the update

- **Windows** — Use Updates in Stillroom or download [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.3/Stillroom-Setup-x64.exe). Back up your workspace first. If an older updater rolls back, exit Stillroom from the tray and run Setup. The portable ZIP also works when fully extracted.
- **Chrome or Brave** — Extract [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.3/stillroom.zip) into your existing extension folder and reload it. For a new installation, load the extracted folder as an unpacked extension.
- **Web** — [Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/?v=2.9.3).

## Windows playback

Setup and the portable ZIP include [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) and its optional worker. The worker reuses an existing Python installation when available. Otherwise Stillroom uses the yt-dlp executable. YouTube playback also needs Deno or Node.js. Live streams need FFmpeg.

The small in-app update preserves your existing tools. To add the new worker to an older installation, use Setup or the full portable package. The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists the five download checksums.
