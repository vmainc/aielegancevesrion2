#!/usr/bin/env bash
# Push local → live (same every time). From your Mac, project root:
#   ./scripts/deploy-vps.sh
#   npm run deploy
# Builds production Nuxt, rsyncs .output/ to the VPS, then restarts PM2 (default: aielegance).
#
# Overrides:
#   VPS_HOST=... VPS_PATH=... NUXT_PUBLIC_POCKETBASE_URL=...
#   DEPLOY_PM2_NAME=myapp          (default: aielegance)
#   DEPLOY_SKIP_RESTART=1          (only rsync, no restart)
#   DEPLOY_SKIP_BUILD=1            (skip npm run build — use after a fresh local `NUXT_PUBLIC_POCKETBASE_URL=... npm run build`)
#   DEPLOY_SYSTEMD_UNIT=foo        (use systemd instead of pm2)
#   DEPLOY_SSH_CMD='ssh ...'       (custom command after rsync)
#   DEPLOY_SSH_DISABLE_MUX=1       (disable SSH connection sharing; default reuses one login prompt)
#
# PocketBase parity with local: on the VPS, /var/www/aielegance/.env must define
# NUXT_PUBLIC_POCKETBASE_URL, POCKETBASE_INTERNAL_URL, POCKETBASE_ADMIN_* (and OPENROUTER_*).
# Template: deploy/vps.env.example — run setup-db against prod PB when collections change:
#   POCKETBASE_URL=https://aifilmstud.io/pb node scripts/setup-collections.js 'email' 'pass'

set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${VPS_HOST:=root@163.245.212.43}"
: "${VPS_PATH:=/var/www/aielegance}"
: "${DEPLOY_PM2_NAME:=aielegance}"
# Browser-facing PocketBase (HTTPS on live site — avoids mixed-content on https://aifilmstud.io/)
: "${NUXT_PUBLIC_POCKETBASE_URL:=https://aifilmstud.io/pb}"

SSH_BASE_OPTS="-o ServerAliveInterval=30 -o ServerAliveCountMax=6"
if [ "${DEPLOY_SSH_DISABLE_MUX:-0}" = "1" ]; then
  SSH_CMD="ssh $SSH_BASE_OPTS"
  RSYNC_SSH="ssh $SSH_BASE_OPTS"
else
  SSH_CONTROL_PATH="/tmp/aielegance-deploy-ctrl-%r@%h:%p"
  SSH_MUX_OPTS="-o ControlMaster=auto -o ControlPersist=10m -o ControlPath=$SSH_CONTROL_PATH"
  SSH_CMD="ssh $SSH_BASE_OPTS $SSH_MUX_OPTS"
  RSYNC_SSH="ssh $SSH_BASE_OPTS $SSH_MUX_OPTS"
fi

if [ "${DEPLOY_SKIP_BUILD:-0}" = "1" ]; then
  echo "==> Skipping build (DEPLOY_SKIP_BUILD=1). Using existing .output/"
else
  echo "==> Building with NUXT_PUBLIC_POCKETBASE_URL=$NUXT_PUBLIC_POCKETBASE_URL"
  # Always clean full Nuxt/Nitro artifacts before production build.
  # Partial cleanup can leave a stale SSR server entry and cause runtime 500:
  # "TypeError: _createApp is not a function".
  # chmod first: Docker/sudo builds sometimes leave root-owned files and `rm` fails with Permission denied.
  _me="$(id -un)"
  for _d in .nuxt .output; do
    if [ -d "$_d" ] && { [ ! -O "$_d" ] || find "$_d" -not -user "$_me" -print -quit 2>/dev/null | grep -q .; }; then
      echo "WARN: $_d is not fully owned by $_me (often from sudo npm run build or Docker)."
      echo "      Fix from the project root, then rerun deploy:"
      echo "        sudo chown -R \"$_me\" .nuxt .output && rm -rf .nuxt .output"
      exit 1
    fi
  done
  for _d in .nuxt .output; do
    [ -d "$_d" ] && chmod -R u+w "$_d" 2>/dev/null || true
  done
  if ! rm -rf .nuxt .output; then
    echo "ERROR: Could not remove .nuxt or .output (permission denied)."
    echo "Fix ownership on your Mac from the project root, then rerun deploy:"
    echo "  sudo chown -R \"\$(whoami)\" .nuxt .output && rm -rf .nuxt .output"
    exit 1
  fi
  export NUXT_PUBLIC_POCKETBASE_URL
  npm run build
fi

echo "==> Rsync .output/ → $VPS_HOST:$VPS_PATH/.output/"
rsync -avz --delete -e "$RSYNC_SSH" "$ROOT/.output/" "$VPS_HOST:$VPS_PATH/.output/"

# Nitro keeps the old _nuxt manifest in memory until the Node process restarts.
if [ "${DEPLOY_SKIP_RESTART:-0}" = "1" ]; then
  echo "==> Skipping restart (DEPLOY_SKIP_RESTART=1). Run on VPS: pm2 restart $DEPLOY_PM2_NAME"
elif [ -n "${DEPLOY_SYSTEMD_UNIT:-}" ]; then
  echo "==> Restarting systemd: $DEPLOY_SYSTEMD_UNIT"
  $SSH_CMD "$VPS_HOST" "sudo systemctl restart $DEPLOY_SYSTEMD_UNIT"
elif [ -n "${DEPLOY_SSH_CMD:-}" ]; then
  echo "==> Running: $DEPLOY_SSH_CMD"
  eval "$DEPLOY_SSH_CMD"
else
  echo "==> Restarting PM2 on server: $DEPLOY_PM2_NAME"
  RESTART_REMOTE="cd $VPS_PATH && set -a && [ -f .env ] && source .env; set +a; pm2 restart $DEPLOY_PM2_NAME --update-env"
  if $SSH_CMD "$VPS_HOST" "command -v pm2 >/dev/null 2>&1 && $RESTART_REMOTE" \
    || $SSH_CMD "$VPS_HOST" "bash -lc '$RESTART_REMOTE'"; then
    echo "==> PM2 restart OK — hard-refresh https://aifilmstud.io (private window if needed)."
  else
    echo "WARN: Could not pm2 restart over SSH. On the VPS run:"
    echo "      pm2 restart $DEPLOY_PM2_NAME"
    echo "    Only one process should listen on 3000:  ss -tlnp | grep 3000"
  fi
fi

echo ""
echo "==> Reminder: VPS .env should mirror deploy/vps.env.example (PB URL, INTERNAL_URL, admin, OpenRouter, Atlas Cloud)."
echo "    Large Production Drive uploads need R2 on the server: npm run verify:r2 && npm run sync:r2-env-vps (see docs/R2-large-uploads.md)."
echo "    PocketBase admin UI allowed origins: include https://aifilmstud.io (see pocketbase/README.md)."
echo "    If live shows “creative_projects collection is missing”, from your Mac run:"
echo "      POCKETBASE_URL=$NUXT_PUBLIC_POCKETBASE_URL POCKETBASE_ADMIN_EMAIL=... POCKETBASE_ADMIN_PASSWORD=... npm run setup-db"
