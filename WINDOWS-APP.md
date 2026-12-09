# Stillroom for Windows

A small Windows launcher that starts Stillroom on your computer and opens it in your default browser. It does not require installing a browser extension, Python, Node.js, or Go to use.

## Start

1. Download **Stillroom-Windows-x64.zip** from the [Stillroom release](https://github.com/RDXFGXY1/stillroom/releases/tag/v2.1.0).
2. Extract the entire ZIP to a permanent folder, such as `Documents/Stillroom`.
3. Double-click **Stillroom.exe**. Keep the **site** folder beside it.
4. Stillroom opens automatically in your default browser. Use **Open Stillroom** in the small launcher window to open it again.

Minimize the launcher while studying. **Stop and exit**, or closing its window, stops the local server. Open `Stillroom.exe` again when you want to return. Opening it twice reuses the running app.

This package is for Windows 10/11 on x64 computers. It includes all 15 video backgrounds and is approximately 530 MB.

## Already have Stillroom's extension files?

Download the smaller **Stillroom-Launcher-x64.zip** from the same release. Extract it, then copy `Stillroom.exe`, `favicon.ico`, and `GO-LICENSE.txt` into your existing Stillroom folder, next to `manifest.json`. Double-click `Stillroom.exe` there. This uses your existing website files and video backgrounds, so you do not need to download the full Windows ZIP again.

It still opens the browser app with separate storage from the extension. Use Backup to transfer your workspace as described below.

## Your saved workspace

The app always uses **http://127.0.0.1:4174/**. Use the same browser profile and address to return to your saved workspace. The server listens only on your own computer.

Your tasks, notes, files, and progress remain in that browser's local database. Closing the launcher does not delete them. Avoid clearing site data; export regular backups using **Backup** in Stillroom.

The browser app has separate storage from the extension. To move your workspace, export a backup in the extension and import it in the browser app. Video uploads are excluded from backups; choose those original files again in Scenes.

Keep a Stillroom browser tab open while a timer is running. The local server serves the app; extension-only background alarms and desktop update notifications are not provided by this launcher. The Updates panel still checks the GitHub feed and shows release notes while the page is open.

## Update

Export a backup, close Stillroom tabs, and click **Stop and exit**. Extract the new Windows ZIP and replace the app files in the same folder, including `site/`. Run `Stillroom.exe` again and use the same browser profile and address.

## Troubleshooting

- **Website files missing:** Extract the complete ZIP. `Stillroom.exe` and `site/` must stay together.
- **Browser did not open:** Click **Open Stillroom**, or type `http://127.0.0.1:4174/` in your browser while the launcher is running.
- **Port already in use:** Close another Stillroom launcher if it is unresponsive, or stop the other local app using port 4174. The launcher does not switch to a random address, so your browser storage stays consistent.
- **Video backgrounds missing in a source checkout:** Copy `wallpapers/` from the full release ZIP into the project before building.

## Build from source

Building requires Go 1.25 or later. From the project folder in PowerShell:

```powershell
.\scripts\build-launcher.ps1
```

The build produces `dist/Stillroom-Windows-x64/Stillroom.exe`, the complete `dist/Stillroom-Windows-x64.zip`, and the smaller `dist/Stillroom-Launcher-x64.zip` for existing installations. Use `-WithoutVideos` for a smaller development package. The launcher uses Go's standard library with native Windows controls; no extra Go modules are downloaded.

Run backend checks separately from the website tests:

```powershell
cd launcher
go test ./...
go vet ./...
```
