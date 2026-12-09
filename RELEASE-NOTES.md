# Stillroom 2.2.0 — Windows updates, built in

The Windows app can now install updates from GitHub without downloading and replacing files yourself.

- Automatic update checks at launch and every six hours, with **Check for updates** in the launcher and tray.
- Release notes followed by **Update and restart**: the app downloads, verifies, installs, and reopens itself.
- Small update packages preserve existing backgrounds. Browser data, startup settings, local address, and visible/hidden mode stay in place.
- Checksums, safe archive validation, backup/rollback, and a new-version startup check protect the installation.
- Existing browser tabs stay open and offer Reload now when new workspace code is ready.

## Choose a download

- **Stillroom-Windows-x64.zip:** complete Windows app with all 15 backgrounds. Extract it and open Stillroom.exe beside its site folder.
- **Stillroom-Launcher-x64.zip:** small bootstrap for an existing Stillroom folder. Extract its files beside manifest.json, then run Stillroom.exe. If your website files are older, use Check for updates to complete the update automatically.
- **Stillroom-Update-x64.zip:** the package consumed by the automatic updater. Let the launcher install it.
- **stillroom.zip:** the unpacked Chrome/Brave extension. Follow INSTALL.md.

Windows versions older than 2.2.0 need this build installed once to receive the updater. After that, use **Check for updates → Update and restart**. Stop the old app before replacing its files for this one-time installation.

The Windows launcher includes its styled interface, tray controls, and optional Start with Windows setting. Automatic sign-in starts it hidden without opening your browser. Closing its window keeps it running; Stop app exits completely.

Your browser-app data and extension data are separate. Use Backup to transfer your workspace between them. Keep a browser tab open for timers.

[Windows app guide](https://github.com/RDXFGXY1/stillroom/blob/main/WINDOWS-APP.md) · [Extension installation](https://github.com/RDXFGXY1/stillroom/blob/main/INSTALL.md)
