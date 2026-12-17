# Stillroom 2.8.1 — A new local address

- The Windows launcher opens http://stillroom.localhost:4175/ in your default browser. No hosts file edits or domain registration are needed.
- On first launch, Stillroom copies your previous workspace and checks the saved records and files. The original at http://127.0.0.1:4174/ stays intact.
- Windows music playback retries temporary connection failures and refreshes expired stream links.

## Before upgrading

Export a Backup, pause your timer, and close the old Stillroom tabs. If you use Setup, exit the previous launcher from the tray first. Open Stillroom in the same browser profile you used before and leave the tab open until the timer appears. The tab briefly visits the old address. Use the new address from then on. The two copies do not sync.

An existing workspace at the new address is left alone. Other browser profiles, the extension, the web edition and the experimental WebView profile have separate storage. To move between them, use Backup and Restore.

## Get started

- **Windows** — Download [Stillroom-Setup-x64.exe](https://github.com/RDXFGXY1/stillroom/releases/download/v2.8.1/Stillroom-Setup-x64.exe) or extract the entire portable Windows ZIP. Existing users can use Updates. Back up your workspace before upgrading.
- **Chrome or Brave** — Extract stillroom.zip and load its folder as an unpacked extension. Keep your existing folder for upgrades.
- **Browser** — [Open the web edition](https://rdxfgxy1.github.io/stillroom/app/?v=2.8.1).

## Optional connections

Pip's AI chat and AI plans work on Windows and the [local Python preview](https://github.com/RDXFGXY1/stillroom/blob/v2.8.1/PREVIEW.md). Choose Gemini with a Google AI Studio key or Groq Cloud with a Groq key. Chat and planning can share a key or use separate ones. Refresh clears the in-memory keys and chat. Requests go to the selected provider and can incur charges. Pip distinguishes invalid keys, model access, quota and connection problems. The static site and extension keep local planning and reminders.

Windows YouTube playback uses yt-dlp plus Deno or Node.js. Live streams also need FFmpeg. The portable ZIP and installer include the [yt-dlp helper and notices](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12). Existing installations using the small updater need their own helper on PATH or in tools next to Stillroom.exe.

The launcher ZIP requires existing site files. The update ZIP is for the built-in updater. SHA256SUMS.txt lists checksums for each download.
