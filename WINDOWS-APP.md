# Stillroom for Windows

A small Windows launcher that starts Stillroom on your computer and opens it in your default browser. The study workspace does not require a browser extension, Python, Node.js, or Go.

## Start

### Guided setup

1. Download **Stillroom-Setup-x64.exe** from the [Stillroom website](https://stillroom.nullstudio.org/).
2. Run it, choose a permanent folder, and click **Install**. Setup works offline and verifies the app before installing. No separate ZIP is required.
3. Open **Stillroom** from your Start menu. A desktop shortcut is optional.

### Optional wallpapers

Open **Scenes** and select a video to download just that wallpaper from GitHub. To add all 62 videos offline, [download the wallpaper pack](https://github.com/RDXFGXY1/stillroom/releases/download/v2.9.9/Stillroom-Wallpapers.zip). Extract it into the folder containing Stillroom.exe so the videos land in `site/wallpapers`. Skip any existing files and reload Stillroom.

The default installation is under `%LOCALAPPDATA%\Programs\Stillroom`. It does not need administrator access and remains writable for automatic updates. To uninstall, use **Windows Settings â†’ Apps â†’ Stillroom â†’ Uninstall**. Browser data and recovery copies under `%LOCALAPPDATA%\Stillroom` are kept.

If a portable copy is already running, choose **Stop app** from its tray menu before opening the installed copy. Keep using the same browser and local address to retain your browser workspace. Re-enable **Start with Windows** from the new launcher if you want its installed location to start automatically.
