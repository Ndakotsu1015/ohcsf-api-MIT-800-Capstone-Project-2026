#!/usr/bin/env bash
# One-time server setup for OHCSF HRMS on Ubuntu 24.04. Run on the server with: sudo bash server-setup.sh
# Leaves other sites and apps on the server alone; serves OHCSF on its own port.
set -euo pipefail
APP_DIR=/var/www/ohcsf
APP_USER=${SUDO_USER:-proximax}
PORT=${PORT:-8090}

if ss -ltn "( sport = :$PORT )" | grep -q LISTEN && ! [ -f /etc/nginx/sites-enabled/ohcsf ]; then
  echo "Port $PORT is already in use. Pick a free one: sudo PORT=9000 bash $0" >&2
  exit 1
fi

apt-get update
apt-get install -y php8.3-fpm php8.3-cli php8.3-sqlite3 php8.3-mbstring php8.3-xml \
  php8.3-curl php8.3-zip php8.3-gd php8.3-bcmath php8.3-intl unzip composer rsync

if ! command -v nginx >/dev/null; then
  # nginx's default site wants port 80, which another app may already use.
  apt-get install -y nginx || true
  rm -f /etc/nginx/sites-enabled/default
  dpkg --configure -a
fi

mkdir -p "$APP_DIR"
chown -R "$APP_USER":www-data "$APP_DIR"

sed "s/listen 8080;/listen $PORT;/; s/listen \[::\]:8080;/listen [::]:$PORT;/" "$(dirname "$0")/nginx-ohcsf.conf" > /etc/nginx/sites-available/ohcsf
ln -sf /etc/nginx/sites-available/ohcsf /etc/nginx/sites-enabled/ohcsf
nginx -t
systemctl enable --now php8.3-fpm nginx
systemctl reload nginx

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow $PORT/tcp
fi
echo "Server ready on port $PORT. Now run on your Mac: PORT=$PORT bash deploy/deploy.sh"
