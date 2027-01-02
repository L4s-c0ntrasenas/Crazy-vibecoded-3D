# AGENTS.md — read this first

Important facts for AI agents that change this repository. Keep this file up to date when the game, the APIs or the updater change.

## Required: announce every update on Discord

Every update must send a message in English to the Discord channel `cv3d-news`, ping `@CV3D` and say what changed.

- `POST /publish` (updates function) sends it automatically. The payload must include `notes`: a string or array of short strings, in English.
- If you change the game any other way, call `POST /announce` with `{"notes": ["..."]}` and the `X-Admin` header.
- If `discord.sent` is false, fix the problem and call `/announce`. Do not publish again.

## Project

- **Crazy Vibecoded 3D** is a browser 3D sheep battle game (Three.js), mostly one big page.
- Live game: https://l4s-c0ntrasenas.github.io/Crazy-vibecoded-3D/
- Repository: `L4s-c0ntrasenas/Crazy-vibecoded-3D`, branch `main`. GitHub Pages serves `index.html` with `cache-control: max-age=600`.
- Raw main branch files (no cache): `https://raw.githubusercontent.com/L4s-c0ntrasenas/Crazy-vibecoded-3D/main/<path>`

### Files

| File | What it is |
| --- | --- |
| `index.html` | Game (~10 MB, 13 inline scripts, UI in Spanish and English). Main game code is one classic inline script wrapped in an IIFE. Global `A` holds assets (`A.sk` = skin image list, `A.mg` etc.). |
| `escuela.html` | Secondary page (tutorial/school). |
| `subir.html` | Upload page for skins and stickers. |
| `skins.json` | Uploaded skins: array of `{name, file, price}`. Optional `kills` = kills needed to unlock (reward). |
| `stickers.json` | Uploaded stickers: array of `{name, file, price}`. |
| `skins/`, `stickers/` | Image files. Uploaded skins use numeric file names, e.g. `skins/1798824288968.png`. |
| `update.json` | Updater manifest (version, sha256, history of text patches). |
| `updater-sw.js` | Service worker of the public updater (serves the locally cached `index.html`). |
| `AGENTS.md` | This file. |

## Rules for AI edits

1. **Do not rewrite `index.html` by hand.** It is 10 MB. Change it with small exact text edits (`find`/`replace`) and publish through the updater API (see below).
2. Every `find` string must match **exactly once**. Check with a script before publish.
3. **Never move built-in skin indices.** They are stored in players' `localStorage` and in the players database:
   - 0 `skins/dark-ram.jpg` (Dark ram)
   - 1 `skins/doctor-sheep.jpg`
   - 2 `skins/blue-team.jpg`
   - 3 `skins/red-team.jpg`
   - 4 `skins/green-team.jpg`
   - 5 `skins/yellow-team.jpg`
   - 6 `skins/agent-delta.jpg`
   - 7 `skins/cardboard-chicken.jpg`
   - 8 `skins/navy-gentleman.jpg`
   - 9 `skins/masked-sombrero.jpg`
   - 10 `skins/engineer.jpg`
   - 11 `skins/glitch.jpg` — special skin named `???` (`GLK`), glitch texture and trail, unlocked by an easter egg; `s.gk=(k===11)` marks it.
4. `skins.json` skins are appended after the built-ins, starting at index 12, in file order:
   12 Claude's plan, 13 Sheepriff, 14 Rudy sheep, 15 Elegant sheep, 16 Self insert uptaded, 17 Coderot sheep, 18 Jester sheep.
   If you append a new skin, all indices grow by position, so game code must find skins **by file name**, not by index. Example: Coderot sheep uses `const CRFILE='1798824288968'` and `crIs(k)` which scans `A.sk` for that name.
5. **Jester sheep** (`skins/jestersheep.png`, index 18) is reward-only: `price: 0`, `kills: 250`. The `players` API grants skin index 18 when a player reaches 250 kills (`JESTER_SKIN=18`, `JESTER_KILLS=250`). Do not sell it.
6. Skin and sticker image URLs get a cache-bust query (`?t=Date.now()`) when loaded from `skins.json` / `stickers.json`.
7. Validate inline scripts after editing (`node --check` on each extracted `<script>` block).
8. Secrets (`ADMIN`, `GITHUB_TOKEN`, service keys, Discord token) must never be put in the repo, in commands, or in chat.

## Updater (public since v6)

- `index.html` contains `<script id="ccGameUpdater">`. It holds the exact line `const UPDATER_VERSION=N;`.
- On every load the page calls `GET /latest`. If manifest `version` > `UPDATER_VERSION`, it applies the history steps (`from` → `to`) to its cached copy, checks the SHA-256, saves the result in the Cache API, and reloads. When a step is missing or the hash fails, it downloads the full `index.html` from `/file?path=index.html`.
- `updater-sw.js` (scope `./`) serves the cached local `index.html` on page navigation. Cache name `cc-game-updater-v2`. Keys: `<dir>__cc_up_base` (base copy with `X-Version` header) and `<dir>__cc_up_html` (page served to the browser). The old private cache `cc-beta-updater-v1` is deleted on activate.
- The menu has an **Updates** button (`#updBtn`). Panel ids: `updPanel`, `updMsg`, `updCheck`, `updClose`. Loader ids: `updLoad`, `updLoadT`, `updLoadS`, `updLoadF`.
- The updater only handles **text changes in `index.html`**. New separate files (maps, modes) are not supported yet.

### `update.json` format

