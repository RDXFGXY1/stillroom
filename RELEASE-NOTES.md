# Stillroom 2.1.0

A calmer focus space, with GitHub update notices and a redesigned study workspace.

## What's included

- Focus timer, breaks and stopwatch, with clearer typography and scene-aware colors.
- A viewport-fitting workspace, smoother immersive transitions, and saved scene previews on refresh.
- Tasks and subtasks, modules, Markdown notes, file storage, a weekly planner, and focus statistics.
- Fifteen bundled video backgrounds, local media, radio, and YouTube sound controls.
- GitHub update checks on startup and every six hours, desktop notifications for newer versions, and an Updates panel with release notes and manual checking.
- Local backups and migration of existing Stillroom data.

## Download and install

Download **stillroom.zip** below (about 530 MB, including the video backgrounds). Extract it to a permanent folder. Open `chrome://extensions` or `brave://extensions`, enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`. Open Stillroom with its toolbar icon.

**Already installed?** Replace the files in your existing extension folder, click **Reload** on the extensions page, and reopen Stillroom. Keep the same folder and installation to preserve your saved workspace. Do not uninstall it.

Choose **stillroom.zip**, rather than GitHub's automatic source archives, for the complete extension with videos. Updates are announced in the app and installed manually for unpacked installations.

## Validation

28 automated tests pass, and all 30 JavaScript modules pass syntax/import/asset checks. The live GitHub feed and Updates panel were verified in a browser preview. Operating-system notification delivery and background alarms still need verification in an installed extension.

## Windows launcher

For Windows 10/11 x64, download **Stillroom-Windows-x64.zip** (about 528 MB). Extract the entire ZIP and run **Stillroom.exe** next to its **site** folder. It starts a local server and opens Stillroom in your default browser. Python, Node.js, Go, and an installed browser extension are not needed to use it.

Already have Stillroom's extension files? Use the smaller **Stillroom-Launcher-x64.zip** instead. Copy its `Stillroom.exe`, `favicon.ico`, and `GO-LICENSE.txt` next to your existing `manifest.json`, then run the EXE.

The launcher now has a charcoal interface, Manrope typography, warm rounded buttons, and a system tray icon. Closing the window or clicking **Hide to tray** keeps the server running. Right-click the tray icon for **Open Stillroom**, **Show launcher**, or **Stop app**. Only **Stop app** exits completely. The address stays at `http://127.0.0.1:4174/`.

Optional **Start with Windows** is available in the launcher and tray menu. When enabled, Stillroom launches at sign-in hidden in the tray, without opening the launcher window or browser. It applies only to your Windows user and can be turned off at any time.

Reopening the EXE restores a running hidden launcher on its existing UI thread, including during startup. Repeated automatic launches stay hidden and reuse the existing server.

The browser app has separate storage from the extension. Use Backup to export/import your workspace when switching. Keep a browser tab open for timers; extension-only alarms and desktop notifications are not supplied by the launcher.

See the [Windows app guide](https://github.com/RDXFGXY1/stillroom/blob/main/WINDOWS-APP.md). Launcher backend tests and `go vet` pass; the packaged page and video streaming were checked, and the native Open Stillroom button opened the default browser successfully.
