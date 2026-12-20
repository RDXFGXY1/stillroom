# Stillroom 2 validation

## Online edition and Windows setup (2.5.0)

- All 46 JavaScript tests, launcher Go tests, Go vet, and the 38-module source check pass. The online output checker validates 73 files, source matching, relative paths, release-versioned imports, and all 15 lightweight videos.
- The real workspace runs under `/app/` with an Online/about dialog and browser-local data. Native recovery/Discord/update initialization is excluded. Timer start/pause, task creation, persistence across reload and an asset-version change, and 720p scene playback were checked with no application console errors.
- The 15 online videos total 10,870,912 bytes; the Lantern street scene reached readyState 4 at 1280x720 with playback active. Desktop/extension packages retain their original videos.
- The website exposes online entry plus setup, portable, and extension choices. Installation tabs and the 390 px layout were checked.
- The branded dark installer welcome and destination pages were inspected in Windows. A clipped destination heading was corrected. The default per-user install folder is writable for native updates.
- The installer ran alone in an isolated folder using a version-matched loopback payload. All 77 extracted package files matched SHA-256, Start menu access and Windows Apps registration were created, and the installed EXE reported launcher/site version 2.5.0.
- Its uninstaller removed the test registration while preserving a saved-workspace marker and the existing unrelated Windows startup preference. An invalid payload was rejected with exit code 7 before app installation.
- The actual public setup EXE was downloaded from GitHub into a folder containing only the EXE. Its GitHub payload download, all 77 installed file hashes, Start menu access, Windows Apps registration, launcher/site version 2.5.0, and safe uninstall passed.
- GitHub asset digests match the setup EXE and all four ZIPs. The public updater ZIP also matches its expected size/SHA-256 and starts independently with both versions 2.5.0.
- GitHub Pages deployed the online app and all three download choices. The live timer start/pause and Online/about dialog worked, with no application errors. Its first load was slow in the automation browser while the module graph was fetched; startup completed successfully.

## Linked modules and YAML chapter trees (2.4.2)

- All 46 JavaScript tests and launcher Go tests pass; Go vet and the 37-module syntax/import check pass. New coverage includes task totals without chapters, nested chapter completion, cross-module destination rejection, YAML structure limits, scoped duplicate handling, matching-step progress retention, atomic imports, invalid-destination preservation, folder/file task relocation, and final timed-step completion races.
- In an isolated browser, a task created in Tasks and assigned to a module appeared in the module immediately. Completing it changed the module card to 100%; removing its module assignment removed it from that module's count.
- Adding a chapter and task used the correct module/chapter defaults. Completing its steps completed its chapter. Renaming the chapter kept task links intact; adding an unfinished step reopened the completed task in both views.
- Importing the chapter template into a selected chapter created nested chapters, tasks, and steps there. Reload retained them. The example YAML loaded through the real file chooser and previewed four tasks and three chapters before confirmation.
- The updated Files & notes view renders linked task checkboxes instead of stringified HTML elements. Final code was checked on a fresh local origin to avoid the development server's cached modules.
- Desktop, 390 px, and 320 px layouts fit the workspace without horizontal overflow. Browser console checks found no application errors.
- In the native launcher browser workspace with isolated settings, deadlines appeared correctly in both Modules and Planner. Moving a chapter folder from module A to module B moved its linked task too; both module counts updated correctly and no application errors appeared.
- All four public v2.4.2 ZIPs match GitHub asset SHA-256 digests. The updater ZIP downloaded from the public release matches its feed size/hash and starts independently, reporting both launcher and website version 2.4.2; its new module view and stylesheet return HTTP 200.
- Existing IndexedDB stores and IDs are reused; this change requires no database migration or replacement of user data.

## Public website and Discord website button (2.4.1)

