#!/bin/sh
# Start of the container. Hosts often mount a volume that belongs to root: hand it over, then go on as an ordinary user.
set -e
if [ "$(id -u)" = 0 ]; then
  mkdir -p "$ONLINE_DATA"
  chown -R node:node "$ONLINE_DATA"
  exec su node -s /bin/sh -c 'exec "$0" "$@"' -- "$0" "$@"
fi
exec node --experimental-strip-types --disable-warning=ExperimentalWarning server/main.ts
