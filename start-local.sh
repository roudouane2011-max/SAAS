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
node -e "const fs=require('fs');const lines=fs.readFileSync('.local-secret','utf8').split(/\r?\n/).filter(Boolean);if(!lines[0])lines[0]=require('crypto').randomBytes(24).toString('hex');if(!lines[1])lines[1]=require('crypto').randomBytes(32).toString('hex');fs.writeFileSync('.local-secret',lines.slice(0,2).join('\n')+'\n')"
export SESSION_SECRET="$(sed -n '1p' .local-secret)"
export SECRETS_ENCRYPTION_KEY="$(sed -n '2p' .local-secret)"
echo "Local session secret + secrets-encryption key loaded from .local-secret (keep it private - changing them signs everyone out / locks saved provider keys)."
export NODE_ENV=production
export PORT="${PORT:-3000}"
echo "[3/3] Starting server..."
( sleep 2; \
  command -v open >/dev/null 2>&1 && open "http://127.0.0.1:${PORT}" ; \
  command -v xdg-open >/dev/null 2>&1 && xdg-open "http://127.0.0.1:${PORT}" \
) >/dev/null 2>&1 &
exec node server/index.mjs
