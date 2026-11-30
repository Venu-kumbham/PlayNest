#!/usr/bin/env bash
# Mac/Linux: build and play at http://localhost:4173   (./play.sh)
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund
npm run build --silent && (sleep 3; (open http://localhost:4173 || xdg-open http://localhost:4173) >/dev/null 2>&1 &) ; npx vite preview --port 4173 --strictPort
