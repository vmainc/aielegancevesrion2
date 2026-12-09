#!/usr/bin/env bash
# Merge Cloudflare R2 vars from local .env into the VPS app .env (idempotent).
# Usage (from repo root, with SSH access to the server):
#   ./scripts/sync-r2-env-vps.sh
#   VPS_HOST=root@163.245.212.43 VPS_PATH=/var/www/aielegance ./scripts/sync-r2-env-vps.sh

set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
: "${VPS_HOST:=root@163.245.212.43}"
: "${VPS_PATH:=/var/www/aielegance}"
: "${DEPLOY_PM2_NAME:=aielegance}"
ENV_FILE="$ROOT/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi

get () {
  local key="$1"
  grep -E "^${key}=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed 's/^["'\''"]//;s/["'\''"]$//'
}

ACCOUNT="$(get CLOUDFLARE_ACCOUNT_ID)"
BUCKET="$(get R2_BUCKET_NAME)"
ACCESS="$(get R2_ACCESS_KEY_ID)"
SECRET="$(get R2_SECRET_ACCESS_KEY)"

for k in ACCOUNT BUCKET ACCESS SECRET; do
  if [[ -z "${!k}" ]]; then
    echo "Missing R2 value for ${k} in .env — run npm run verify:r2 locally first." >&2
    exit 1
  fi
done

ssh "$VPS_HOST" "bash -s" "$VPS_PATH" <<EOF
set -euo pipefail
VPS_PATH="\$1"
ENV="\$VPS_PATH/.env"
touch "\$ENV"
for key in CLOUDFLARE_ACCOUNT_ID R2_BUCKET_NAME R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY; do
  sed -i.bak "/^\${key}=/d" "\$ENV" 2>/dev/null || sed -i '' "/^\${key}=/d" "\$ENV"
done
cat >> "\$ENV" <<ENVEOF

# Cloudflare R2 — AI Film Studio asset storage
CLOUDFLARE_ACCOUNT_ID=${ACCOUNT}
R2_BUCKET_NAME=${BUCKET}
R2_ACCESS_KEY_ID=${ACCESS}
R2_SECRET_ACCESS_KEY=${SECRET}
ENVEOF
chmod 600 "\$ENV"
echo "Updated R2 keys in \$ENV"
EOF

echo "==> Restarting app so Node sees new R2 env..."
if ssh "$VPS_HOST" "bash -s" "$VPS_PATH" "$DEPLOY_PM2_NAME" <<'RESTART'
set -euo pipefail
VPS_PATH="$1"
PM2_NAME="$2"
cd "$VPS_PATH"
if [[ ! -f .env ]]; then
  echo "Missing $VPS_PATH/.env" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
source .env
set +a
if command -v pm2 >/dev/null 2>&1 && pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
  pm2 restart "$PM2_NAME" --update-env
  echo "PM2 restart OK ($PM2_NAME)"
elif systemctl is-active --quiet aielegance-node 2>/dev/null; then
  sudo systemctl restart aielegance-node
  echo "systemd restart OK (aielegance-node)"
else
  echo "WARN: Could not restart PM2 ($PM2_NAME) or aielegance-node. After deploy run:"
  echo "  cd $VPS_PATH && set -a && source .env && set +a && pm2 restart $PM2_NAME --update-env"
fi
RESTART
then
  echo "Done. Deploy latest code if Production Drive still says R2 is off: npm run deploy"
else
  echo "WARN: R2 keys synced but restart over SSH failed. On the VPS:"
  echo "  cd $VPS_PATH && set -a && source .env && set +a && pm2 restart $DEPLOY_PM2_NAME --update-env"
fi