- The static landing page is published by GitHub Pages from `main /docs`, with HTTPS and local fonts. Its public HTML, CSS, JavaScript, clock icon, font, and scene illustration returned HTTP 200.
- The working timer preview supports start/pause, reset, focus/break modes, and stopwatch. The installation selector changes instructions and the guide link; FAQ disclosures open correctly.
- Browser layout was checked at 1366, 729, 390, and 320 pixels wide without horizontal page overflow. The live public page rendered with no browser console errors.
- All 35 JavaScript tests, Go tests, Go vet, and the 34-module source check pass. Discord tests verify the website URL is serialized into IPC and the same public artwork accompanies every timer mode.
- The packaged 2.4.1 EXE ran with isolated settings and reported both website and launcher version 2.4.1. The real Discord desktop client acknowledged the presence with its website button and artwork; test sharing was disabled afterward and its process stopped.
- This verifies Discord IPC acceptance. Discord hides activity buttons from the account publishing the presence; a second user's click was not tested.

## Native Updates window and workspace recovery (2.4.0)

- 39 Go tests and 35 JavaScript tests pass; Go vet and the 34-module syntax/import check pass. Coverage includes backup authentication, persistence across restarts, stale browser conflict rejection, invalid/corrupt backup preservation, task/note merges, and safely paused recovery timers.
- The native Updates window was opened and inspected: installed/latest versions, release notes, disabled Install when no newer release exists, and Check again are visible.
- An isolated browser created a task; its recovery copy appeared on disk. A different, empty local browser origin offered Restore my data, restored that task, and retained it after reload. Both test origins used a separate Windows data directory.
- A private 2.3.9 baseline used the real Install and restart button to fetch the GitHub 2.4.0 package, verify it, replace the running EXE and site, and restart on the same port. Both health versions became 2.4.0, and the installed EXE hash matched the release build while differing from the baseline.
- Its task, note text, module, Windows recovery file, unrelated local file, and existing background survived. An open browser dialog postponed refresh; after closing it, the browser automatically reloaded and showed installed version 2.4.0 and the preserved note.
- The reported data-loss investigation found an older workspace on port 4173 and a separate existing backup. No browser databases or installed-user files were deleted or replaced during this investigation.

## Discord Rich Presence (2.3.0)

- 37 Go tests and 32 JavaScript tests pass; `go vet ./...` and 32-module syntax/import checks pass.
- Discord coverage includes framing/handshake, ping/pong, acknowledgement, activity clearing, rejected IDs, oversized/truncated frames, timeout recovery, timer privacy, paused/resumed timestamps, settings persistence, multiple tabs, and stale-tab expiration. One shared application identity is built into releases; neither browser requests nor old per-user preferences can override it.
- A private real Windows named pipe verifies cancellable reads and successful communication after a timeout. Fake Discord IPC verifies publication and clearing without changing the user's Discord profile.
- Browser preview verified the settings panel, focus and stopwatch previews, and tray-entry URL handling. Preview settings use a separate test directory. The revised panel has only a sharing switch and no Application ID field.
- The packaged Windows app starts on its own and reports both launcher and website version 2.3.0. Its Discord preview displays a live countdown. The automatic-update ZIP's byte size and SHA-256 match its generated metadata.
- The maintainer's shared Application ID is configured. Every timer mode includes a Download Stillroom button pointing to the latest GitHub release; tests verify the button is serialized into the actual Discord IPC command.
- The packaged launcher connected to the real Discord desktop client using the previous application registration. Discord acknowledged the focus activity with its download button; the isolated test then disabled sharing and stopped. This verifies IPC acceptance, not a click by a second Discord account.
- The matching source was pushed before publishing v2.3.0. GitHub's recorded asset checksums match all four local ZIPs, and the downloaded update package starts independently with both website and launcher version 2.3.0 and the shared Discord identity configured.
- The update feed was held at 2.2.0 during staging and advanced to 2.3.0 after the release downloads became available.

## Automated

- 30 JavaScript modules parse; local imports, manifest asset paths, fonts, and bundled YAML library resolve.
- Twenty-eight isolated tests pass, including migration, timer completion races/recovery, YAML/backup validation, scene/fullscreen regressions, and GitHub update checks.

## Browser preview

