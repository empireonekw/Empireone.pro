#!/usr/bin/env bash
# Deploy empireone.pro: pulls the latest code, installs packages, restarts and checks the site.
# A version that does not come up is rolled back to the previous one by itself. (No build step: Express + EJS.)
#
# Usage (on the server, in /www/wwwroot/empireone.pro):   bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

APP=empireone
# The port setup.sh picked, kept in .env (PORT=…).
PORT=${PORT:-$(grep -m1 '^PORT=' .env 2>/dev/null | grep -o '[0-9]\+' || echo 4850)}
PREV=$(git rev-parse HEAD)

echo "==> Pulling latest code"
git pull --ff-only

echo "==> Installing packages"
npm ci --omit=dev --no-audit --no-fund

echo "==> Restarting"
if pm2 describe "$APP" >/dev/null 2>&1; then
  pm2 restart "$APP" --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save >/dev/null

# The app only starts listening after it has connected to the database, so a 200 means both work.
echo "==> Checking the site"
ok=0
for i in $(seq 1 18); do
  sleep 5
  if [ "$(curl -s -o /dev/null -m 15 -w '%{http_code}' "http://127.0.0.1:$PORT/")" = 200 ]; then ok=1; break; fi
done
if [ "$ok" = 1 ]; then
  echo "OK   empireone answers on http://127.0.0.1:$PORT/ (version $(git rev-parse --short HEAD))"
  exit 0
fi

echo "!! The new version did not answer in 90 s."
pm2 logs "$APP" --err --lines 20 --nostream 2>/dev/null | tail -20 || true
if [ "$(git rev-parse HEAD)" != "$PREV" ]; then
  echo "!! Rolling back to the previous version ($(git rev-parse --short "$PREV"))."
  git reset --hard "$PREV" # tracked code only: .env and public/uploads are not in git and stay as they are
  npm ci --omit=dev --no-audit --no-fund
  pm2 restart "$APP" --update-env || true
  echo "!! Rolled back. Run this again after fixing the code."
fi
exit 1
