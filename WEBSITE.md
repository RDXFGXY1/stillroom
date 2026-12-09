# Stillroom website

The public landing page is a static website in `docs/`. It uses local fonts, Stillroom's bundled illustration, and a preview timer that does not access the real app's browser database.

Public URL: **https://rdxfgxy1.github.io/stillroom/**

## Hosting on GitHub Pages

In the Stillroom repository, open **Settings → Pages**, choose **Deploy from a branch**, and select **main /docs**. Save. GitHub publishes this folder when main changes. `.nojekyll` keeps it a plain static site. No dependency install or build is needed.

## Edit or preview

- `docs/index.html`: page content and download links.
- `docs/style.css`: layout and visual styling.
- `docs/script.js`: preview timer, preview atmosphere, and installation tabs.
- `docs/assets/`: fonts, icon, and illustration; font licenses are included.

Preview with `python -m http.server 4185 --bind 127.0.0.1 --directory docs`, then open `http://127.0.0.1:4185/`.

Downloads use GitHub's `releases/latest/download/` URLs so the page keeps linking to current packages. The repo, releases, and installation-guide links point to the public Stillroom repository.