- Compared timer, immersive mode, tasks, module/file workspace, stats, planner, scenes, and sounds with supplied PNG references.
- Legacy task and Quick notes migrated; notes persisted through reload.
- Created a module and chapter folder, wrote/pinned a note, uploaded/previewed a Markdown document, and moved it into the chapter folder.
- Invalid YAML showed a field-specific error with import disabled. A valid template imported two tasks and three subtasks after confirmation.
- A custom one-minute timer survived reload, locked task editing while active, completed, advanced to a break, incremented its linked subtask, and updated streak/time statistics.
- Captured an inbox item, created a linked week block, and moved its day.
- Selected a local MP4; it returned from IndexedDB after reload and reached media readyState 4 with playback active.
- Exported a backup containing three tasks, four file/note records, one module, the document blob, and focus history. The excluded-video count was shown. Merging the export restored records without duplicating their IDs.
- All eight dock routes checked at 390 px without document-level horizontal overflow; timer, tasks, inventory, and scenes also checked at 320 px.

## Installed-extension checks still needed

The preview is a normal localhost tab. Browser-level alarms/notifications after the extension tab is closed, the scoped YouTube header rule, live YouTube/radio playback, and PDF viewer behavior need a check in the reloaded Chrome/Brave extension. Their code paths are implemented; this report does not treat a localhost check as proof of extension-runtime behavior.

## GitHub update notices

- The repository is public. An anonymous request to its raw `update.json` returned HTTP 200, version 2.1.0, and three release notes.
- Version comparison, feed/link validation, size limits, throttling, concurrent requests, offline recovery, dismissal, disabled checks, and notification deduplication pass isolated tests.
- A mocked Chrome service worker test verifies the 10-minute alarm, notification content/button, sender checks, disabling checks, and notification-click routing.
- Browser preview read the live feed, showed installed version 2.1.0 as up to date, and displayed all release notes. Manual checking and the automatic-check toggle worked.
- At 320Ã—700 the header fit without document scrolling. The viewport was restored afterward; no console errors were captured during these checks.
- Real operating-system notification delivery and alarms with all extension tabs closed still require an installed-extension check.

## Windows local launcher

- `go test ./...` and `go vet ./...` pass for the native launcher. Backend checks cover asset discovery, invalid manifests, allowed files, traversal/private-file rejection, Host/Origin checks, read-only methods, video byte ranges, HEAD/revalidation, instance detection, and shutdown. The symlink-escape check is conditional on Windows allowing symlink creation.
- The Windows x64 package builds without third-party Go modules and includes the website, fonts/licenses, icons, and all 15 video backgrounds.
- Native window inspection showed Open Stillroom and Stop and exit controls. Open Stillroom opened the default Brave browser at `http://127.0.0.1:4174/#timer` with the full workspace rendered.
- A second launcher process reused the running server and exited successfully. The actual packaged backend returned HTTP 200 for the page and HTTP 206 with exactly 1,024 requested bytes from the lantern video.
- Browser storage remains on the fixed local origin. This is separate from extension storage; the guide explains backup/import and the requirement to keep a timer tab open.

## Tray app and native styling

- All 10 Go tests pass, including the symlink-escape check, close/restore/stop lifetime rules, missing-tray recovery, Explorer restart recovery, and Windows ABI sizes. `go vet ./...` passes.
- The native launcher uses a charcoal surface, privately loaded Manrope, warm rounded buttons, a status card, and a dark Windows title bar. Native text/buttons remain accessible and keyboard navigable.
- Clicking the native Close button removed the window from the visible-window inventory while the packaged server continued answering health requests. Reopening the EXE restored the same launcher.
- Clicking Stop app exited the process and made the local health endpoint unavailable. Tray creation succeeded in the running app; the menu provides Open Stillroom, Show launcher, and Stop app.
- Explorer restart recovery is covered by isolated lifecycle tests; the user's Windows Explorer process was not restarted for testing.

## Optional Windows startup and hidden restoration

- All 17 launcher tests and `go vet ./...` pass. Added coverage includes Windows command-line parsing with spaces/Unicode, startup opt-in and disable/error handling, installation path capitalization/moves, preserving unrelated registry values in an isolated real Windows test key, and queuing early manual-open requests until the native controls are ready.
- The native Start with Windows checkbox was checked and unchecked. Enabling saved the quoted current EXE with `--start-hidden --no-browser`; disabling removed Stillroom's entry. The preference was returned to off after testing.
- Running the sign-in command from a different working folder started the server with no visible launcher. A second hidden launch reused the server and kept the window hidden.
- On the normal interactive Windows desktop, reopening the EXE restored the existing hidden window with the startup checkbox and all controls visible. Restoration is requested on the owning UI thread and waits for a window that is still being initialized; it requires an acknowledgement instead of silently succeeding.
- Testing did not restart or sign out of Windows. The sign-in command and registry persistence were exercised directly. Initial command-launched UI tests were isolated on the sandbox desktop; final native verification used the interactive desktop.

