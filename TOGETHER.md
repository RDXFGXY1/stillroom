# Stillroom Together — private beta

Together adds accounts and shared study rooms to the existing Stillroom interface. Solo tasks, notes, modules, planner and history stay local. Together stores only account and room information; it does not upload your local workspace.

Together is included in the website, Windows app and Chrome/Brave extension. The extension asks for access only to the Stillroom Together backend in addition to its existing hosts; no account is needed for solo study. Beta admission, activation and room membership still apply.

## Hidden entrance

1. On the solo timer, click **stillroom seven times within five seconds**.
2. Within ten seconds choose **Long break → Focus → Short break → Focus**.
3. Within fifteen seconds, hold the timer's **colon for three seconds**. Release early to cancel. Keyboard alternative: hold **Alt+Enter** for three seconds after step 2.
4. Enter your private beta invitation code, create an account, then toggle **I have an activation key** and activate it. Existing members can sign in instead.

The secret entrance is a discovery puzzle. The server enforces beta admission, authenticated sessions, activation, room membership and host permissions. Direct room invites go to the account/access flow without requiring the puzzle. An invitation does not bypass activation.

Passwords must contain at least 12 characters and cannot exceed 72 UTF-8 bytes. Accounts use usernames, not email addresses. Password recovery is handled by the beta owner. Sessions last twelve hours and are kept in this tab's session storage. Sign out to end the session.

## Rooms

Create a room with a 25/5 or 50/10 plan, then choose **Invite** and copy its link. Every participant needs an activated account. The host can start, pause, reset, switch modes and choose the plan. Guests follow the same timer. The people button shows room members and who is connected.

Room time comes from the server. Browsers count down locally using the authoritative end timestamp; the server does not send a message every second. Room state survives disconnects, refreshing and server restarts. Controls are disabled while reconnecting. Stopwatches, focus sessions and breaks are synchronized independently of your solo timer.

Switching to Modules, Planner, Notes or another workspace keeps you connected. Select the room name and shared time in the header to return. The host can change the shared plan between 25/5 and 50/10. Select the avatars to see who is online.

**Leave room** disconnects this tab and keeps the room in your list. Choose **Join room** to return without a new invitation. Switching rooms, signing out or closing the tab also ends your current connection.

Invite links expire after seven days. Opening **Invite** generates a replacement link and invalidates the previous one. Already joined members retain membership. Beta limits are thirty rooms per account, thirty members per room and ninety simultaneous connections per room. These are application limits, not a promise that every workload fits the hosting quota.

## Room chat

In a study room choose the **Chat** tab on the right edge to open a conversation alongside the timer. All activated room members can send messages. **Enter** sends; **Shift+Enter** inserts a new line. Close the panel to focus; its button shows unread messages. Drafts stay in this tab while you change modes or friends join. Signing out clears local chat state.

Each room keeps its latest **100 messages** in its own SQLite database, including names and timestamps. New or returning room members can read that recent history. Older messages are automatically removed. Messages support plain text and emoji, up to **500 characters**, with a limit of five new messages per person every ten seconds. Chat has the same membership and activation checks as the room and is delivered through the existing live connection. It does not upload your solo tasks, notes or files.

## Deploy on Cloudflare Free

The backend uses Workers and **SQLite-backed Durable Objects** for both the account database and rooms. It needs no D1, R2, paid mail provider or separate server. Keep the Cloudflare account on the Free plan; its usage quotas still apply. Password hashing runs in the accounts Durable Object, not the short CPU budget of the routing Worker. WebSockets use the hibernation API so idle rooms do not keep a process running.

The hosted beta API is `https://stillroom-together.stillroom-together-server.workers.dev`. The online build uses `webVersion` in `together-config.json` to invalidate older cached modules independently of the stable Windows/extension release.

From `together-server/`:

```powershell
npm ci
npx wrangler login
```

