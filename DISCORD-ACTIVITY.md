# Stillroom Together in Discord

The Windows presence and embedded Activity use application `1584285450447622186`. The regular website, Windows launcher and extension still require beta access for Together. A Discord account only works in the Activity that the user joined.

## Configure the app

1. Open [Stillroom in the Discord Developer Portal](https://discord.com/developers/applications/1584285450447622186/information). Upload [the Pip icon](icon-128.png) under General Information.
2. Under OAuth2, add `https://127.0.0.1` as the Activity placeholder redirect. Joining uses only `identify`. Use Discord’s built-in invite picker. Stillroom never requests the friend list.
3. Under Activities, add the URL mappings below. Keep the paths in the targets. Enable Activities and keep the default launch command. Start with a private test in a voice channel.

| Prefix | Target |
| --- | --- |
| `/api/discord` | `stillroom-together.stillroom-together-server.workers.dev/api/discord` |
| `/` | `stillroom.nullstudio.org/app` |

## Prepare the servers

Start in the **stillroom** repository folder containing this guide. If you have both `pomodoro\together-server` and `pomodoro\stillroom\together-server`, only the second contains the Discord Worker. Use it for testing, secrets and deployment.

Use the **same application** for both secrets. Enter them only at the private Wrangler prompts. Never add credentials to the website, repository or chat. Coordinate any token reset with existing bot deployments.

```powershell
npm ci
./scripts/build-web.ps1 -SkipVideos
node scripts/check-web.mjs
Set-Location together-server
if (!(Test-Path .\test\discord.mjs)) { throw 'Open the together-server folder inside stillroom.' }
npm ci
npm run test:discord
npx wrangler secret put DISCORD_CLIENT_SECRET
npx wrangler secret put DISCORD_BOT_TOKEN
npm run deploy
Set-Location ..
```

Publish the updated `docs` directory through the existing Stillroom Cloudflare Pages project. Test the deployed version before enabling broader Discord distribution. The Activity needs both the web bundle and Worker.

## Test with a friend

Launch Stillroom from Discord, wait for automatic room entry, then select **Invite**. Use a second authorized tester until the app is available more broadly. Start the timer, open the trophy on the left and switch to Modules. Return using the room timer. Leave as host and check that the remaining participant can control the timer. Open a separate Activity and check that its timer is separate. The ordinary website should still ask for beta access.

## Data and access

- The server verifies the OAuth application and checks the Discord instance roster before issuing a room session. It rechecks membership during requests and broadcasts with a 30-second roster cache.
- The account database stores the Discord ID, display name and a random Stillroom ID. It saves no Discord access or refresh token. The room session expires after 12 hours. Leaving revokes that session on a successful request.
- Room members see display names and a shared timer. Use Discord for voice and text. Activity rooms reject Stillroom chat requests and omit chat history. An idle room is deleted on its cleanup alarm when empty and without a countdown. Notes, tasks and study history stay in browser storage. Discord and the regular site have separate storage.
- Discord room access cannot create beta invites or access beta rooms. Joining needs no microphone access, message history, friend list or email scope.

See Discord’s [Activity setup](https://docs.discord.com/developers/activities/building-an-activity) and [multiplayer verification guide](https://docs.discord.com/developers/activities/development-guides/multiplayer-experience).


## Weekly leaderboard

Select **Leaderboard** in a server room, then **Join this week’s board**. Everyone in this server’s Activity can see the top 50 participants. Ranking uses the server ID returned by Discord, the shared focus timer or stopwatch, and a connected room socket. Time is sampled about every 30 seconds. Disconnects and rapid timer changes can lose partial intervals. The board resets Monday at 00:00 UTC and expired entries are cleared on the next account cleanup. Removing your score deletes the entry immediately. Private calls have no leaderboard.

Test in two servers to verify isolation. Test native invitations with two accounts. Community links use Discord’s external link prompt and send no friend or leaderboard data.

## Before public launch

- In together-server run `npm run test:discord` for isolated and legacy board storage, then `npm run test:load` for ten local rooms of twenty simulated participants. Discord responses are mocked. Production switches to separate server boards at the UTC week boundary on 21 December 2026.
- In Discord check desktop and mobile invites, reconnect, vote totals, Pip colors, host transfer, opt-in room sounds and weekly Stats. Use Data on a disposable account to export, then confirm deletion across two servers. The private beta outside Discord remains separate.
- Watch Worker errors, request durations, sampled connection counts and Durable Object usage in Cloudflare. Review usage limits before increasing exposure. Samples are not a live user count.
- Owner checklist at https://discord.com/developers/applications/1584285450447622186/information. Use https://stillroom.nullstudio.org/privacy/ and https://stillroom.nullstudio.org/terms/ and contact@nullstudio.org. Complete verification and enable Discovery once eligible.
