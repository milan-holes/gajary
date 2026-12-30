# GTA: Gajary

An open-world browser game set in the real village of Gajary in Slovakia. The aim is a 1:1 copy: streets, buildings, fences and
trees come from open map data, lidar and the cadastre, not from imagination. What is measured and what is still a guess is listed in
[Real or guessed](wiki/reality-status.md).

Built with Three.js, TypeScript and Vite. The game runs entirely in the browser; a small Node server is needed only for playing with others.

**In the game**

- 15 named streets, about 3,760 buildings, and places you can enter, such as the school, the culture house and the Matelko pub
- Cars, motorbikes, bicycles, scooters, and the bus line 260
- Missions, a football match, a tractor race, a drinking contest, fishing, swimming, fights and police
- Slovak and English, keyboard and mouse or touch
- Can be installed as an app and played offline
- Optional online play (switched off by default)

## Quick start

You need **Node.js 22.13 or newer**.

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. No configuration is needed. The development server also listens on your local network, so you can try the game on a phone.

### Controls

| Key | Action |
|---|---|
| W A S D or arrows, mouse | Move, look around |
| Space | Jump, climb over walls and fences |
| F or E | Get in and out, use, fish |
| Q or left mouse button, L or right mouse button | Punch, kick |
| C | Change the view (first person is the second one) |
| N, K, X | Start, skip, stop a mission |
| Tab, O | Map, settings |

