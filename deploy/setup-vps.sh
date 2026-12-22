#!/usr/bin/env bash
# ==============================================================================
# HAGATY Platform — One-Time Contabo Ubuntu VPS Bootstrap Script
# Run once as root or sudo user on a fresh Ubuntu 22.04 / 24.04 VPS:
#   sudo bash deploy/setup-vps.sh
# ==============================================================================
set -euo pipefail

echo "==> 1. Updating system packages..."
apt-get update -y && apt-get upgrade -y
apt-get install -y curl git build-essential nginx certbot python3-certbot-nginx ufw

echo "==> 2. Installing Node.js 22 LTS..."
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v)" != v22* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v
npm -v

echo "==> 3. Installing PM2 globally..."
npm install -g pm2

echo "==> 4. Configuring UFW Firewall (SSH + HTTP + HTTPS only)..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> 5. Creating 2GB swap file (if not already present) for smooth Next.js builds..."
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> 6. Preparing logs directory..."
mkdir -p logs

echo ""
echo "=================================================================="
echo "Contabo VPS Bootstrap Complete!"
echo "Next steps:"
echo "  1. Copy .env.example to .env and fill in production secrets."
echo "  2. Run: bash deploy/deploy.sh"
echo "  3. Configure Nginx: sudo cp deploy/nginx-hagaty.conf /etc/nginx/sites-available/hagaty"
echo "  4. Run Certbot for free HTTPS SSL."
echo "=================================================================="
