#!/bin/sh
set -eu
cd "$(dirname "$0")"

[ -d node_modules ] || npm ci
npm run typecheck
npm run build

echo "==> $(grep -aoE 'v[0-9.]+ .{1,2} [0-9a-f]{7,}(-dirty)?' dist/game_tracker.html | head -n 1) -> $(pwd)/dist/game_tracker.html"
