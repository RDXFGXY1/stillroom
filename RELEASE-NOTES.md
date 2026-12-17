# Stillroom 2.9.2 - Stay together across tabs

- Open Modules, Planner, Notes, or another Stillroom tab and stay online with your group. Room activity keeps the shared timer in sync while you edit.
- Click the room name and timer in the header to return. Use **Leave room** to go offline and **Join room** to come back without another invitation.
- The new room picker makes it easier to join by link and switch rooms. Click the avatars to see who is online and who hosts the room. Hosts can select 25/5 or 50/10 directly.

Together is still in private beta. Everyone in your group should update to get the navigation fix. Existing members can sign in with their current accounts.

## Get the update

- **Windows** — Use Updates in Stillroom or download [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.2/Stillroom-Setup-x64.exe). Back up your workspace first. If an older updater rolls back, exit Stillroom from the tray and run Setup. The portable ZIP also works when fully extracted.
- **Chrome or Brave** — Extract [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.2/stillroom.zip) into your existing extension folder and reload it. For a new installation, load the extracted folder as an unpacked extension.
- **Web** — [Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/?v=2.9.2).

## Windows playback

Setup and the portable ZIP include [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) and its optional worker. The worker reuses an existing Python installation when available. Otherwise Stillroom uses the yt-dlp executable. YouTube playback also needs Deno or Node.js. Live streams need FFmpeg.

The small in-app update preserves your existing tools. To add the new worker to an older installation, use Setup or the full portable package. The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists the five download checksums.
