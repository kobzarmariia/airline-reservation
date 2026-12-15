#!/usr/bin/env bash
# Starts the whole app for local development: databases (Docker), API and UI.
# Ctrl+C stops the API and UI; the databases keep running.
#
#   ./start.sh          start everything
#   ./start.sh --seed   also reload the sample data first (replaces existing flights,
#                       the search index and the route graph)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BE="$ROOT/airline-reservation-be"
UI="$ROOT/airline-reservation-ui"
API_PORT="${PORT:-3000}"
UI_PORT=5173

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

usage="Usage: ./start.sh [--seed]"
SEED=false
case "${1:-}" in
  '') ;;
  --seed) SEED=true ;;
  -h | --help) echo "$usage"; exit 0 ;;
  *) die "unknown option '$1'. $usage" ;;
esac

command -v npm >/dev/null || die "npm not found. Install Node.js 20+."
docker info >/dev/null 2>&1 || die "Docker is not running."
[ -f "$BE/.env" ] || die "airline-reservation-be/.env is missing. Copy .env.example to .env there first."
for port in "$API_PORT" "$UI_PORT"; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    die "port $port is already in use. Is the app already running?"
  fi
done

for dir in "$BE" "$UI"; do
  if [ ! -d "$dir/node_modules" ]; then
    log "Installing dependencies in $(basename "$dir")"
    (cd "$dir" && npm ci)
  fi
done

log "Starting databases"
cd "$BE"
docker compose up -d --wait mongo elasticsearch neo4j redis
# One-shot and safe to repeat: sets up the Mongo replica set Prisma needs.
docker compose run --rm mongo-init

log "Generating Prisma client"
npx prisma generate

if $SEED; then
  log "Loading sample data"
  npm run db:seed
  npm run search:seed
  npm run graph:seed:neo4j
fi

# Job control gives each server its own process group, so cleanup can stop
# npm together with the processes it spawned.
set -m
pids=()
cleanup() {
  trap - EXIT INT TERM
  log "Stopping API and UI"
  for pid in ${pids[@]+"${pids[@]}"}; do
    kill -TERM -- "-$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

log "Starting API (http://localhost:$API_PORT/api/docs) and UI (http://localhost:$UI_PORT)"
(cd "$BE" && PORT="$API_PORT" exec npm run start:dev -- --preserveWatchOutput) </dev/null &
pids+=($!)
(cd "$UI" && API_URL="${API_URL:-http://localhost:$API_PORT}" exec npm run dev -- --strictPort) </dev/null &
pids+=($!)

# If either server stops, stop the other too (macOS bash 3.2 has no `wait -n`).
while kill -0 "${pids[0]}" 2>/dev/null && kill -0 "${pids[1]}" 2>/dev/null; do
  sleep 1
done
die "the API or UI stopped unexpectedly. See the output above."
