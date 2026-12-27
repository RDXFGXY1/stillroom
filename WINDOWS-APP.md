# Stillroom for Windows

A small Windows launcher that starts Stillroom on your computer and opens it in your default browser. The study workspace does not require a browser extension, Python, Node.js, or Go.

## Start

### Guided setup

1. Download **Stillroom-Setup-x64.exe** from the [Stillroom website](https://stillroom.nullstudio.org/).
2. Run it, choose a permanent folder, and click **Install**. Setup downloads the full package (about 530 MB) from the matching GitHub release and verifies its SHA-256 before extracting anything. No ZIP beside the EXE is needed.
3. Open **Stillroom** from your Start menu. A desktop shortcut is optional.

The default installation is under `%LOCALAPPDATA%\Programs\Stillroom`. It does not need administrator access and remains writable for automatic updates. To uninstall, use **Windows Settings â†’ Apps â†’ Stillroom â†’ Uninstall**. Browser data and recovery copies under `%LOCALAPPDATA%\Stillroom` are kept.

If a portable copy is already running, choose **Stop app** from its tray menu before opening the installed copy. Keep using the same browser and local address to retain your browser workspace. Re-enable **Start with Windows** from the new launcher if you want its installed location to start automatically.
