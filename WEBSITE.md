# Stillroom website

The public landing page is a static website in `docs/`. It uses local fonts, Stillroom's bundled illustration, and a preview timer that does not access the real app's browser database.

Public URL: **https://stillroom.nullstudio.org/**

Online app: **https://stillroom.nullstudio.org/app/**. This is the working Stillroom workspace, with browser-local storage and no accounts or automatic cloud sync. Windows-only recovery and Discord controls are excluded. Use Backup to move data between editions.

## Cloudflare Pages

The production project is `stillroom` on the `main` branch. This is a direct upload project. After pushing changes to GitHub, run `wrangler pages deploy docs --project-name stillroom --branch main` from this repository. Rebuild the online edition first if the app changed. Verify /ads.txt and /app/ on the production hostname. The AdSense script belongs only in the landing page.

Keep [the Pages workspace](https://stillroom-bey.pages.dev/app/) and [the old GitHub workspace](https://rdxfgxy1.github.io/stillroom/app/) available for browser-local backups. Users can export there and import on the new site. Original videos must be moved separately.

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