Review `wrangler.jsonc`. `ALLOWED_ORIGINS` must list the exact frontend origins permitted to connect. GitHub Pages and the standard Windows localhost addresses are included. For an extension, add its actual `chrome-extension://EXTENSION_ID` origin after installing it. Never use a wildcard. To use a different Windows port or your own domain, add that exact origin too.

Create a random owner token in your password manager, then save it as a Cloudflare secret:

```powershell
npx wrangler secret put ADMIN_TOKEN
npm run deploy
```

The owner token authorizes key issuance and account recovery. Never put it in the frontend, an invite link, GitHub, screenshots or chat. `.dev.vars` is local-only and must not be uploaded. The app contains no default production owner token or usable production invitation/activation keys.

Copy the deployed HTTPS Worker origin into the root `together-config.json`:

```json
{
  "apiBase": "https://stillroom-together.YOUR-SUBDOMAIN.workers.dev",
  "webUrl": "https://rdxfgxy1.github.io/stillroom/app/"
}
```

Rebuild the online frontend with `powershell -File scripts/build-web.ps1 -SkipVideos`. For GitHub Pages, publish the updated `docs/app/` together with the root source. Bump the release version before a public update so versioned JS/CSS URLs invalidate cached modules. Rebuild extension/Windows packages when distributing the same changes there.

## Issue beta codes and activation keys

On the configured owner machine, the ignored `together-server/.owner.json` holds the private owner credential. From the repository root use:

```powershell
powershell -File scripts/together-owner.ps1 key beta 1 30
powershell -File scripts/together-owner.ps1 key activation 1 30
```

Your initial single-use codes are in the ignored `together-server/.beta-access.json`, kept separately from the owner credential. Do not upload either file. A new owner machine can install a fresh owner credential from `together-server/` using `node scripts/provision-owner.mjs https://YOUR-WORKER.workers.dev` after authenticating Wrangler; this rotates the production owner secret, so keep the generated `.owner.json` private.

In a private owner terminal set `TOGETHER_API_URL` to the Worker origin and `TOGETHER_ADMIN_TOKEN` to your secret. These are terminal environment variables, not repository files.

```powershell
npm run admin -- key beta 1 30
npm run admin -- key activation 1 30
```

Each command returns a key once and a non-secret key ID for revocation. Give a tester one beta code and one activation key privately. `1 30` means one redemption, available for thirty days. You can issue a shared batch code with up to one hundred redemptions. Activation belongs to the account after redemption and lasts until revoked; the key's expiry is its redemption deadline.

```powershell
npm run admin -- revoke KEY_ID
npm run admin -- reset-password USERNAME
```

Resetting a password invalidates that account's sessions. The recovery password prompt is visible in the private terminal. Revocation blocks room access and host controls, and connected sockets are rechecked before further room broadcasts. Keys and session tokens are stored as hashes; account passwords use bcrypt at cost twelve.

## Local development and validation

Create `together-server/.dev.vars` locally with `ADMIN_TOKEN="a-random-test-only-value"`. Start the backend and frontend in separate terminals:

```powershell
# together-server/
npm run dev

# repository root
node scripts/serve-together.mjs
```

Open `http://127.0.0.1:4195/?together-api=http://127.0.0.1:8787`. The API override is accepted only on localhost and only for a localhost backend. The preview server serves frontend assets only; backend source, database files, secrets and Git metadata are not served.

```powershell
# repository root
npm test
npm run check

# together-server/ with wrangler dev running and a fresh local database
npm run test:integration
npx wrangler deploy --dry-run
```

The integration test uses disposable accounts and verifies beta/activation gates, login, membership, host-only controls, two independent WebSocket clients, matching deadlines, stale control versions, CORS, invite replacement, key revocation and logout. Local tests do not verify a real Cloudflare deployment or guarantee its latency/usage allowance.

Cloudflare references: [Free Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [Durable Object limits](https://developers.cloudflare.com/durable-objects/platform/limits/).