## Timer refinements

- No document scrolling at 1920Ã—1080, 1366Ã—768, 1280Ã—720, 1280Ã—600, 390Ã—844, and 320Ã—700; timer controls stayed above the dock.
- Empty next-step panels disappear. Pinned notes with empty content are omitted.
- Scene colors are sampled locally from the video. The lantern scene produced a warm 19-degree hue; isolated tests also cover cool scenes, neutral frames, and invalid palette inputs.
- Timer numerals use locally bundled Manrope at weight 550. Task/session captions use lighter Manrope without borders or filled boxes.
- Immersive entry/exit animates live elements without page snapshot transitions or waiting on native fullscreen. Resize retargeting, rapid reversal, and reduced-motion support are included. Escape returns to the normal view.
- Browser preview verified the immersive layout and caption styling. Native OS fullscreen remains dependent on the installed browser, as noted above.

## Fullscreen freeze and refresh-flash regression

- A pending native fullscreen promise no longer delays application of the immersive layout or a rapid exit; the regression test also covers the incoming caption fade.
- Fullscreen entry/exit no longer calls `document.startViewTransition` or awaits requestAnimationFrame inside a blocked snapshot update.
- A synchronous head script restores the selected scene thumbnail, blur, and dimming before first paint. The old illustration is only shown when it is the selected scene.
- The startup browser fixture contains no application module or playable video. It displayed the cached lantern scene with video readyState 0, an empty video source, and no default SVG background.
- Normal startup initializes independent services in parallel. Browser checks cover enter, Escape, saved-poster restoration, and continued video playback.

## Stillroom Together private beta â€” 2026-12-10

- 52 JavaScript tests pass, including the hidden sequence, timing failure cases, server-clock countdown/stopwatch, stale room controls and request byte limits. All 40 runtime modules/imports/assets pass the static check.
- A real local Wrangler runtime with SQLite-backed accounts and room Durable Objects passed the end-to-end API test twice. It covers beta admission, registration/login, activation, membership, owner-only controls, two independent WebSocket clients receiving the same deadline, stale versions, replaced invites, CORS, activation revocation and logout. The final test also rejects reuse of an already redeemed socket ticket.
- Browser tested the real seven-click/mode/colon-hold entrance, beta code, account creation, activation toggle/key, room creation, connection, start/pause and invite generation. Inspected at 1024x768 and 320x740; the room, controls and dock fit without horizontal page overflow.
- The public app build checker validates 77 files and all 15 lightweight scenes. Cloudflare deploy --dry-run succeeded with both SQLite Durable Object migrations and a roughly 59 KiB Worker bundle.
- Changes are local on feature/together-beta. No production API URL, owner token, beta code or activation key is committed. Cloudflare whoami reports unauthenticated. Live deployment, public invite links and hosted latency remain unverified until the owner signs in and the Worker is deployed.
- The local test database and credentials are excluded from source copies. Existing offline user data and the running Windows app were not migrated or replaced. No release was published.

## Together hosted backend â€” 2026-12-10

- Deployed the tested Worker to https://stillroom-together.stillroom-together-server.workers.dev with both SQLite-backed Durable Objects. Worker startup reported 6 ms; this is not an end-to-end latency measurement. No paid subscription was created or upgraded.
- Installed the production owner secret after explicit owner approval. Issued one single-use beta invitation and one activation key for the owner after separate explicit approval. Private copies are in Git-ignored local files, outside the checkout; staged publication was checked against their values and contains none of them.
- The hosted API integration passed registration/login, admission and activation, membership, host-only controls, two-client WebSocket broadcasts with matching deadlines, single-use socket-ticket enforcement, stale versions, CORS, invite replacement, activation revocation and logout. Disposable test access codes were revoked.
- Verified production health HTTP 200 and exact Access-Control-Allow-Origin for https://rdxfgxy1.github.io. Online 2.6.0-beta.1 validates 77 public files and 15 lightweight scenes. All 52 regression tests and 40 runtime module checks pass in the Git checkout.
- Account subscription metadata was unavailable to the narrowly scoped OAuth token (HTTP 403). No additional billing permissions were requested and no subscription changes were made. The resource configuration uses the Free-compatible SQLite Durable Object backend and hibernating WebSockets.
- GitHub Pages publication and public frontend verification follow this backend check.

