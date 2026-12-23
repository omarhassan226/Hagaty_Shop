#!/usr/bin/env bash
# ==============================================================================
# HAGATY Platform — 1-Command Production Deploy & Update Script (Contabo VPS)
# Usage:
#   bash deploy/deploy.sh
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f ".env" ]; then
  echo "ERROR: .env file not found in $ROOT_DIR"
  echo "Please create .env from .env.example before deploying."
  exit 1
fi

# Safely export .env (handles spaces and CRLF without shell-executing values)
while IFS= read -r raw_line || [ -n "$raw_line" ]; do
  line="${raw_line%$'\r'}"
  [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
  if [[ "$line" == *=* ]]; then
    key="${line%%=*}"
    val="${line#*=}"
    val="${val%\"}"
    val="${val#\"}"
    val="${val%\'}"
    val="${val#\'}"
    export "$key=$val"
  fi
done < .env

export NEXT_TELEMETRY_DISABLED=1
export PATH="$ROOT_DIR/node_modules/.bin:$HOME/.local/bin:$PATH"
mkdir -p logs apps/api/uploads

echo "==> 1. Pulling latest code..."
git pull --ff-only

echo "==> 2. Installing dependencies (including devDependencies for TypeScript/Next.js builds)..."
NODE_ENV=development npm install --include=dev --no-audit --no-fund

echo "==> 3. Building shared packages & API..."
npm --workspace=@hagaty/shared-types run build
npm --workspace=@hagaty/validation run build
npm --workspace=@hagaty/api run build

echo "==> 4. Building Next.js Storefront & Admin Dashboard..."
# Auto-dodge any root-owned cache files inside .next so next build never fails with EACCES
for app_dir in apps/storefront apps/admin; do
  if [ -d "$app_dir/.next" ] && ! rm -rf "$app_dir/.next" 2>/dev/null; then
    mv "$app_dir/.next" "$app_dir/.next_old_$(date +%s)" 2>/dev/null || true
  fi
done
npm --workspace=@hagaty/storefront run build
npm --workspace=@hagaty/admin run build

echo "==> 5. Starting / Reloading all 3 apps in PM2..."
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

echo "==> 6. Verifying API health..."
sleep 4
curl -fsS "http://127.0.0.1:${API_PORT:-4000}/api/v1/health" && echo ""

echo ""
echo "=================================================================="
echo "HAGATY Production Deployment Succeeded!"
echo "Check live status: pm2 status"
echo "Check logs:        pm2 logs"
echo "=================================================================="
