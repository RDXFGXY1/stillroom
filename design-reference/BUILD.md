# Stillroom: build from scratch

A calm study space in one browser tab: timer, tasks, modules, files, planner and stats.
It organises study work. **No flashcards, quizzes or question features.**
Visual reference: the "Stillroom redesign" mockups (https://claude.ai/artifact/7sGtfaahvUiMoKi8f69tBd).

## 1. Stack

- Chrome/Brave extension, Manifest V3.
- HTML, CSS and vanilla JavaScript (ES modules). No build step.
- IndexedDB for data and files. `localStorage` only for small UI settings.
- `js-yaml` and the Outfit font saved inside the extension. MV3 blocks remote scripts.

## 2. Structure

```
stillroom/
  manifest.json
  background.js          open tab, alarms, notifications
  index.html
  css/  tokens.css  layout.css  components.css  screens.css
  js/
    main.js  router.js   hash routes: #timer #tasks #modules ...
    db.js                IndexedDB wrapper
    store.js             state and change events
    timer.js  video.js  audio.js  yaml-import.js  search.js
    screens/  timer.js tasks.js import.js modules.js module.js
              inventory.js planner.js stats.js sounds.js scenes.js
  vendor/js-yaml.min.js
  fonts/  icons/
```

```json
{
  "manifest_version": 3,
  "name": "Stillroom",
  "version": "2.0.0",
  "action": { "default_title": "Open Stillroom" },
  "background": { "service_worker": "background.js" },
  "permissions": ["alarms", "notifications", "unlimitedStorage"],
  "icons": { "16": "icons/16.png", "48": "icons/48.png", "128": "icons/128.png" }
}
```

## 3. Design

```css
:root {
  --night: #1b1a3d;  --dusk: #554479;  --rose: #b9748f;
  --peach: #ffd9c7;  --lavender: #b9a7f0;
  --text: #fff;      --muted: #e4ddf0;
  --glass: rgba(35, 27, 58, .55);
  --stroke: rgba(255, 255, 255, .14);
  --blur: 28px;      --radius: 24px;
  --font: "Outfit", system-ui, sans-serif;
}
```

- Full-screen video behind everything; dusk gradient when no video is set.
- Frosted glass panels, light font weights (200 to 400).
- Bottom dock on every screen: Planner, Modules, Timer, Tasks, Stats, Notes, Sounds, Scenes.
- Click targets at least 44px. Visible focus outline. Respect `prefers-reduced-motion`.
- The mockups are 1440x900. Use grid and `fr` units; stack panels below 900px.

## 4. Data (IndexedDB `stillroom`)

| Store | Fields |
|---|---|
| modules | id, name, color, examDate |
| nodes | id, parentId, moduleId, type (folder, note, file, link), name, content, blobId, url, tags[], pinned, archived, page, updatedAt |
| tasks | id, moduleId, folderId, title, priority, due, status, order |
| subtasks | id, taskId, title, sessions, sessionsDone, done |
| deadlines | id, moduleId, title, date |
| blocks | id, date, start, minutes, title, taskId |
| inbox | id, text, createdAt |
| sessions | id, startedAt, seconds, completed, taskId, moduleId |
| blobs | id, blob |
| settings | key, value |

Chapters are folders inside a module. A chapter's status lives on its folder node (`status`).

## 5. Timer

- Modes: focus, short break, long break, stopwatch.
- Presets: 25/5, 50/10, custom 1 to 600 minutes. Break = focus / 5.
- Every 4th focus session gives a long break: max(15, break x 3).
- Store the end timestamp, never a countdown value, so reloads stay accurate.
- Set a `chrome.alarms` alarm for the end; `background.js` shows the notification.
- Play a short chime if the tab is open.
- Log every focus segment of 5 seconds or more to `sessions`.
- Link the timer to one subtask. A completed session adds 1 to `sessionsDone`.
- Lock task editing and deleting while running. Checking off stays allowed.
- Keys: Space starts or pauses, T toggles stopwatch. Ignore both while typing.

## 6. Screens

1. **Timer:** video, large clock, current task, mode tabs, pinned note, full screen.
2. **Tasks:** task tree with subtasks and filters, active session ring, tonight's timeline.
3. **Import:** file drop, templates, editor, errors, module and folder choice, preview.
4. **Modules:** one card per module with progress and exam countdown; add, edit, delete.
5. **Module hub:** chapter file tree, file preview, deadlines, tasks, "Study 25 min with this file".
6. **Inventory:** file tree, Markdown editor with autosave, tags, search, move, pin, archive, turn into task.
7. **Planner:** quick-capture inbox, sort into module or task, deadlines, draggable week.
8. **Stats:** moon-phase streak, daily goal, 7-day wave, 24-hour dial, constellation history, time per module.
9. **Sounds:** radio stream, local audio, direct URL, volume.
10. **Scenes:** load video from PC, saved videos, blur and dim sliders, pause.

Formulas:

- Module progress = chapters done / total chapters.
- Streak = days in a row with at least one completed focus session.
- Tonight's timeline = remaining sessions in task order, with breaks added.

## 7. Video and files

- Pick with `<input type="file">`, save the Blob in `blobs`, play it with `URL.createObjectURL`.
- Revoke the old object URL when switching.
- Video attributes: `autoplay muted loop playsinline`. Pause it when the tab is hidden.
- Preview PDFs in an `<iframe>` with an object URL. The page number is typed by the user.

## 8. YAML import

```yaml
goal: Pass the math exam
tasks:
  - title: Revise chapter 8        # required
    priority: high                 # high | medium | low
    due: 2026-12-12                # optional
    subtasks:
      - title: Read the summary    # required
        sessions: 1                # whole number, 1 to 20
```

- Parse with `jsyaml.load(text, { schema: jsyaml.JSON_SCHEMA })`, so dates stay strings.
- Validate every field and show clear errors. Write nothing until the user confirms.
- Duplicate = same title in the same module: skip, update or keep both.
- Render imported text with `textContent`, never `innerHTML`.

AI prompt for the "Copy AI prompt" button:

```
Make a study plan. Reply with YAML only, no code fences.
Keys: goal, tasks (title, priority, due, subtasks (title, sessions)).
priority is high, medium or low. due is YYYY-MM-DD. One session is 25 minutes.
My goal: [goal]
Deadline: [date]
Hours per day: [number]
```

## 9. Keeping your current data

On first run, read `localStorage` key `stillroom-v1` once:

- `tasks[]` (`text`, `done`) become tasks.
- `notes` becomes `Inbox/Quick notes.md`.
- `history[]` is kept as an old activity log.
- `focusSeconds` is saved as a starting total.

Also keep `stillroom-volume`, `stillroom-blur` and `stillroom-music-url`.
Keep the old key as a backup. The extension ID must stay the same, so update the same folder.

## 10. Build order

| Step | Build | Done when |
|---|---|---|
| 1 | Shell, tokens, router, dock | Every screen opens from the dock |
| 2 | `db.js`, migration | Old tasks and notes appear |
| 3 | Timer | Time stays correct after reload |
| 4 | Video and sounds | Chosen video returns after restart |
| 5 | Tasks and subtasks | A session updates its subtask |
| 6 | YAML import | Bad YAML shows errors, good YAML imports |
| 7 | Modules and inventory | Files can be added, moved and opened |
| 8 | Planner | Inbox items sort; blocks drag |
| 9 | Stats | Numbers match logged sessions |
| 10 | Backup and polish | Export and import of all data works |

For step 10, export data as JSON and warn that large videos are not included.

## 11. Radio, YouTube and full screen

Default stations (editable, stored in `settings`):

| Name | Stream |
|---|---|
| Groove Salad | https://ice.somafm.com/groovesalad |
| Fluid | https://ice.somafm.com/fluid |
| Groove Salad Classic | https://ice.somafm.com/gsclassic |
| Drone Zone | https://ice.somafm.com/dronezone |

Default YouTube live: Lofi Girl, video ID `rFZHOHl-L8A`. Live IDs can change, so users can edit it.

- Users can add, edit, remove and restore default stations and videos.
- Play one source at a time: radio, local audio or YouTube.
- YouTube uses the `/embed/VIDEO_ID` iframe. Keep the player visible; do not run it as hidden audio.
- Extension pages send no Referer, which causes YouTube error 153. Fix it with a
  `declarativeNetRequest` rule that sets `Referer` on YouTube sub-frame requests
  (add the `declarativeNetRequestWithHostAccess` permission and `"host_permissions": ["https://www.youtube.com/*"]`),
  or load the player through a small web page you host.
- Full screen: `requestFullscreen()`; show only clock, controls, now playing and next steps. Esc exits.
- Replaces the "Sounds" line in section 6: stations, YouTube list, local audio, volume.
