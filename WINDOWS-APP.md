# Stillroom for Windows

A small Windows launcher that starts Stillroom on your computer and opens it in your default browser. The study workspace does not require a browser extension, Python, Node.js, or Go. YouTube music uses the optional tools described below.

## Start

### Guided setup

1. Download **Stillroom-Setup-x64.exe** from the [Stillroom website](https://rdxfgxy1.github.io/stillroom/).
2. Run it, choose a permanent folder, and click **Install**. Setup downloads the full package (about 530 MB) from the matching GitHub release and verifies its SHA-256 before extracting anything. No ZIP beside the EXE is needed.
3. Open **Stillroom** from your Start menu. A desktop shortcut is optional.

The default installation is under `%LOCALAPPDATA%\Programs\Stillroom`. It does not need administrator access and remains writable for automatic updates. To uninstall, use **Windows Settings â†’ Apps â†’ Stillroom â†’ Uninstall**. Browser data and recovery copies under `%LOCALAPPDATA%\Stillroom` are kept.

If a portable copy is already running, choose **Stop app** from its tray menu before opening the installed copy. Keep using the same browser and local address to retain your browser workspace. Re-enable **Start with Windows** from the new launcher if you want its installed location to start automatically.

### Portable app

1. Download **Stillroom-Windows-x64.zip** from the [Stillroom website](https://rdxfgxy1.github.io/stillroom/).
2. Extract the entire ZIP to a permanent folder, such as `Documents/Stillroom`.
3. Double-click **Stillroom.exe**. Keep the **site** folder beside it.
4. Stillroom opens automatically in your default browser. Use **Open Stillroom** in the small launcher window to open it again.

Close the launcher window or choose **Hide to tray** to keep Stillroom running in the background. Opening `Stillroom.exe` again reuses the running app and brings the launcher back.

## YouTube music (Windows preview)

Open **Sounds** in the new Windows launcher to use the replacement music player:

- Search YouTube or paste a video link. Results show artwork, artist, duration, and live status.
- Press **Play** to listen, **+** to queue a track, or the **heart** to keep a favorite.
- Move tracks up/down, remove entries, and let the next queued song start automatically.
- Seek within regular tracks, adjust volume, or use the Windows media controls.
- Switch to Timer, Tasks, or another page: the mini player stays with you and playback continues.

The queue, favorites, and playback position are saved locally and included in workspace backups. Reloading restores the selection paused; press Play to resume. Radio and your own audio are available under **Radio & your own audio**. The website and extension continue using their existing player.

### Music tools

The portable music preview includes a checksum-verified **yt-dlp 2026.12.12** in its `tools` folder. Keep it next to `Stillroom.exe`. Regular YouTube tracks also need **Deno** (recommended) or **Node.js**. YouTube live/HLS streams additionally need **FFmpeg**. These are separate optional tools; the study workspace works without them. Search and playback require an internet connection, and some videos may be unavailable.

Stillroom checks its adjacent `tools` folder first, then your Windows PATH. If something is missing, Sounds shows a setup message and **Check again**. Install tools from their official projects, then restart the launcher:

- [yt-dlp Windows downloads and checksums](https://github.com/yt-dlp/yt-dlp/releases): use the current `yt-dlp.exe`; old versions can search successfully while playback fails.
- [Deno installation](https://docs.deno.com/runtime/getting_started/installation/), or an existing supported [Node.js](https://nodejs.org/) installation.
- [FFmpeg Windows downloads](https://ffmpeg.org/download.html#build-windows), for live streams.

You may also place `deno.exe` and `ffmpeg.exe` in `tools` beside `yt-dlp.exe`. No tool is installed or upgraded automatically. Update yt-dlp by replacing only that file from its official release and checking the published checksum, then restart Stillroom.

Search text and the selected video ID go to YouTube through the local helper. Favorites and queue stay on your computer. Stillroom does not use browser cookies, a YouTube login, or a shared music server. Audio is streamed while playing; songs are not saved as downloads.

### Try the portable preview without losing data

Stop the previous app from its tray menu, then open the preview's **Stillroom.exe** with its `site` and `tools` folders beside it. Use the same browser profile and **http://stillroom.localhost:4175/** to keep your workspace. Export a Backup before switching builds. Opening a separate test port or browser profile creates a separate browser workspace.

## System tray controls

Find the Stillroom icon beside the Windows clock. If Windows hides it, open the tray's **Show hidden icons** arrow. Right-click the icon for:

- **Open Stillroom:** open the workspace in your default browser.
- **Show launcher:** bring back the launcher window.
- **Discord presence settings:** configure optional timer sharing in the browser.
- **Stop app:** stop the local server, remove the tray icon, and exit completely.

Clicking the tray icon also brings back the launcher. The window's **X** hides it; use **Stop app** in the window or tray menu to quit. Your workspace stays saved in the browser when you stop the app.

This package is for Windows 10/11 on x64 computers. It includes all 15 video backgrounds and is approximately 530 MB.

## Start automatically with Windows

Enable **Start with Windows** in the launcher, or use the checked option in its tray menu. This is optional and starts off for a new installation.

At your next Windows sign-in, Stillroom starts quietly in the system tray. The launcher window and browser stay closed. Right-click the tray icon and choose **Open Stillroom** whenever you want to study.

Turn the same option off to stop future automatic launches. **Stop app** quits the current session; it does not change your startup preference.

The setting applies to your Windows user and needs no administrator rights. Keep the app in its permanent folder. If you move it, open it from the new location and enable the option there again. Turn startup off before deleting the app.

If Windows does not launch it, check **Settings â†’ Apps â†’ Startup**, confirm Stillroom is enabled, and check that its folder still exists. Windows may delay startup apps after sign-in.

## Already have Stillroom's extension files?

Download the smaller **Stillroom-Launcher-x64.zip** from the same release. Extract it, then copy `Stillroom.exe`, `favicon.ico`, and `GO-LICENSE.txt` into your existing Stillroom folder, next to `manifest.json`. Double-click `Stillroom.exe` there. This uses your existing website files and video backgrounds, so you do not need to download the full Windows ZIP again.

It still opens the browser app with separate storage from the extension. Use Backup to transfer your workspace as described below.

## Your saved workspace

The launcher opens your default browser at **http://stillroom.localhost:4175/**. Use the same browser profile and address to return to your saved workspace. The server listens only on your own computer. No hosts file edits or certificates are needed. On first launch, keep the tab open while it visits http://127.0.0.1:4174/ to copy your previous workspace in the same browser profile. The original remains available there. Changes after the copy stay separate, so use the new address going forward.

Your tasks, notes, files, and progress remain in that browser's local database. Closing the launcher does not delete them. Avoid clearing site data; export regular backups using **Backup** in Stillroom.

From 2.4.0, the Windows app also saves a recovery copy under **`%LOCALAPPDATA%\Stillroom\workspace`**, outside the downloaded app folder. It includes tasks, notes, documents, settings, and focus history. Backups are taken after saved changes, with a periodic retry. Videos are excluded; automatic recovery copies have a 128 MB limit. Keep original video files and continue exporting manual backups for safekeeping.

Open **Backup â†’ Windows recovery** to save a copy now or restore it. If a new browser profile or address opens an empty workspace, Stillroom offers **Restore my data** and pauses automatic backup so that empty workspace cannot erase your saved copy. Restoring merges records, keeps unrelated browser records, and starts recovered timers paused. A stale browser is blocked from overwriting a newer saved copy. The preceding successful copy is kept as `previous.json` in the same folder.

**Data seems missing after an old download:** check the exact browser profile and address you previously used. The old preview used `http://127.0.0.1:4173/`; the Windows app uses `http://stillroom.localhost:4175/`. These are separate browser workspaces. Export Backup from the old address, then import it in the Windows app. A browser-extension workspace is also separate. The app cannot recover data that was deleted before a backup existed.

The browser app has separate storage from the extension. To move your workspace, export a backup in the extension and import it in the browser app. Video uploads are excluded from backups; choose those original files again in Scenes.

Keep a Stillroom browser tab open while a timer is running. The local server serves the app; extension-only timer alarms are not provided by this launcher. The launcher checks for Windows updates even when its window is hidden in the tray.

## Discord Rich Presence

Choose **Discord** in the browser header, or right-click Stillroom's tray icon and choose **Discord presence settings**. Turn on **Share my timer on Discord**, then save. Sharing is off by default.

Everyone uses the same Stillroom Discord application. Users only choose whether to share their timer; there is no ID field or developer setup. No bot, token, client secret, or Discord login is needed in Stillroom.

Stillroom's shared application is already configured. Turn sharing on and save to connect. The presence includes a **Get Stillroom** button that opens the Stillroom website, with downloads, installation steps, and a link to the repo. Discord shows activity buttons to other users; they are hidden on your own profile preview.

Keep the **Discord desktop app** open and enable activity sharing in Discord's **Activity Privacy** settings if it is off. The Discord panel shows connection status and a preview. The name shown on Discord comes from the registered application.

- **Focus, short break, long break:** mode, status, and a live countdown while running.
- **Stopwatch:** elapsed time, including earlier segments after resuming.
- **Pause:** a Paused status without a moving timestamp.
- **Turn sharing off or stop the app:** clears the presence. Normal tab closure clears it; crashed or frozen tabs expire after three minutes. Multiple tabs are supported, with the latest heartbeat determining the displayed timer.

Your tasks, notes, files, and their names are never sent to Discord. Settings are stored per Windows user in `%LOCALAPPDATA%\Stillroom\discord.json` and survive updates. The connection retries automatically if Discord closes or restarts. The browser extension alone does not provide this feature.

For maintainers: the shared public Application ID is **1580231939720486964**, configured as `discordApplicationID` in `launcher/discord.go`. Every installation uses this single identity, and local settings cannot override it. Manage the app at the [Discord Developer Portal](https://discord.com/developers/applications). The implementation follows [Discord's IPC protocol](https://docs.discord.com/developers/topics/rpc) and uses only the local desktop connection.

## Update

The Windows app checks for updates on launch and every 10 minutes. Open **Check for updates** in the EXE or tray to see the installed/latest version and release notes.

In version **2.4.0** and later, click **Install and restart** in the Updates window. It downloads the verified package, shows progress, replaces the website files **and `Stillroom.exe`**, and restarts itself in the same folder and at the same local address. Existing browser tabs refresh automatically when you finish editing; open dialogs and text entry postpone that refresh. If you are upgrading from 2.3.0, use its existing **Check for updates** confirmation, then reload the browser once to load these improvements.

1. Choose **Check for updates** in the launcher or tray menu.
2. Review the release notes and approve **Update and restart**.
3. Stillroom downloads and verifies the small update package, installs it, and restarts at the same local address. It returns to the tray if it was hidden, or brings back the launcher if it was visible. It does not open extra browser tabs.

Your browser workspace, original backgrounds, custom website folder/port, and Windows startup preference are preserved. Keep the same browser profile. Browser tabs stay open; a **Reload now** notice appears when a newer workspace is ready.

The app verifies the GitHub package's SHA-256 checksum, Windows architecture, release version, and every staged file. A temporary installer waits for the app to exit before replacing files. Installation errors trigger restoration of the previous files; the new version is checked after restart.

**Installing the updater for the first time:** versions older than 2.2.0 need one final manual installation of this build. Use the complete Windows ZIP, or copy the small launcher package into your existing folder as described above. If those website files are older, the new launcher offers to finish that update automatically. Future updates use the built-in updater.

If you are upgrading an older browser workspace for the first time, reload its tab once after installation. Later workspace updates show the Reload now notice.

## Troubleshooting

- **Website files missing:** Extract the complete ZIP. `Stillroom.exe` and `site/` must stay together.
- **Browser did not open:** Click **Open Stillroom**, or type `http://stillroom.localhost:4175/` in your browser while the launcher is running.
- **Port already in use:** Close another Stillroom launcher if it is unresponsive, or stop the other local app using port 4175 or the previous port 4174. The launcher does not switch to a random address, so your browser storage stays consistent.
- **Video backgrounds missing in a source checkout:** Copy `wallpapers/` from the full release ZIP into the project before building.

## Build from source

Building requires Go 1.25 or later. From the project folder in PowerShell:

```powershell
.\scripts\build-launcher.ps1
```

The build produces `dist/Stillroom-Windows-x64/Stillroom.exe`, the complete `dist/Stillroom-Windows-x64.zip`, and the smaller `dist/Stillroom-Launcher-x64.zip` for existing installations. Use `-WithoutVideos` for a smaller development package. The launcher uses Go's standard library with native Windows controls; no extra Go modules are downloaded.

If a development copy is running from that folder, use `-OutputDirectory dist/release-2.5.0-windows` to build in separate staging without replacing its open fonts or files. The ZIP names stay the same, and setup picks up the latest completed build's icon.

To build the small guided installer, install Inno Setup 6.6 or later from its official website, then run `powershell -File scripts/build-setup.ps1` after building the full Windows package. This embeds the exact versioned GitHub download URL and portable ZIP checksum in `dist/Stillroom-Setup-x64.exe`. The installer downloads its payload at install time; the portable ZIP is the offline option. Keep published release assets immutable because setup is tied to their exact checksum.

It also creates `dist/Stillroom-Update-x64.zip` for automatic installation and `dist/windows-update.json` with its version, URL, byte size, and checksum. Publish the ZIP as a release asset before adding that metadata under `windows` in the repository's `update.json`. The automatic package contains current launcher/website files and omits videos. See [UPDATES.md](UPDATES.md).

Startup uses the current user's `Software\Microsoft\Windows\CurrentVersion\Run` key, with a single value named `Stillroom`. Its quoted command includes `--start-hidden --no-browser`. Explicit website paths and custom ports are preserved. The app does not alter other startup entries or override Windows' own Startup settings. See [Microsoft's Run key documentation](https://learn.microsoft.com/en-us/windows/win32/setupapi/run-and-runonce-registry-keys).

Run backend checks separately from the website tests:

```powershell
cd launcher
go test ./...
go vet ./...
```

## Connected study plans

Modules now contain chapters, tasks, and steps linked to the Tasks tab. Add work directly or import a chapter tree from YAML. See the [study-plan guide](https://github.com/RDXFGXY1/stillroom/blob/main/STUDY-PLANS.md).

## Build the music preview

From the source root, run `scripts/build-launcher.ps1 -OutputDirectory dist/Stillroom-Music-Preview -MusicToolsDirectory dist/music-preview/tools`. This explicitly includes the supplied music tools and notices in the portable package. Without `-MusicToolsDirectory`, builds continue using installed tools.

Music tools are kept out of the small self-update payload so older launchers can install the update. Existing adjacent tools are preserved. This preview has not been published to the release feed; public setup and update links still point to the current stable release.
