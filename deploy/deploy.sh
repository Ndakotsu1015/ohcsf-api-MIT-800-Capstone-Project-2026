#!/usr/bin/env bash
# Build locally and deploy to the server. Run from the project root on your Mac:
#   bash deploy/deploy.sh          (normal deploy, keeps data)
#   bash deploy/deploy.sh --fresh  (wipe the database and re-seed demo data)
# Set PORT to the port used in server-setup.sh, e.g. PORT=9000 bash deploy/deploy.sh
set -euo pipefail
SERVER=${SERVER:-proximax@167.172.209.232}
APP_DIR=/var/www/ohcsf
FRESH=${1:-}
PORT=${PORT:-8090}

cd "$(dirname "$0")/.."

echo "==> Building Angular"
(cd frontend && npm ci && npx ng build)

echo "==> Uploading files"
rsync -az --delete \
  --exclude .git --exclude .DS_Store --exclude node_modules --exclude vendor \
  --exclude .env --exclude 'database/*.sqlite' --exclude 'storage/logs/*' \
  --exclude 'storage/framework/sessions/*' --exclude 'storage/framework/cache/data/*' \
  --exclude 'storage/app/public/*' --exclude public/storage \
  --exclude 'frontend/src' --exclude 'frontend/.angular' \
  ./ "$SERVER:$APP_DIR/"

echo "==> Installing and migrating on the server"
# Pass the script as an argument, not on stdin, so ssh -t gives sudo a terminal.
REMOTE_SCRIPT=$(cat <<'REMOTE'
set -euo pipefail
cd /var/www/ohcsf
composer install --no-dev --optimize-autoloader --no-interaction
# Make sure the web server can read every uploaded file (some may come in owner-only).
chmod -R a+rX .
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's/^APP_ENV=.*/APP_ENV=production/; s/^APP_DEBUG=.*/APP_DEBUG=false/' .env
  sed -i "s|^APP_URL=.*|APP_URL=http://167.172.209.232:$PORT|" .env
  sed -i 's/^DB_CONNECTION=.*/DB_CONNECTION=sqlite/; s/^DB_\(HOST\|PORT\|DATABASE\|USERNAME\|PASSWORD\)=/# DB_\1=/' .env
  php artisan key:generate --force
  FRESH=--fresh
fi
touch database/database.sqlite
if [ "$FRESH" = "--fresh" ]; then
  php artisan migrate:fresh --seed --force
else
  php artisan migrate --force
fi
php artisan storage:link 2>/dev/null || true
php artisan config:cache && php artisan route:cache
sudo chgrp -R www-data storage bootstrap/cache database
sudo chmod -R g+w storage bootstrap/cache database
sudo systemctl reload php8.3-fpm
REMOTE
)
ssh -t "$SERVER" "FRESH='$FRESH' PORT='$PORT' bash -c $(printf %q "$REMOTE_SCRIPT")"
echo "==> Done: http://167.172.209.232:$PORT"
