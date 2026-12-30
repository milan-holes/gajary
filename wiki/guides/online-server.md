---
title: "Online server, step by step"
type: guide
summary: "How to switch on playing with others: a server in Docker with https, the game on Vercel connected to it, a check, updates, backup and what to do when it fails."
updated: 2026-12-30
tracks: [Dockerfile, .dockerignore, deploy/*]
---

# Online server, step by step

What the online part does and stores is on [Online play](../architecture/online.md). This page is only about getting it to run.

## The picture

The game (<https://gajary.vercel.app>) is plain files on Vercel. Playing with others needs a second thing: **one small server that runs all the time**, over
which the browsers talk to each other. Vercel's functions do not fit: they end after a time limit, while this server keeps the players in memory and their list
in a file. Everything the server needs is in the `Dockerfile`; `deploy/` adds https.

    browser --> gajary.vercel.app        the game (files)
    browser --> online.example.com       Caddy (https) --> server (port 8080) --> volume "players"

The server also serves the game itself, so `https://online.example.com` alone is a complete game too.

**You need:** a Linux machine with a public address (the smallest VPS will do: the server used 24 MB of memory with nobody playing, measured 2026-12-29; for
building the image take 2 GB, **estimated**), and a name that points to it. Without a domain of your own, a free one such as those of DuckDNS works.
A name under `vercel.app` cannot be used.

## A. Try it on your own computer first (5 minutes)

With [Docker](https://docs.docker.com/get-started/get-docker/) installed, in the folder of the project:

```bash
docker build -t gajary .
docker run --rm -p 8080:8080 -v gajary-players:/data gajary
```

Open <http://localhost:8080> in two different browsers, or one normal and one private window. Choose "Online s ostatnými" in both and play. Stop with Ctrl+C.

## B. The server

1. **Rent a machine** with Ubuntu 24.04 and note its IP address. Open the ports 22, 80 and 443 in the firewall of the provider, nothing else.
2. **Point the name to it:** at your domain provider add an `A` record, for example `online` with the IP address. Wait until `ping online.example.com` shows that address.
3. **Log in and install Docker:**
   ```bash
   ssh root@IP_ADDRESS
   curl -fsSL https://get.docker.com | sh
   ```
4. **Get the project:**
   ```bash
   git clone https://github.com/milan-holes/gajary.git /srv/gajary
   cd /srv/gajary/deploy
   cp .env.example .env
   openssl rand -hex 24      # prints a key for step 5
   nano .env
   ```
5. **Fill in `.env`:** `DOMAIN` (your name, without `https://`), `ONLINE_ADMIN_KEY` (the key just printed) and `ONLINE_ORIGINS` (stays `https://gajary.vercel.app`). Never commit this file.
6. **Start:**
   ```bash
   docker compose up -d --build
   docker compose ps         # after half a minute "game" says (healthy)
   ```
7. **Check:** open `https://online.example.com/online/stats`. It answers `{"online":0,"players":0,"peak":0}`.

It starts again by itself after a crash or a restart of the machine.

## C. Connect the game on Vercel

1. Vercel, project of the game, **Settings, Environment Variables**. Add for *Production*:

   | Name | Value |
   |---|---|
   | `VITE_SERVER_URL` | `https://online.example.com` |

   That one address is enough: it also switches online play on. Without it the game looks for the server at its own address.

2. **Deploy again.** These values are written into the game while it is built, so the old build does not know them. Every deploy is a [release](releasing.md).
3. Open the game on two devices. The start screen now offers "Online s ostatnými" with the number of players.

To switch it off again, remove `VITE_SERVER_URL` and deploy, or keep it and set `VITE_ONLINE` to `off`.

Reports with pictures and the league table are asked for at the new address first. If that server has no `GITHUB_REPORT_TOKEN`, the function on Vercel goes on making the issues, so the
token may stay where it is.

## Hostinger

Take a **VPS** (KVM) and follow step B; the smallest with 2 GB of memory or more is enough. Hostinger's web and cloud plans do run Node.js apps, but
[they accept no incoming WebSocket connections](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/), and online play is nothing else (search result of
2026-12-30; the page itself could not be opened from here). Differences to step B:

- Choose the plain Ubuntu 24.04 image, or the one with Docker, which saves the installation in step 3.
- hPanel, VPS, has a firewall of its own and a terminal in the browser: open 22, 80 and 443 there.
- If the domain is at Hostinger too, the `A` record of step 2 is under Domains, DNS.

**Not** tried on a real Hostinger machine; the names in hPanel are from memory.

## Other hosts for containers

Any service that builds a `Dockerfile` works in place of step B. Caddy and `deploy/compose.yaml` are not needed then, the service does https. Set:

- the variables `ONLINE_ADMIN_KEY`, `ONLINE_ORIGINS=https://gajary.vercel.app` and `ONLINE_PROXY=1`; the port is 8080, or whatever the service says in `PORT`,
- a **permanent disk at `/data`**, or names, bans and visits are lost at each restart (the image hands a disk owned by root over to its own user),
- health check `/online/stats`,
- exactly **one** instance: two would be two separate worlds.

Free plans often sleep and have no disk. Render's free one, for example, sleeps after 15 minutes without traffic, needs about a minute to wake and
[has no disk](https://render.com/docs/free) (read 2026-12-29).

## Running it

All in `/srv/gajary/deploy`:

| What | Command |
|---|---|
| New version | `git pull && docker compose up -d --build` (players are cut off for a moment and come back by themselves) |
| What it says | `docker compose logs -f game` |
| Who has played | `docker compose exec game npm run players` |
| Kick, ban, delete | `docker compose exec game npm run players -- kick 1234` |
| Backup | `docker compose exec -T game tar -C /data -cz . > players.tgz` |
| Stop | `docker compose down` (**not** with `-v`: that deletes the players) |

After a change of the protocol (`PROTOCOL` in `src/online/protocol.ts`) update the server and the game together.
The backup holds names with times, which are personal data: keep it private and do not commit it.

## When it does not work

| What you see | Why |
|---|---|
| No "Online s ostatnými" on the start screen | The game was built without `VITE_SERVER_URL` (or `VITE_ONLINE=on` when server and game share an address), or not deployed since |
| The choice is there, but no connection; the console says 403 | `ONLINE_ORIGINS` does not hold exactly the address in the browser: with `https://`, without a slash at the end. Several with commas |
| The browser warns about the certificate | The name does not point to the machine yet, or port 80 or 443 is closed: `docker compose logs caddy` |
| `/online/stats` answers 502 | The server is not running: `docker compose logs game` |
| 429 after a few players | `ONLINE_PROXY=1` is missing, so all seem to come from one address (at most 12) |
| `npm run players` says 401 | The key is shorter than 16 characters or not the one of the server |
| Building stops with "Killed" | Too little memory: a machine with 2 GB |

## What was tried

On 2026-12-29 with real containers: build, start behind Caddy with a certificate of its own, two browsers seeing each other both on the server's address and with the
game on another one, a foreign address refused with 403, players still there after a restart, a disk owned by root. **Not** tried: a rented machine, a public certificate and Vercel's settings.
