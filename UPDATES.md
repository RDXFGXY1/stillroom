# Publishing Stillroom update notices

Stillroom is connected to the public repository [RDXFGXY1/stillroom](https://github.com/RDXFGXY1/stillroom).

The live feed is [update.json](https://github.com/RDXFGXY1/stillroom/blob/main/update.json). Its public raw URL is `https://raw.githubusercontent.com/RDXFGXY1/stillroom/main/update.json`.

## How it works

- Installed version: `manifest.json` (currently **2.1.0**).
- Feed location and check interval: `update-config.json`.
- Checks run on browser startup, when the workspace opens, and every **6 hours** while the browser is running.
- **Updates → Check now** performs a manual check. Users can disable automatic checks there.
- A newer version produces one desktop notification with a summary, plus an Updates indicator. Opening Updates shows all changes.
- Clicking the desktop notification or **What’s new** opens the release notes inside Stillroom.
- Dismissing a version silences its indicator; later versions can notify again.
- Offline checks keep the last valid release notes and show the connection error in Updates. They do not interrupt a focus session.

## Publish the next version

1. Update `manifest.json`, `package.json`, and the root package versions in `package-lock.json` to the new version.
2. Test and publish the downloadable extension ZIP as a GitHub release, or publish your updated source with installation instructions.
3. Edit the repository’s `update.json` **after the release is ready**. For example:

```json
{
  "schema_version": 1,
  "version": "2.1.1",
  "title": "A smoother focus space",
  "published_at": "2026-12-09",
  "release_url": "https://github.com/RDXFGXY1/stillroom/releases/tag/v2.1.1",
  "download_url": "https://github.com/RDXFGXY1/stillroom/releases/download/v2.1.1/stillroom.zip",
  "changes": [
    "Describe the first improvement here.",
    "Describe another improvement or fix here."
  ]
}
```

The sample release/download links above are examples; publish the corresponding release before using them. `download_url` is optional. Without it, users get **View release** instead of **Download update**.

Use a stable numeric version with up to four parts, such as `2.1.1` or `2.1.1.2`. Versions compare numerically, so `2.10.0` is newer than `2.9.0`. Pre-release labels such as `-beta` are rejected.

`changes` must contain 1–30 plain-text notes of up to 500 characters each. Keep the complete JSON under 64 KB. Release and download links must be HTTPS links inside the configured GitHub repository.

The feed advertises **2.1.0**, matching this build. Its release and download links point to [Stillroom 2.1.0](https://github.com/RDXFGXY1/stillroom/releases/tag/v2.1.0). The release ZIP includes the video backgrounds; the repository contains the source, tests, and publishing guide.

## Applying an update

This system announces updates and displays release notes. An unpacked extension is updated by replacing its files in the **same folder** and clicking **Reload** in `chrome://extensions` or `brave://extensions`. Keeping the same installation preserves the workspace’s local database.

The checker reads JSON metadata only. It does not fetch or execute remote JavaScript, install software, or send your tasks, notes, files, or credentials to GitHub. Its feed requests omit credentials. The extension includes a host permission for `raw.githubusercontent.com` so its service worker can read the public JSON.

For local development, the browser preview reads the same public feed and displays the same Updates dialog. Desktop notifications and the six-hour alarm run only in the installed extension.
