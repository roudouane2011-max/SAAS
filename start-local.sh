#!/usr/bin/env bash
# EL GOLEA CLOUD — Local Trial starter (macOS / Linux)
# Usage: chmod +x start-local.sh && ./start-local.sh
set -e
cd "$(dirname "$0")"

echo "================================================="
echo "  EL GOLEA CLOUD - Local Trial"
echo "  Open http://127.0.0.1:${PORT:-3000} in your browser"
echo "  Stop with Ctrl+C"
echo "================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js was not found. Install Node.js 20 LTS from https://nodejs.org and retry."
  exit 1
fi
node --version

if [ ! -d node_modules ]; then
  echo "[1/3] Installing dependencies - first run only, may take a few minutes..."
  npm install
fi

if [ ! -f dist/index.html ]; then
  echo "[2/3] Building the interface..."
  npm run build
fi

[ -f .local-secret ] || node -e "require('fs').writeFileSync('.local-secret', require('crypto').randomBytes(24).toString('hex'))"
export SESSION_SECRET="$(cat .local-secret)"
echo "Local session secret loaded from .local-secret (keep it private - changing it signs everyone out)."
export NODE_ENV=production
export PORT="${PORT:-3000}"
echo "[3/3] Starting server..."
( sleep 2; \
  command -v open >/dev/null 2>&1 && open "http://127.0.0.1:${PORT}" ; \
  command -v xdg-open >/dev/null 2>&1 && xdg-open "http://127.0.0.1:${PORT}" \
) >/dev/null 2>&1 &
exec node server/index.mjs