The full list is in [Interface, touch and languages](wiki/architecture/interface.md#keys).

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 5173, online part included |
| `npm run typecheck` | TypeScript for the game, tests, service worker and server |
| `npm run lint` | ESLint |
| `npm test` | Unit tests, without a browser |
| `npm run test:browser` | Plays the real game in headless Chromium |
| `npm run check` | All four checks above |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serves `dist/` on port 4173, without the online part |
| `npm start` | Serves `dist/` with the online part on port 8080 |
| `npm run players` | Administration of online players |
| `npm run release` | Makes a new version from `changelog.json` |

The browser tests need Chromium once: `npx playwright install chromium`. Do not run them at the same time as the unit tests.

### Project layout

| Path | Contents |
|---|---|
| `src/` | The game: `world/`, `entities/`, `gameplay/`, `online/`, `ui/`, `audio/` |
| `server/` | Web server, online play, player administration |
| `Dockerfile`, `deploy/` | Container with the game and the server; https with Caddy |
| `pwa/` | Service worker and the Vite plugin for offline play |
| `public/data/gajary-map.json` | The compiled village; generated, never edit it by hand |
| `scripts/` | Map data, the Python scripts that compile it, and the release script |
| `tests/` | `unit/` and `browser/` |
| `wiki/` | How everything works and why; start with the [overview](wiki/overview.md) |

### Rebuilding the map

Needed only after a change to the map data or the builder. Requires [uv](https://docs.astral.sh/uv/).

```bash
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

If a house, fence or street is wrong, see [Correcting the map](wiki/guides/correcting-the-map.md).

### Contributing

Rules for code, commits (Conventional Commits) and the wiki are in [AGENTS.md](AGENTS.md); they apply to people and to AI assistants.
Every change a player can notice also needs an entry under `next` in `changelog.json`, in Slovak and English.
Bugs and ideas: [GitHub issues](https://github.com/milan-holes/gajary/issues).

## Configuration

Everything is optional. To change something, copy the example and edit the copy:

```bash
cp .env.example .env.local
```

| File | In git | Read by |
|---|---|---|
| `.env.local` | no | `npm run dev`, `npm run build`, `npm start`, `npm run players` |
| `.env` | no | `npm run dev` and `npm run build` only, **not** `npm start` |
| `.env.production` | yes | `npm run build`; holds the project's Google Analytics id |
| `.env.production.local` | no | `npm run build`; overrides all of the above |

### Game (`VITE_…`)

These are written into the JavaScript **at build time**. Changing one means building again, and every visitor can read them, so never put a secret here.

| Variable | Default | Meaning |
|---|---|---|
| `VITE_SERVER_URL` | same address as the game | Address of the server if it runs elsewhere, e.g. `https://online.example.com`: online play, reports and the league table. Switches online play on |
| `VITE_ONLINE` | on with `VITE_SERVER_URL`, else off | `on` shows online play in the game, `off` hides it |
| `VITE_ONLINE_URL` | `VITE_SERVER_URL` | Another address for online play alone. `off` disables it |
| `VITE_GOOGLE_MAPS_API_KEY` | none | Key for the live Street View panel (Maps Embed API). Restrict it to your domain in the Google Cloud console |
| `VITE_GA_ID` | set in `.env.production` | Google Analytics 4 measurement id. Loaded only for visitors who agree. Visits as such are counted without cookies by Vercel Web Analytics, once you enable it in the Vercel project |

> **Running your own copy?** Put your own id, or an empty `VITE_GA_ID=`, into `.env.production.local`. Otherwise your visitors are counted in this project's analytics.

### Server

Read when the server starts, from `.env.local` or from the real environment, which wins. Restart the server after a change.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Port of `npm start` |
| `GAME_DIST` | `dist` | Folder with the built game |
| `ONLINE_ADMIN_KEY` | none | Key for `npm run players`, at least 16 characters: `openssl rand -hex 24`. Without it there is no administration |
| `ONLINE_ORIGINS` | none | Addresses of the game if it is hosted elsewhere, separated by commas: `https://game.example.com`, without a slash at the end |
| `ONLINE_PROXY` | off | `1` behind a reverse proxy, and only there: the visitor's address is then taken from `X-Forwarded-For` |
| `ONLINE_MAX` | `60` | Most players at the same time |
| `ONLINE_DATA` | `server/data` | Folder for the player records |
| `ONLINE_SERVER` | `http://localhost:8080` | For `npm run players` only: which server to manage |

## Production build

```bash
npm ci
npm run build
```

The result in `dist/` is about 4 MB of plain files. There are two ways to host it.

### Files only, without online play

Upload `dist/` to any static hosting. Three conditions:

- The game must be at the root of a domain, not in a subfolder.
- Use **https**. Without it the game cannot be installed or played offline.
- A missing file must answer 404, not the start page. Otherwise updates of the installed game are refused.

### With the Node server

Build with `VITE_ONLINE=on`, then:

```bash
npm start
```

This serves the game and online play on one port. To run it on a machine without the development tools, copy only these and run
`npm ci --omit=dev` there:

```
dist/  server/  api/  src/names.ts  src/online/protocol.ts  package.json  package-lock.json  .env.local
```

Leave out your local `server/data/`; it holds the player records of your development server.

### With Docker

The `Dockerfile` builds the game with online play and the server into one image, for any host that runs containers:

```bash
docker build -t gajary .
docker run -d --name gajary --restart unless-stopped -p 8080:8080 -v gajary-players:/data -e ONLINE_ADMIN_KEY=... gajary
```

`deploy/compose.yaml` adds Caddy, which gets the https certificate by itself. Every step from an empty machine to the first player, also for the game on
Vercel: [Online server](wiki/guides/online-server.md).

If the game stays on static hosting (Vercel) and only the server runs elsewhere, build with `VITE_SERVER_URL` and set `ONLINE_ORIGINS` on the server to the address of the game.

### Releasing

Every deploy is a release with a changelog, which the game also shows to players.

```bash
npm run check
npm run release -- --dry-run   # shows the next version and its notes
npm run release                # raises the version, writes CHANGELOG.md
npm run build                  # then deploy
```

`npm run release` prints the commands for the commit, tag and GitHub release but does not run them. More in [Releasing](wiki/guides/releasing.md).

## Running the server

### Behind a reverse proxy

A page on https needs the online part on https too, which is easiest with a proxy in front. Set `ONLINE_PROXY=1` and pass on the host and the
WebSocket upgrade. Example for the `server` block in nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

Without the `Host` line the server refuses players with 403, because the page seems to come from another address. Block port 8080 from outside, so that nobody can go around the proxy.

### As a service

Example for systemd, `/etc/systemd/system/gajary.service`; adjust the path and the user:

```ini
[Unit]
Description=GTA: Gajary
After=network.target

[Service]
WorkingDirectory=/srv/gajary
ExecStart=/usr/bin/npm start
User=gajary
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

The user needs write access to `server/data/`, or to the folder in `ONLINE_DATA`.

### Is it running?

`GET /online/stats` answers without a key, for example `{"online":0,"players":0,"peak":0}`: players now, players on record, and the most at once since the start.

### Managing players

Needs `ONLINE_ADMIN_KEY` in `.env.local`, the same as on the server.

```bash
npm run players                        # who has played, and who is online
npm run players -- kick 1234
npm run players -- ban 1234            # and unban
npm run players -- rename 1234 New name
npm run players -- delete 1234         # removes the player and their logins
```

A ban applies to the browser: with a new browser profile the same person can return.

### Player data

The server keeps `players.json` (name, character, visits, minutes played) and `logins.jsonl` (every login and logout). It stores no e-mail, IP address or position.
Players can delete their own record in the settings. Records not used for 365 days are removed when the server starts; bans are kept.

Names with times are still personal data, and whoever runs a server is responsible for them. Back up the folder if you want to keep it, and never commit it.

### Limits

12 connections per IP address and 60 messages a second per player. Sixty players at once is the default maximum but has not been load-tested. The server believes each
browser about its own position, so a modified client can cheat. More in [Online play](wiki/architecture/online.md).

## Map data and credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- [Microsoft building footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)
- Buildings: LLS: ÚGKK SR, via [Freemap Slovakia](https://www.freemap.sk/) (CC BY)
- Ortofotomozaika SR: GKÚ, NLC
- Plot boundaries: ÚGKK SR (CC BY 4.0)
- Aerial photo of the ground: Esri World Imagery
- Fonts: Bebas Neue, Inter and Oswald (SIL Open Font License, texts in `src/fonts/`)

The credits on the start screen are a condition of these licences and must stay in every copy. The repository has no licence file for the code yet.
