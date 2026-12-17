# Stillroom 2.8.2 — Faster update checks

- The Windows launcher checks GitHub on startup and every 10 minutes, including while hidden in the tray. Choose **Update and restart** when you are ready.
- The extension replaces the previous six-hour alarm with a 10-minute alarm. Automatic checks still respect your preferences.
- The online workspace checks every 10 minutes while visible and catches up when you return. Pip announces a new release once.

- Fixed a Windows startup check that could roll back an update after 20 seconds and reopen the full update window. Background checks no longer open that window.

## Upgrading

If an update rolls back, exit Stillroom from the tray and run [Windows Setup](https://github.com/RDXFGXY1/stillroom/releases/download/v2.8.2/Stillroom-Setup-x64.exe) once. The previous updater performs the startup check during this upgrade. The new schedule starts after you upgrade. If you already use stillroom.localhost:4175, your workspace stays at the same address.

If you are moving from 127.0.0.1:4174, use your original browser profile and keep the tab open during the automatic copy. Export a Backup first. The original workspace stays intact.

## Get started

- **Windows** â€” Download [Stillroom-Setup-x64.exe](https://github.com/RDXFGXY1/stillroom/releases/download/v2.8.2/Stillroom-Setup-x64.exe) or extract the entire portable Windows ZIP. Existing users can use Updates. Back up your workspace before upgrading.
- **Chrome or Brave** â€” Extract stillroom.zip and load its folder as an unpacked extension. Keep your existing folder for upgrades.
- **Browser** â€” [Open the web edition](https://rdxfgxy1.github.io/stillroom/app/?v=2.8.2).

## Optional connections

Pip's AI chat and AI plans work on Windows and the [local Python preview](https://github.com/RDXFGXY1/stillroom/blob/v2.8.2/PREVIEW.md). Choose Gemini with a Google AI Studio key or Groq Cloud with a Groq key. Chat and planning can share a key or use separate ones. Refresh clears the in-memory keys and chat. Requests go to the selected provider and can incur charges. Pip distinguishes invalid keys, model access, quota and connection problems. The static site and extension keep local planning and reminders.

Windows YouTube playback uses yt-dlp plus Deno or Node.js. Live streams also need FFmpeg. The portable ZIP and installer include the [yt-dlp helper and notices](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12). Existing installations using the small updater need their own helper on PATH or in tools next to Stillroom.exe.

The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists checksums for each download.