## Together public website verification â€” 2026-12-10

- GitHub Pages successfully published runtime commit 436b4aa3fe59ab4619507856b7ad28a76a8404ad (workflow run 48664859210). https://rdxfgxy1.github.io/stillroom/app/?v=2.6.0-beta.2 returns HTTP 200 and the correct version metadata.
- Compared the public together-config.json, js/main.js, js/together.js, js/together-core.js and css/together.css against the tested build; all match after line-ending normalization. The public configuration points to the deployed Worker and versioned invite base. Browser CORS preflight returns 204 for the GitHub Pages origin and permits the required authorization/content-type headers.
- The initial owner's access codes remain unused in the private .beta-access.json outside the checkout. The owner credential is separate and absent from all published sources. Production authentication and synchronization were tested through the API; the final public browser UI was not driven because the owner requested use of their own browser.

## Together room chat â€” local validation 2026-12-10

- Added private per-room chat over the existing hibernating connection. Messages are plain text/emoji, capped at 500 characters; SQL stores only the newest 100 rows. Authenticated sender identity is authoritative and sending is limited to five new messages per ten seconds per person.
- 56 JavaScript regression tests pass. New tests execute the production chat queries against SQLite, covering retention, reinitialization without data loss, idempotent retries, sender conflicts, throttling rollback and delayed/duplicate client packets. All 42 frontend modules/imports/assets pass static checks.
- The local Cloudflare integration passes host/guest chat fan-out, reconnect history, HTML preserved as text, spoofed sender rejection, duplicate IDs, rate limiting, room isolation and revoked access, together with the previous account/timer checks.
- Inspected the actual local app in a separate Brave tab with disposable accounts: panel layout beside the existing timer, Enter-to-send, incoming messages, member joins preserving the active draft, closing the panel and an unread badge. The test tab was closed and the owner's existing study tab was not changed. Mobile overlay CSS is implemented; a mobile viewport was not visually tested in this native browser pass.
- Pending: publish the new Worker and online 2.6.0-beta.3, then verify the hosted service and public files. Existing room/user storage bindings and activation keys are retained.

## Together chat hosted backend â€” 2026-12-10

- Updated the existing Worker to version e347ba94-0f89-4887-a63c-6cce607d633a with the same account/room namespaces and owner secret. Chat tables initialize alongside existing room state; no room or account migration/reset was performed.
- The extended integration test passed against the real hosted API: live host/guest messages, authenticated sender names, idempotent retries, reconnect history, throttling, separate-room isolation, revoked access, and the existing shared timer/account checks. Disposable test access codes were revoked afterward.
- Online build 2.6.0-beta.3 checks 80 public files and 15 scenes; 42 runtime modules pass static checks. Awaiting final GitHub Pages publication/HTTP source verification. Desktop UI checks used the actual local app in the owner's browser; mobile overlay is not visually verified.

## Together chat public verification â€” 2026-12-10

- Published runtime commit 984548cb4cbdd7e4a26277fa97ab0660e8d00d58. The public versioned app responds HTTP 200 with 2.6.0-beta.3 metadata.
- Compared public together-config.json, js/main.js, js/together.js, js/together-chat.js, js/together-chat-core.js and css/together-chat.css with the tested build; all match. The hosted health response confirms roomChat support. Hosted integration and actual local desktop UI checks passed as recorded above.
- Chat remains scoped to existing room memberships and uses the existing Cloudflare resources. Existing accounts, activation keys, rooms and timers were preserved. No owner credentials or real access codes were published.


## Together room chrome and sliding chat â€” 2026-12-10

