# Live source preview

From the project folder, run:

```powershell
python scripts/serve-preview.py --open
```

Open **http://127.0.0.1:8000/**. Keep that address for future edits and refresh to see changes. The server reads the source files directly and disables browser caching. No EXE build is needed. Stop the server with Ctrl+C. Choose another port with `--port 8001` if needed.

This is local HTTP on your computer, not an internet broadcast or an HTTPS deployment. It serves only public app assets, without directory listings or private development files.

Browser storage belongs to this address. Use Backup to copy your existing notes and tasks from the Windows app or another preview address if wanted. Keep using port 8000 to retain this preview's workspace.

On Windows, the preview automatically starts an isolated, hidden music helper from an existing preview build in `dist/`. This connects yt-dlp search, queue, favorites, mini-player and audio streaming to the same Python URL. You do not need to open the EXE window or rebuild it for UI changes. The helper uses the existing bundled yt-dlp and installed media tools; it does not download tools.

Only music routes are forwarded. Your preview workspace stays in the browser, separate from the installed app's recovery files. Stopping the Python server with Ctrl+C also stops its helper. Use `--no-music` for a static preview. Tray controls and Discord RPC remain Windows app features.

## Pip study assistant

Click the peach ghost in the dock or sidebar to open Pip’s full workspace. Chat opens first. Agenda shows study blocks, dated tasks, deadlines, exams and reminders you create with + Reminder. My plan suggests up to three things to work on using the local schedule and unfinished tasks. Focus starts your current timer length.

Right-click the little walking Pip to chat beside him without leaving the timer. With keyboard focus on Pip, Shift+F10 opens the same speech bubble. Press Enter to send, Escape to close, or the expand arrow to see the full conversation. Left-click still pets Pip, and dragging carries him around. If he’s hiding, check **Settings → Let Pip wander** and make sure the timer is idle.

Keep the preview open. Pip checks every ten seconds and when your data changes. It waits during focus sessions, shared rooms, and immersive mode. In Settings you can adjust lead times, preview an alert or enable desktop notifications while the tab is hidden. Your browser may delay background checks. Custom reminders and alert preferences stay in this browser at this preview address and are separate from workspace backups.

### AI plan and Chat

Open Pip and choose **Chat** or **AI plan**. Pick Gemini (Google AI Studio) or Groq Cloud, paste your own key in the password field and choose **Use key**. Both features share that key by default. Select **Separate key** in Chat to use a different key or provider for conversations. Switching back restores the other conversation.

In Chat, Enter sends and Shift+Enter adds a line. Each request includes your new message, up to six previous exchanges from that conversation and Pip’s instructions. Chat has no automatic access to your workspace. In AI plan, review the suggested study text before sending it. The Windows app or local Python helper forwards the request to your selected provider. Provider charges and data policies may apply.

Keys and conversations stay in this tab’s memory until you refresh or close it. **New chat** clears the active conversation. **Forget key** clears the selected key and its conversation, including the shared conversation if you forget the shared key. Neither action deletes data already sent to the provider. The agenda, reminders and local recommendations work without a key.

