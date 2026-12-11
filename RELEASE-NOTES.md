# Stillroom 2.6.1 — A smoother space, together

This release also fixes compatibility with older Windows updaters.

The latest Stillroom design and motion updates are now included in the Windows app and Chrome/Brave extension.

- Elastic sliding pills connect focus, breaks, stopwatch and navigation selections.
- Casino-style rolling digits animate mode and duration changes. Ordinary ticking stays calm; reduced motion is supported.
- Smoother pages, panels, dialogs, cards, buttons, progress rings and chat messages.
- Together private beta: accounts and activation keys, invite links, a synchronized room timer, people controls and room chat in a right-side drawer.
- Refined room header and dock, responsive mobile layouts, preserved chat drafts and unread messages, and no unwanted room scrolling.
- Matching native EXE and updater payload. Windows updates preserve workspace recovery copies and existing video files.

## Download

- **Stillroom-Setup-x64.exe** — guided Windows setup. Downloads and verifies the complete package; internet required.
- **Stillroom-Windows-x64.zip** — complete portable Windows app; extract everything and open Stillroom.exe.
- **stillroom.zip** — complete unpacked Chrome/Brave extension; follow INSTALL.md.
- **Stillroom-Update-x64.zip** — automatic Windows updater payload, including the new EXE.
- **Stillroom-Launcher-x64.zip** — launcher only, for users who already have current runtime files.

**Existing Windows users:** open **Check for updates → Install and restart**. Keep using the same browser profile and local address. You do not need to replace the app folder manually.

**Existing extension users:** export Backup, replace files in the same installed folder, then click **Reload** on the extensions page. Do not uninstall. This update adds permission for the Stillroom Together backend; review the browser prompt if shown.

Solo study remains local and needs no account. Together is an invitation-only beta requiring account activation. It synchronizes the shared room timer and chat, not your personal tasks, notes or files. Discord presence still requires the Windows app.

[Installation guide](https://github.com/RDXFGXY1/stillroom/blob/main/INSTALL.md) · [Windows guide](https://github.com/RDXFGXY1/stillroom/blob/main/WINDOWS-APP.md) · [Together beta guide](https://github.com/RDXFGXY1/stillroom/blob/main/TOGETHER.md)

## Previous releases

# Stillroom 2.5.0 — Your space, anywhere

- [Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/) from the website. The real timer, tasks, chapters, notes, files, planner, and stats run in your browser without an installation.
- All 15 online scenes use lighter 720p videos, about 11 MB combined. Desktop and extension downloads retain the original videos.
- A styled **Stillroom-Setup-x64.exe** guides Windows installation, downloads the complete version-matched package, verifies SHA-256, and creates Start menu access and an uninstaller. It is about 2.7 MB; installation downloads about 530 MB.
- The website now offers **Windows setup**, **Portable app**, and **Browser extension**, plus **Open Stillroom** online.
- Online data stays in the current browser on the current device. Use Backup to transfer it; accounts and automatic cloud sync are not part of this release. Keep the online timer tab open.
- The installed Windows app keeps its tray, Windows startup option, Discord presence, recovery copies, and automatic updates. Installer removal preserves saved workspace data.

## Choose your download

- **Stillroom-Setup-x64.exe:** guided Windows installer; internet required during installation. No adjacent ZIP is needed.
- **Stillroom-Windows-x64.zip:** complete portable Windows app with all 15 scenes; extract and open Stillroom.exe.
- **stillroom.zip:** unpacked Chrome/Brave extension; follow INSTALL.md.
- **Stillroom-Update-x64.zip:** automatic updater payload; let the launcher install it.
- **Stillroom-Launcher-x64.zip:** small launcher bootstrap for existing runtime files.

**Existing Windows users:** use **Check for updates → Install and restart**. Setup is optional; you do not need to move your existing app folder.

## Included from 2.4.2 — Connected study plans

- Modules now have a chapter-and-task tree. Add tasks and steps directly without creating files.
- Tasks assigned from the Tasks tab appear in their module and chapter, using the same completion and editing controls.
- Module cards show task totals, and chapter progress follows its tasks and nested chapters.
- The final timed step completes its parent task. Adding a new unfinished step reopens a completed task.
- Import YAML with chapters, nested chapters, tasks, and steps. Module/chapter destinations are preselected, existing chapters are reused, and duplicate tasks are handled within their chapter.
- Existing notes, files, links, and folders remain available under Files & notes. The old file sidebar now renders its linked tasks and deadlines correctly.

[Study-plan guide](https://github.com/RDXFGXY1/stillroom/blob/main/STUDY-PLANS.md) · [Example YAML](https://github.com/RDXFGXY1/stillroom/blob/main/examples/module-study-plan.yaml)

**Windows:** use **Check for updates → Install and restart**. Existing tasks, chapters, documents, and settings stay in place; no database migration is required.

## Included from 2.4.1 — A little place to land

- Visit [the new Stillroom website](https://rdxfgxy1.github.io/stillroom/) for a working timer preview, Windows and extension downloads, and clear installation steps.
- The Discord activity **Get Stillroom** button now opens that website. It links to the repo and always points to the latest downloads.
- Stillroom's clock artwork now appears on the activity card, with the same icon in the app's preview.
- Discord only shows activity buttons to other users. Ask a friend to view your profile to see it; your own preview hides the button.

**Already using the Windows app?** Open **Check for updates → Install and restart** to install this version, including the new EXE. Keep Discord desktop open and enable timer sharing in Stillroom's Discord panel.

## Included from 2.4.0 — Updates that keep your space

- A dedicated Updates window inside the EXE shows installed/latest versions, release notes, and download progress.
- **Install and restart** installs both the website files and a new `Stillroom.exe` automatically, with verification and rollback.
- Windows recovery copies live outside the app folder under `%LOCALAPPDATA%\Stillroom\workspace`.
- Empty browser workspaces offer to restore saved data; they cannot silently replace a recovery copy. Conflicting browser saves are blocked.
- Tasks, notes, documents, settings, and focus history are included. Original videos remain separate; automatic copies have a 128 MB limit.
- Browser tabs refresh after an update when you finish editing, while recovered timers start paused to avoid phantom focus sessions.

**Already running 2.3.0?** Open **Check for updates** in your Windows launcher, approve the update, then reload the browser once. Future installs use the new **Install and restart** window.

## Included from 2.3.0 — Focus, together

Optional Discord Rich Presence is now built into the Windows app.

- Show focus sessions, short/long breaks, and stopwatch activity on Discord.
- Running countdowns show time remaining; the stopwatch shows elapsed time. Paused timers have no moving timestamp.
- A Discord panel in the workspace includes a live preview, connection status, and saved preferences. Open it from the tray too.
- Sharing starts off. Task names, notes, and files stay private.
- A **Get Stillroom** button on the Discord presence links to the Stillroom website.
- Reconnects automatically, coalesces rapid changes, and clears activity when disabled, stopped, or the workspace is closed.

**Setup:** all users share the preconfigured Stillroom Discord application. Users only turn timer sharing on or off. Keep the Discord desktop app open. No token or bot is required. This feature requires the Windows launcher; the extension alone cannot connect to Discord.

## Included from 2.2.0 — Windows updates, built in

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