- Added scene-colored Access/account status, live people count, host Invite and fullscreen header controls; Rooms now has a matching people icon and desktop dock separator. Simplified the central room controls and refined room/member styling.
- Chat is now a persistent body-level drawer with a full right-side slide on both opening and closing. Desktop layout makes space for it; smaller windows get a dimmed overlay, Escape/close handling, focus containment and reduced-motion support. Closed chat is inert and excluded from accessibility navigation. The live room no longer scrolls the workspace.
- 56 regression tests passed and 43 runtime modules/imports/assets passed static checks. In the actual local app in a separate Brave window, checked the wide desktop layout, narrow overlay and approximately 520px mobile layout, Escape, keyboard focus looping, draft restoration, Access dialog and incoming guest messages. A server timer change rerendered the room while the same chat input retained its draft. The disposable browser window was closed afterward.
- This update changes the frontend only. Existing backend namespaces, accounts, activation keys, room memberships and timer state are retained. Final web build/public verification follows below.


## Together room UI public verification â€” 2026-12-10

- Published runtime commit a3744a4cf42f6417dab68d3f71dac169c4fd091f to main. The public versioned app responds HTTP 200 with 2.6.0-beta.4 metadata.
- Verified the public configuration, main/together/chat/icons modules and both Together stylesheets exactly match the tested build after line-ending normalization. The existing hosted backend health check reports success.
- Local preview processes and the disposable browser window were closed. No backend deployment, account reset or activation-key change was needed for this frontend update.


## Stillroom motion system â€” 2026-12-10

- Added elastic travelling selections for timer modes and the dock, vertical digit reels for explicit mode/duration changes, page/panel entrances, dialog opening and dismissal, tactile button feedback, card hover movement, task disclosure reveals, toast arrival/exit, chat bubble arrival and smooth progress-ring changes.
- Ordinary clock ticks update directly. The timer retains its accurate accessible value while visual reels spin; rapid changes cancel stale reels, and the beta-unlock colon remains the same element across ticks. Matching room rerenders keep the live clock node. Duplicate HTTP/live room acknowledgements no longer restart the animation.
- All effects respect reduced motion. Existing live fullscreen behavior and the persistent chat drawer are retained. Animation never waits for a native fullscreen promise, suspends the timer or changes server time.
- 63 JavaScript regression tests passed, including seven new tests for reel sequences, normal ticks versus duration changes, interrupted animations, accessible time, reduced motion, repeated dialog dismissal, room rerenders and fixed-dock resize behavior. All 46 runtime modules/imports/assets passed static checks.
- Inspected the actual local app in a separate Brave window with disposable room data: solo mode changes, shared room mode changes, task-page navigation, dialog open/Escape dismissal, fullscreen entry/exit and the approximately 520px responsive layout with two-row dock selections. Closed the local test window afterward. These are browser/runtime checks alongside the automated timing/state tests; no production room was changed.
- Preparing the versioned online 2.6.0-beta.5 build. The backend and desktop release versions are unchanged.


## Stillroom motion public verification â€” 2026-12-11

- Published runtime commit 45d23346132802a3d60d8b0a623c5130c69b60d8 to main. GitHub Pages workflow 48677499580 completed successfully, and the public app responds HTTP 200 with 2.6.0-beta.5 metadata.
- Compared the published configuration, main/dom/search/together/chat modules, all three motion modules and the motion stylesheet with the tested build; every file matches after line-ending normalization.
- Local preview processes and the disposable Brave window were closed. Existing production accounts, rooms and timers were not changed by testing or deployment.


## Stillroom 2.6.0 Windows and extension release â€” 2026-12-11