```json
{
  "version": 6,
  "updated": "2027-01-02T00:00:00.000Z",
  "html": "index.html",
  "sha256": "<sha256 of index.html>",
  "history": [
    { "from": 5, "to": 6, "replaces": [ { "find": "...", "replace": "..." } ] }
  ]
}
```

- History keeps the last 199 steps. Every step must chain: `to` of one step = `from` of the next. Older clients replay all steps from their version.
- Each patch object in `replaces` is `{find, replace}`; `find` must occur exactly once in the text at that point.
- The version step `const UPDATER_VERSION=V;` → `const UPDATER_VERSION=V+1;` is added by the server automatically.

### Publish a game update

API base: `https://jwnhdaqkgspxgycikdfq.supabase.co/functions/v1/updates`

```bash
curl -s -X POST \
  -H "X-Admin: $ADMIN_KEY" -H "Content-Type: application/json" \
  --data-binary @payload.json \
  https://jwnhdaqkgspxgycikdfq.supabase.co/functions/v1/updates/publish
```

`payload.json`: `{ "message": "Short title", "notes": ["What changed, in English"], "changes": [ { "find": "...", "replace": "..." } ] }`

What `/publish` does:
1. Reads `update.json` and `index.html`; stops with 409 if `index.html` SHA-256 does not match the manifest.
2. Applies your changes in order (each `find` must exist exactly once), then changes `const UPDATER_VERSION=V;` to `V+1`.
3. Appends `{from: V, to: V+1, replaces: [...]}` to `history`, writes `update.json`, commits both files to GitHub `main`.
4. Returns `{ok, version, sha256, replaces, message}`.

Limits: 1 to 30 changes, max 50,000 chars per string, max 300,000 chars total.

**Replacing a whole block (for example the updater script):** put the old text as `find` and the new text as `replace`. The new text must still contain `const UPDATER_VERSION=V;` (the old number), because the server bumps it to `V+1`. There must be exactly one occurrence.

### Other admin routes (header `X-Admin: <ADMIN>`)

- `GET /latest` — public, returns `update.json`.
- `GET /file?path=...` — public, returns a repo file, header `X-Sha256`.
- `GET /files` — admin, list of repo files.
- `POST /put?path=...&message=...` — admin, raw text body writes a repo file other than `index.html` / `update.json`. Use it for `updater-sw.js`, `AGENTS.md`, `skins.json`, etc.
- `DELETE /put?path=...` — admin, deletes a repo file other than `index.html` / `update.json`. Use it to remove temporary files.

### Checks after a publish

- `curl -s .../updates/latest` shows the new version.
- `curl -s https://raw.githubusercontent.com/.../main/index.html | sha256sum` must equal the manifest `sha256`.
- Extract each `<script>` and run `node --check`.

## Supabase backend

- Project ref: `jwnhdaqkgspxgycikdfq`. API base: `https://jwnhdaqkgspxgycikdfq.supabase.co/functions/v1/<slug>`.
- Inside Discord Activities (`*.discordsays.com`) the game uses `location.origin + '/supabase/functions/v1/<slug>'` instead.

| Function | Role |
| --- | --- |
| `updates` | Game updater (routes above). `verify_jwt: false`. Public: `/latest`, `/file`. Admin: `/files`, `/publish`, `/put`. |
| `players` | Player stats API (table `game_players`): save/read stats, rename, grants Jester skin at 250 kills. |
| `discord` | Discord bot (interactions endpoint). |
| `skins` | Upload API used by `subir.html` (skins and stickers). |
| `hyper-api` | Helper API used by the game/site. |
| `ghpatch`, `ghpatch5` | Old temporary helpers; do not use for new work. |

- Secrets: `ADMIN` (admin key; sent as `X-Admin`), `GITHUB_TOKEN` (repo write), built-in `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`.
- Game local storage keys: `cc_own` (owned skins), `cc_eq` (equipped skin), `cc_ownS`, `cc_slots`, `cc_coins`, `cc_pid`, `cc_username`, `cc_time`, `cc_st`, `cc_q`, `cc_ach`, `cc_inf` / `cc_free` (creator debug only).
- Player ID is shown under the name box (`#ccPid`). Stats are sent by `<script id="ccStatsApi">`.

## Discord bot (`discord` function)

- Admin Discord ID `1083127946757283950` only for `/list` and `/name`. `/player` and `/players` are public.
- All commands, options, descriptions, replies and buttons are in **English**.
- `/upload` requires a price; replies are ephemeral.
- `/list` keeps the `vista` select menu to switch between pending and approved views.
- Bot app ID: `1581353181630177324`.

## Open request (not implemented)

"Use a public Supabase Storage bucket for the stats file. Make a function that asks the players API every 10 seconds and writes `stats/players.json` with cacheControl 0 and upsert, and make `/jugador` read that file by name." (`/jugador` is the old name of the `/player` command.)

## Local testing tips

- Serve `index.html`, `skins.json` and the used `skins/*` files from a local HTTP server; the game needs a secure context for the service worker (localhost works).
- Menu is ready when `#menu[data-ready="1"]`. Start a match by dispatching `pointerup` on a `.lb` level button, then click `#go`.
- Start-up errors can be read in `window.__creatorDebugLogs`.
- Username `Los_equisde` enables creator debug tools (for example `#dbgInf`, infinite coins).
- To test a skin: set `localStorage.cc_own='[17]'` and `localStorage.cc_eq='17'` before load (Coderot sheep).
- Port 3000 is free by default in the cloud workspace; kill local test servers when done.
