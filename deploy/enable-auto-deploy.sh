#!/usr/bin/env bash
# Shiv Rashtra Sena — Permanent GitHub -> Live VPS Auto-Deploy Poller
# Installs a safe cron job (every 1 minute, flock-locked) that checks origin/main
# and ONLY runs deploy-server.sh when a new commit is pushed to GitHub.
# NEVER touches nirmaldhara-backend (port 3000) or existing SSL certificates.
set -euo pipefail

APP_DIR="/var/www/sena.aryanexplus.io"
LOG_FILE="/var/log/srs-autodeploy.log"
POLL_SCRIPT="/usr/local/bin/srs-autodeploy-poll.sh"

cat > "$POLL_SCRIPT" << 'EOF'
#!/usr/bin/env bash
set -euo pipefail
APP_DIR="/var/www/sena.aryanexplus.io"
LOG_FILE="/var/log/srs-autodeploy.log"
LOCK_FILE="/tmp/srs-autodeploy.lock"

exec 9>"$LOCK_FILE"
flock -n 9 || exit 0

cd "$APP_DIR"
git fetch origin main --quiet || exit 0

LOCAL_SHA="$(git rev-parse HEAD)"
REMOTE_SHA="$(git rev-parse origin/main)"

if [ "$LOCAL_SHA" != "$REMOTE_SHA" ]; then
  echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] New commit detected: ${LOCAL_SHA:0:7} -> ${REMOTE_SHA:0:7}. Deploying..." >> "$LOG_FILE"
  git pull --ff-only origin main >> "$LOG_FILE" 2>&1
  chmod +x deploy/deploy-server.sh
  bash deploy/deploy-server.sh >> "$LOG_FILE" 2>&1
  echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Deployed ${REMOTE_SHA:0:7} successfully." >> "$LOG_FILE"
fi
EOF

chmod +x "$POLL_SCRIPT"
touch "$LOG_FILE"

# Register idempotent cron entry (runs every minute safely under flock)
CRON_LINE="* * * * * $POLL_SCRIPT"
( crontab -l 2>/dev/null | grep -v "srs-autodeploy-poll.sh" || true; echo "$CRON_LINE" ) | crontab -

echo "AUTO_DEPLOY_ENABLED=true"
echo "POLL_SCRIPT=$POLL_SCRIPT"
echo "LOG_FILE=$LOG_FILE"
crontab -l | grep "srs-autodeploy-poll.sh"
