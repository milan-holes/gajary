# The game and its online part in one image. How to use it: wiki/guides/online-server.md
FROM node:22-alpine AS build
WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Written into the game while it is built, and readable by every visitor: no secrets here.
# What is not passed on stays as it is in .env.production.
ARG VITE_ONLINE=on
ARG VITE_SERVER_URL
ARG VITE_ONLINE_URL
ARG VITE_GOOGLE_MAPS_API_KEY
ARG VITE_GA_ID
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 ONLINE_DATA=/data NPM_CONFIG_UPDATE_NOTIFIER=false
COPY package.json ./
# The only package the server needs; it has no dependencies of its own
COPY --from=build /app/node_modules/ws node_modules/ws
COPY server server
COPY api api
COPY src/names.ts src/names.ts
COPY src/online/protocol.ts src/online/protocol.ts
COPY --from=build /app/dist dist
COPY deploy/start.sh deploy/start.sh
# Names, visits and bans of the players
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- "http://127.0.0.1:$PORT/online/stats" >/dev/null || exit 1
# Starts as root only to hand /data over to the user "node", under whom the server runs
CMD ["deploy/start.sh"]