- Bundled the latest design, motion, shared-room and chat runtime into the Windows portable app, native EXE/update payload and complete Chrome/Brave extension. Stable package versions are 2.6.0; the matching web build is 2.6.0.
- The extension declares access to the exact Together backend. Server origin handling accepts explicitly enabled, strictly formed Chrome extension origins for ordinary client routes; owner routes remain excluded. Existing configured web/desktop origins, accounts, activation and room/host permissions remain required. The integration passes extension-origin preflight, desktop authenticated reads, account admission, timer synchronization, live chat, reconnects, isolation and revoked access.
- 64 JavaScript regressions and the complete Windows Go launcher suite pass. All 46 runtime modules/imports/assets and 85-file web build checks pass.
- Installer testing used the same compiled setup logic and exact portable ZIP hash with an alternate test AppId/Start menu group and loopback download URL. It verified 89 installed files, Start menu/Apps registration, actual EXE/site health versions 2.6.0, uninstall, saved-workspace preservation and existing startup preferences. The original installed Stillroom registration was preserved. The production installer has its normal identity and version-pinned GitHub URL; it was not installed over the owner's current app.
- A separate Brave profile loaded runtime extracted from the actual extension ZIP. Only the test copy received a temporary test identity and local backend configuration. Account sign-in, live room connection, mode change to 10:00 and Enter-to-send chat worked inside chrome-extension://. The test window was closed. Released archives retain the production configuration and no manifest identity key, preserving existing unpacked-install identities.
- Audited all extension/portable/update/launcher ZIP entries against source, including complete 15-scene bundles, matching EXEs and updater hash/size. Private owner/access credentials are absent. SHA256SUMS.txt covers the five downloads. The Together beta guide is included in the extension.
- Pending: publish matching source and release assets, deploy extension-client compatibility to the existing Worker, then enable the main update feed after downloads are publicly verified.


## Corrected release 2.6.1 â€” legacy updater and Windows runtime verification, 2026-12-11

- Final native compatibility checking found that the released 2.5 updater and local server reject the newly introduced root together-config.json asset. The main update feed was still on 2.5, so no automatic clients were offered the incompatible payload. Version 2.6.0 was marked prerelease, and its existing tag/assets were retained unchanged.
- Together now reads the public configuration nested inside the existing update-config.json bootstrap. All build scripts generate that bootstrap from together-config.json through sync-together-config.ps1. Windows packages omit the unsupported standalone JSON file, preserving the old updater/server whitelist.
- Extracted the actual launcher source from tag v2.5.0 into an isolated directory and ran its stageUpdate against the real 2.6.1 ZIP. It accepted and verified the complete payload and EXE; the extracted bootstrap contained the Together API configuration. The current Go suite, 64 JavaScript tests, static module checks and versioned web checks pass.
- The corrected isolated installer downloaded its ZIP, verified 88 installed files, ran the actual 2.6.1 EXE, served the Together bootstrap and motion module, and uninstalled while preserving workspace data/startup preferences. The real installed 2.5 registration remains in place.
- Opened the actual portable 2.6.1 EXE on a separate local port/profile and signed into a disposable local beta account. The dashboard loaded and the shared room connected with enabled controls and its 10:00 server timer. The test browser was closed.
- Re-audited the final extension, portable, updater and launcher ZIPs against source; all scenes, executable hashes, bootstrap settings and update metadata match. No private owner/access credentials or test extension identity are included.
- Together backend 36de74f6-27e6-4aec-8366-5f10aad7a8d8 passed the hosted extension-origin account, activation, room/timer, chat, reconnect, isolation and revocation integration. Disposable production access codes were revoked. Existing production accounts/rooms were preserved.


## Stable release 2.6.1 public verification â€” 2026-12-11

- Published stable latest release v2.6.1 from source/tag 8dcdb0c114f7490ec81bd928578e09df504c7e45 with six assets. GitHub asset SHA-256 digests and sizes match the audited local installer, portable app, extension, launcher, update package and checksum list.
- Downloaded the production setup EXE and update ZIP anonymously and verified their checksums. Public HEAD requests verified HTTP 200 and exact sizes for the complete Windows/extension bundles, launcher and checksum file.
- Fast-forwarded main only after downloads were verified. The public raw update feed advertises 2.6.1 with the exact updater checksum and size, and GitHub reports v2.6.1 as the stable latest release. Version 2.6.0 remains a clearly marked, superseded prerelease; its tag/assets were not rewritten.
- GitHub Pages run 48862152603 succeeded. Public app metadata is 2.6.1, and its compatible bootstrap, Together loader, motion module and motion stylesheet match the tested build. The hosted backend health check accepts the configured Chrome extension transport.
- The installed owner's app was not replaced by test installations. Isolated installer tests, actual Windows/extension browser checks, the released 2.5 updater compatibility test, 64 JavaScript tests and the Windows Go suite passed as recorded above. Temporary browser windows and test processes were closed, and disposable production access codes were revoked.
