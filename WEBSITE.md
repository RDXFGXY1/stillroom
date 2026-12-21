# Stillroom website

The public landing page is a static website in `docs/`. It uses local fonts, bundled scenes, optional ambient audio and a world clock. The clock shows city times without collecting visitor locations. The feature illustrations do not access the app’s browser database.

Public URL: **https://stillroom.nullstudio.org/**

Online app: **https://stillroom.nullstudio.org/app/**. This is the working Stillroom workspace, with browser-local storage and no accounts or automatic cloud sync. Windows-only recovery and Discord controls are excluded. Use Backup to move data between editions.

## Cloudflare Pages

The production project is `stillroom` on the `main` branch. This is a direct upload project. After pushing changes to GitHub, run `wrangler pages deploy docs --project-name stillroom --branch main` from this repository. Rebuild the online edition first if the app changed. Verify /ads.txt and /app/ on the production hostname. The AdSense script belongs only in the landing page.

Keep [the Pages workspace](https://stillroom-bey.pages.dev/app/) and [the old GitHub workspace](https://rdxfgxy1.github.io/stillroom/app/) available for browser-local backups. Users can export there and import on the new site. Original videos must be moved separately.

## Updating the page served by Windows

The installed app reads `web-update.json` from GitHub every two minutes. This page has Windows features, so build it from the project root. Keep `docs/app/` for online visitors.

1. Run `node scripts/check.mjs` and the tests. Pick a new page version for every change. Keep the minimum launcher version unchanged unless the page needs a new Windows feature.
2. For example, run `python scripts/build-page-update.py 2.9.5 --minimum-launcher 2.9.4 --change "You can now pin a note."`. Add more `--change` options for Pip's What's new list.
3. Run `go test ./...` in `launcher/` to validate the package. Deploy `docs/` to Pages and verify the size and SHA-256 of the published `/updates/web-2.9.5.zip` against the generated record before publishing the record. Keep the previous package available during the change.
4. Commit and push the source, matching ZIP and `web-update.json` together. Leave `update.json` and `launcher/VERSION` alone for a page-only release.

For a launcher release, set `launcher/VERSION` and build the Windows package. Publish the release and update the Windows record in `update.json`. Older launchers require the first combined upgrade to have matching page and launcher versions. From 2.9.4 onward, manual launcher updates skip the bundled page files. Fresh installs use the bundled copy until a newer compatible page arrives.

## GitHub Pages mirror

In the Stillroom repository, open **Settings → Pages**, choose **Deploy from a branch**, and select **main /docs**. Save. GitHub publishes this folder when main changes. `.nojekyll` keeps it a plain static site. The committed output needs no server or dependency install.

## Edit or preview

- `docs/index.html`: page content and download links.
- `docs/style.css`: layout and visual styling.
- `docs/script.js`: preview timer, preview atmosphere, and installation tabs.
- `docs/assets/`: fonts, icon, and illustration; font licenses are included.
- `docs/app/`: generated online edition, built from the same runtime as Windows and the extension.

After editing the app, run `powershell -File scripts/build-web.ps1`. FFmpeg prepares 720p web scenes on the first build (about 11 MB for all 15). Later builds reuse those files; `-SkipVideos` only copies code/assets. The Windows/extension packages retain the original scene videos. Commit regenerated `docs/app/` before publishing.

Preview with `python -m http.server 4185 --bind 127.0.0.1 --directory docs`, then open `http://127.0.0.1:4185/`.

Downloads use GitHub's `releases/latest/download/` URLs so the page keeps linking to current packages. The repo, releases, and installation-guide links point to the public Stillroom repository.

The download section provides **Windows setup**, **Portable app**, and **Browser extension**. Publish all release assets before making that version latest, so the setup can download its version-matched portable payload. The online edition needs a connection to load; it does not promise offline reload or timer alarms after closing the tab.
