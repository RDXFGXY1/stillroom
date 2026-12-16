# Stillroom 2.7.1 — Four rounds and continuous music

- Track four focus sessions and four short breaks with a compact progress strip. After the fourth short break, take an extra 30 minutes to recharge.
- Add chapters and tasks while your timer runs. Newly created tasks appear on the correct page.
- Import YAML in a full workspace with live validation, chapter previews, templates and a persistent import button.
- Windows Sounds now searches faster and prepares the next song during playback. Your queue plays first, then Autoplay looks for similar tracks. Switch it off in Queue.
- Chrome and Brave add YouTube search and optional related playlists in the embedded player. Availability depends on YouTube and browser playback settings.
- New segmented volume controls for the player and ambient sounds.

## Get started

- **Windows** — Download [Stillroom-Setup-x64.exe](https://github.com/RDXFGXY1/stillroom/releases/download/v2.7.1/Stillroom-Setup-x64.exe) or extract the entire portable Windows ZIP. Existing users can use Updates. Back up your workspace before upgrading.
- **Chrome or Brave** — Extract stillroom.zip and load its folder as an unpacked extension. Keep your existing folder for upgrades.
- **Browser** — [Open the web edition](https://rdxfgxy1.github.io/stillroom/app/?v=2.7.1).

## Optional connections

Pip's AI chat and AI plans work on Windows and the [local Python preview](https://github.com/RDXFGXY1/stillroom/blob/v2.7.1/PREVIEW.md). Choose Gemini with a Google AI Studio key or Groq Cloud with a Groq key. Chat and planning can share a key or use separate ones. Refresh clears the in-memory keys and chat. Requests go to the selected provider and can incur charges. Pip distinguishes invalid keys, model access, quota and connection problems. The static site and extension keep local planning and reminders.

Windows YouTube playback uses yt-dlp plus Deno or Node.js. Live streams also need FFmpeg. The portable ZIP and installer include the [yt-dlp helper and notices](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12). Existing installations using the small updater need their own helper on PATH or in tools next to Stillroom.exe.

The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists checksums for each download.
