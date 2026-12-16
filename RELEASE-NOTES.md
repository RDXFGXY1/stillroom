# Stillroom 2.7.2 — Pip brings the news

- Pip now appears on the Windows executable, tray, website and browser extension icons.
- A custom Pip card replaces the standard Windows update balloon. Click it to review the release before installing, or dismiss it without interrupting your work.
- On the website, Pip announces new releases with a link to the release notes. Open Online and choose Updates to check manually.

Windows checks at launch and every six hours while running. The new card will appear when a newer version is available after you install this release.

## Get started

- **Windows** — Download [Stillroom-Setup-x64.exe](https://github.com/RDXFGXY1/stillroom/releases/download/v2.7.2/Stillroom-Setup-x64.exe) or extract the entire portable Windows ZIP. Existing users can use Updates. Back up your workspace before upgrading.
- **Chrome or Brave** — Extract stillroom.zip and load its folder as an unpacked extension. Keep your existing folder for upgrades.
- **Browser** — [Open the web edition](https://rdxfgxy1.github.io/stillroom/app/?v=2.7.2).

## Optional connections

Pip's AI chat and AI plans work on Windows and the [local Python preview](https://github.com/RDXFGXY1/stillroom/blob/v2.7.2/PREVIEW.md). Choose Gemini with a Google AI Studio key or Groq Cloud with a Groq key. Chat and planning can share a key or use separate ones. Refresh clears the in-memory keys and chat. Requests go to the selected provider and can incur charges. Pip distinguishes invalid keys, model access, quota and connection problems. The static site and extension keep local planning and reminders.

Windows YouTube playback uses yt-dlp plus Deno or Node.js. Live streams also need FFmpeg. The portable ZIP and installer include the [yt-dlp helper and notices](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12). Existing installations using the small updater need their own helper on PATH or in tools next to Stillroom.exe.

The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists checksums for each download.
