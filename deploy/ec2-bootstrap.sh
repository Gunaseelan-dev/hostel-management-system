#!/usr/bin/env bash
# EC2 Ubuntu 22.04 / 24.04 Bootstrap Script for Hostel Management System
# Run as root or with sudo on the target AWS EC2 instance.
set -euo pipefail

APP_DIR="/opt/hostel-management"

echo "[1/6] Updating system packages..."
apt-get update -y
apt-get install -y ca-certificates curl gnupg unzip jq

echo "[2/6] Installing Docker Engine & Docker Compose plugin..."
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable docker
systemctl start docker

echo "[3/6] Installing AWS CLI v2..."
if ! command -v aws >/dev/null 2>&1; then
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "/tmp/awscliv2.zip"
  unzip -q /tmp/awscliv2.zip -d /tmp
  /tmp/aws/install
  rm -rf /tmp/aws /tmp/awscliv2.zip
fi

echo "[4/6] Installing Amazon CloudWatch Agent..."
curl -fsSL "https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb" -o /tmp/amazon-cloudwatch-agent.deb
dpkg -i -E /tmp/amazon-cloudwatch-agent.deb
rm -f /tmp/amazon-cloudwatch-agent.deb

echo "[5/6] Preparing application directory at ${APP_DIR}..."
mkdir -p "${APP_DIR}"
chown -R ubuntu:ubuntu "${APP_DIR}"

echo "[6/6] Enabling SSM Agent..."
systemctl enable snap.amazon-ssm-agent.amazon-ssm-agent.service || true
systemctl start snap.amazon-ssm-agent.amazon-ssm-agent.service || true

echo "Bootstrap complete! Next steps:"
echo "1. Copy docker-compose.prod.yml and .env into ${APP_DIR}"
echo "2. Copy deploy/hostel-app.service to /etc/systemd/system/ and run: systemctl enable --now hostel-app"
echo "3. Configure CloudWatch Agent with deploy/cloudwatch-agent-config.json"
