# Publishing Stillroom updates

The public repository is [RDXFGXY1/stillroom](https://github.com/RDXFGXY1/stillroom). Apps read [update.json](https://github.com/RDXFGXY1/stillroom/blob/main/update.json) from its raw GitHub URL. No user files or credentials are sent with these requests.

## Windows app

Version **2.2.0** introduces built-in Windows updates. The launcher checks at startup and every 10 minutes. **Check for updates** in the launcher/tray shows release notes and offers **Update and restart**. Downloads and installation run outside the UI thread.

The updater uses a separate package without backgrounds. It checks the repository URL, format, numeric version, byte size, SHA-256, safe archive paths, file hashes, matching website version, and x64 Windows executable. A temporary helper waits for the old process to exit, replaces only app files, and restarts at the same address. A failed replacement or failed new-version health check rolls back previous files.

The original browser data stays in IndexedDB, videos are left in place, and the existing Windows startup entry is retained. Custom ports, explicit website paths, and visible/hidden state are carried across the restart. Browser tabs stay open and can use the Reload now notice for new workspace code.

Install version 2.2.0 once to get the updater. A launcher-only bootstrap with older website files also offers to complete the installation automatically.

## Publish a release

1. Set the numeric version in `manifest.json`, `package.json`, and both root package version entries in `package-lock.json`.
2. Run `npm run check`, `npm test`, and the Go checks in `launcher/`.
3. Run `scripts/build-launcher.ps1`. It embeds the manifest version in the native executable and generates three ZIPs: the complete Windows app, the launcher-only bootstrap, and `Stillroom-Update-x64.zip`. `dist/windows-update.json` contains the automatic package's exact metadata.
4. Run `scripts/build-extension.ps1` for the unpacked-extension ZIP.
5. Publish a GitHub release tagged `vVERSION` with the generated ZIPs. Keep `Stillroom-Update-x64.zip` unchanged after stable publication; publish a new version to change its contents.
6. Only after the release/downloads work, update the repository's `update.json`. Copy the exact `windows` object from `dist/windows-update.json`, and write concise release notes.

Example for a future version (the checksum/size below are placeholders):

```json
{
  "schema_version": 1,
  "version": "2.2.1",
  "title": "A smoother focus space",
  "published_at": "2026-12-09",
  "release_url": "https://github.com/RDXFGXY1/stillroom/releases/tag/v2.2.1",
  "download_url": "https://github.com/RDXFGXY1/stillroom/releases/download/v2.2.1/stillroom.zip",
  "changes": ["Describe an improvement or fix here."],
  "windows": {
    "format": 1,
    "version": "2.2.1",
    "url": "https://github.com/RDXFGXY1/stillroom/releases/download/v2.2.1/Stillroom-Update-x64.zip",
    "sha256": "REPLACE_WITH_THE_GENERATED_SHA256",
    "size": 1234567
  }
}
```

Windows metadata must use the same version as the release and an HTTPS asset URL inside this repository. Use up to four numeric parts, each 0â€“65535; `2.10.0` compares newer than `2.9.0`. Prerelease labels are rejected. Keep the feed under 64 KB, notes to 1â€“30 short plain-text entries, the compressed Windows update under 64 MB, and unpacked contents under 128 MB. Package format 1 accepts the existing launcher and HTML/CSS/JS/font/image assets. It excludes video replacements and unrelated user files.

## Browser extension notices

The unpacked extension continues to show release notes and desktop update notices. Its installed version comes from `manifest.json`; feed location and the 10-minute check interval come from `update-config.json`. Users can check manually or disable automatic checks from Updates. Offline checks preserve the last valid notes.

Unpacked browser extensions use the browser's manual Reload workflow: replace extension files in the same folder and click Reload on the extensions page. Do not uninstall to update; the same installation preserves local data. Windows users use the native updater described above.

## Updater files

Temporary downloads, a copied installer, plans, and result messages live under `%LOCALAPPDATA%\Stillroom\updates`. Per-file backups are created inside an app-owned `.stillroom-update-*` directory during installation. Successful installation removes the backups. If restoration itself fails, backups are retained and the error is reported instead of silently deleting them. No administrator elevation is requested.
