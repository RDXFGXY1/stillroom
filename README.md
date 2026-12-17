# Stillroom 2.9.3 — a little space to focus

[Open Stillroom online](https://rdxfgxy1.github.io/stillroom/app/) or [visit the website](https://rdxfgxy1.github.io/stillroom/) for setup, portable, and extension downloads. Website source and GitHub Pages setup are in [WEBSITE.md](WEBSITE.md).

A calm focus timer and study workspace for the web, Windows, and Chrome/Brave. It uses local HTML, CSS, ES modules, bundled fonts, and js-yaml. The extension runs directly from these files; publishing the online edition and building Windows packages use the scripts below.

**Connected study plans:** modules have chapters, tasks, and steps backed by the same tasks as the Tasks tab. Add work directly, assign a chapter when editing a task, or import a whole chapter tree from YAML. Existing files and notes remain available. See [STUDY-PLANS.md](STUDY-PLANS.md) and the [example YAML](examples/module-study-plan.yaml).

**New in 2.9.3** Let Pip walk you through Stillroom. Open **Guide** to replay the tour or select a **?** beside a control and choose **Show me** to jump to that step. [See the release notes](RELEASE-NOTES.md).

**New in 2.7** Open Pip for reminders and local planning. On Windows or the [Python preview](PREVIEW.md), choose Gemini (Google AI Studio) or Groq Cloud for optional Chat and AI Plan. Your API key stays in memory until refresh or close. Only submit text you want to share with the selected provider. Usage fees may apply. Right-click Pip to chat beside the timer.

**New in 2.6:** elastic timer-mode and navigation pills, rolling digits when the duration changes, and smoother page, panel, dialog and control transitions. Normal ticks stay quiet, and reduced motion is respected.

**Windows music preview:** a replacement Sounds player with YouTube search, a saved queue, favorites, seeking, and a mini player that stays with you across the workspace. Playback runs through a local yt-dlp helper. See [music setup and requirements](WINDOWS-APP.md#youtube-music-windows-preview).

**Together private beta:** activated members can invite friends into shared-timer rooms, see who is studying and chat in a sliding side drawer. It works from the website, Windows app and extension. Solo study requires no account. Local tasks and notes are not uploaded or synchronized by Together. See [TOGETHER.md](TOGETHER.md) for the beta entrance and access requirements.

## Download and install

Choose your edition:

- **Online:** [open the workspace](https://rdxfgxy1.github.io/stillroom/app/) without installing anything. Data stays in that browser on that device; use Backup to move it.
- **Windows setup:** download [Stillroom-Setup-x64.exe](https://github.com/RDXFGXY1/stillroom/releases/latest/download/Stillroom-Setup-x64.exe). The small, styled installer downloads and verifies the full package, creates Start menu access, and registers an uninstaller. Internet is required during setup.
- **Portable Windows app:** download [Stillroom-Windows-x64.zip](https://github.com/RDXFGXY1/stillroom/releases/latest/download/Stillroom-Windows-x64.zip), extract it, and open `Stillroom.exe` beside its `site` folder. Includes all scenes for offline use.
- **Chrome/Brave extension:** download [stillroom.zip](https://github.com/RDXFGXY1/stillroom/releases/latest/download/stillroom.zip) and follow [INSTALL.md](INSTALL.md).

The online, Windows, and extension workspaces are separate. There is no automatic account sync. Use **Backup** to export/import between them. The online timer needs its tab kept open, and the online app/scenes need a connection to load. Windows adds the tray app, startup controls, recovery copies, and Discord Rich Presence. See [WINDOWS-APP.md](WINDOWS-APP.md).

Closing the launcher keeps it running in the system tray. Right-click its icon to open Stillroom, show the launcher, or stop the app.

Enable **Start with Windows** in the launcher or tray menu to launch quietly in the tray at sign-in, without opening your browser.

The Windows app checks GitHub automatically. Use **Check for updates â†’ Update and restart** to install new versions without downloading or replacing files yourself. See [WINDOWS-APP.md](WINDOWS-APP.md).

The EXE's Updates window shows release notes and download progress. **Install and restart** replaces both `Stillroom.exe` and the website files. A separate Windows recovery copy protects your tasks, notes, documents, and settings when you change app folders or browser profiles. Find recovery options under **Backup**.

**Discord Rich Presence:** in the Windows browser app, choose **Discord** in the header (or **Discord presence settings** in the tray). Opt in to share focus, break, and stopwatch activity with a live timer. Tasks, notes, and files stay private. This requires the Discord desktop app; the standalone browser extension does not connect to Discord. See the [setup guide](WINDOWS-APP.md#discord-rich-presence).

See [INSTALL.md](INSTALL.md) for the full manual browser installation guide, update steps, and troubleshooting.

Download **stillroom.zip** from the [latest release](https://github.com/RDXFGXY1/stillroom/releases/latest). The ZIP includes all 15 video backgrounds (about 530 MB); GitHub's automatically generated source archives do not include those videos.

1. Extract the ZIP to a permanent folder. Keep `manifest.json` at the top of that folder.
2. Open `chrome://extensions` or `brave://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder.
4. Open Stillroom using its toolbar icon. Pin it from your browser's Extensions menu if needed.

For an existing installation, replace the files in its current folder and click **Reload**. Do not uninstall it; keeping the same installation preserves your saved workspace.

## Update the existing extension

1. Keep this folder at its current path: `C:\Users\ayoub\Documents\pomodoro`.
2. Open `chrome://extensions` (or `brave://extensions`).
3. Reload Stillroom, then close the old Stillroom tab and open the extension again.
4. Review any new browser permission prompt for alarms, notifications, local storage, and YouTube playback.

Updating the same unpacked folder preserves its extension ID and data. On its first run, v2 migrates the old `stillroom-v1` tasks, quick notes, activity log, starting focus total, volume, blur, and saved media URL into IndexedDB. The original localStorage data is kept as a backup. Do not uninstall the extension to update it.

## Your workspace

- **Timer:** focus, short/long breaks, stopwatch, 25/5 and 50/10 presets, custom 1â€“600 minutes, pinned notes, linked subtask, immersive fullscreen.
- **Tasks:** task/subtask trees, module and completion filters, priorities, due dates, session counts, and an estimated evening timeline including breaks.
- **Import YAML:** file drop or editor, templates, validation, duplicate handling, preview, confirmation, and a copyable AI planning prompt. It does not send your data to an AI provider.
- **Modules:** subjects, chapter progress, exam countdowns, chapter folders, notes, files, deadlines, and linked study tasks.
- **Notes / inventory:** autosaved Markdown source, file previews, search, tags, pinning, moves, archive/restore, and turning a file into a task.
- **Planner:** quick-capture inbox, sorting into notes/tasks, deadlines, week blocks, drag between days, and a keyboard-accessible Move action.
- **Stats:** completed-session streak, daily goal, 7-day focus chart, hourly dial, session constellation, and time by module. Values come from your activity; the app does not seed mock statistics.
- **Sounds:** editable radio stations, editable YouTube list with a visible player, local media, direct streams, and volume.
- **Scenes:** the dusk illustration from the design, 15 bundled videos, saved videos from your computer, blur, dimming, and pause. Videos pause when the tab is hidden.

**Space** starts/pauses; **T** toggles stopwatch; **Ctrl/Cmd+K** opens search; **Esc** exits immersive mode. Timer shortcuts ignore form fields. Apply a custom timer duration with **Apply** or Enter.

## Files, backups, and privacy

Your workspace and uploaded files stay in IndexedDB on this device. Radio and YouTube connect to their respective services only when played. YouTube's Referer header rule is limited to YouTube frames initiated by this extension; it does not modify ordinary browsing requests.

Use **Backup** in the header to export or merge a JSON backup. It includes tasks, subtasks, notes, uploaded documents, local audio, modules, planner blocks, session history, and settings. **Videos are excluded**; keep the original video files. A restore merges records by ID and preserves the current timer. A reload applies restored media settings.

## Local preview

```powershell
python scripts/serve-preview.py
```

Open http://127.0.0.1:8000/#timer. Preview data is separate from extension data. Chrome alarms and browser notifications are available only in the installed extension.

## Development

Runtime code is in `js/`, styling in `css/`, and local third-party assets/licenses in `vendor/` and `fonts/`. The supplied design mockups and build guide are in `design-reference/`. Root-level v1 scripts/styles are retained for reference and are not loaded by v2.

The 15 video backgrounds are distributed in the [release ZIP](https://github.com/RDXFGXY1/stillroom/releases/download/v2.1.0/stillroom.zip). After cloning, extract that ZIP and copy its `wallpapers/` folder into your checkout. The videos are excluded from Git because one exceeds the regular file-size limit and the account's Git LFS budget is exhausted. You can also choose a video from your computer in Scenes. Generated ZIPs are distributed as release assets; dependencies can be restored with `npm install --ignore-scripts`.

Optional development checks:

```powershell
npm install --ignore-scripts
npm run check
npm test
```

The isolated tests cover migration, competing alarm/tab completion, focus logging, long breaks, custom durations, subtask totals, YAML validation, and backup validation. See `VALIDATION.md` for browser checks and remaining runtime verification.

## GitHub update notices

Open **Updates** in the header to check for new versions, read release notes, or turn automatic checks on/off. Stillroom checks the public `RDXFGXY1/stillroom` repository on startup and every 10 minutes. New versions produce a desktop notification and an Updates indicator. See [UPDATES.md](UPDATES.md) for the JSON format and publishing steps.

The first manual reload installs this checker and its permission to read the public GitHub JSON. Updates are announced, then installed manually by replacing the unpacked extensionâ€™s files in the same folder and reloading it.
