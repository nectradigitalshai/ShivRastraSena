#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/sena.aryanexplus.io"
DOMAIN="sena.aryanexplus.io"

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi

echo "=== [1/6] Checking Node.js >= 22.5 (required for node:sqlite) ==="
NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
  NODE_MINOR=$(node -p "process.versions.node.split('.')[1]")
  if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 5 ]; }; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
fi
echo "Node version: $(node -v)"

echo "=== [2/6] Checking PM2 ==="
if ! command -v pm2 >/dev/null 2>&1; then
  $SUDO npm install -g pm2
fi

echo "=== [3/6] Installing Backend Dependencies ==="
cd "$APP_DIR/backend"
mkdir -p data/geo uploads
npm ci --omit=dev || npm install --omit=dev

echo "=== [4/6] Installing & Building Next.js Frontend ==="
cd "$APP_DIR/web"
npm ci || npm install
BACKEND_URL="http://127.0.0.1:4500" npm run build

echo "=== [5/6] Starting / Reloading PM2 Apps ==="
cd "$APP_DIR"
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save

echo "=== [6/6] Configuring Nginx for $DOMAIN ==="
if [ -d /etc/nginx/sites-available ] && [ -d /etc/nginx/sites-enabled ]; then
  if [ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ] && [ -f "/etc/nginx/sites-available/$DOMAIN" ]; then
    echo "HTTPS SSL already active for $DOMAIN — preserving existing SSL Nginx config."
  else
    $SUDO cp "$APP_DIR/deploy/nginx-sena.aryanexplus.io.conf" "/etc/nginx/sites-available/$DOMAIN"
    $SUDO ln -sfn "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/$DOMAIN"
  fi
  $SUDO nginx -t
  $SUDO systemctl reload nginx
else
  echo "WARN: /etc/nginx/sites-available not found; copy deploy/nginx-sena.aryanexplus.io.conf manually."
fi

sleep 4
echo "=== Smoke Checks ==="
curl -fsS http://127.0.0.1:4500/api/health && echo ""
curl -fsSI http://127.0.0.1:3500/ | head -n 5
curl -fsSI "http://$DOMAIN/" | head -n 5 || true

echo ""
echo "DEPLOYED LIVE: http://$DOMAIN/"
echo "Optional HTTPS SSL: $SUDO apt install -y certbot python3-certbot-nginx && $SUDO certbot --nginx -d $DOMAIN"
