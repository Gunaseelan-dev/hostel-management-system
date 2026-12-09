#!/usr/bin/env bash
# Ubuntu 22.04 / 24.04 Setup Script for Jenkins CI/CD Server
# Installs Java 17, Jenkins LTS, Docker, Node.js 20, and AWS CLI v2.
# Run as root or with sudo on your Jenkins EC2 instance.
set -euo pipefail

echo "[1/6] Installing Java 17 & base utilities..."
apt-get update -y
apt-get install -y fontconfig openjdk-17-jre ca-certificates curl gnupg unzip git

echo "[2/6] Installing Jenkins LTS..."
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key | tee \
  /usr/share/keyrings/jenkins-keyring.asc > /dev/null
echo deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] \
  https://pkg.jenkins.io/debian-stable binary/ | tee \
  /etc/apt/sources.list.d/jenkins.list > /dev/null
apt-get update -y
apt-get install -y jenkins

echo "[3/6] Installing Docker Engine..."
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker jenkins
systemctl enable docker
systemctl start docker

echo "[4/6] Installing Node.js 20 LTS..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "[5/6] Installing AWS CLI v2..."
if ! command -v aws >/dev/null 2>&1; then
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "/tmp/awscliv2.zip"
  unzip -q /tmp/awscliv2.zip -d /tmp
  /tmp/aws/install
  rm -rf /tmp/aws /tmp/awscliv2.zip
fi

echo "[6/6] Restarting Jenkins so docker group membership takes effect..."
systemctl enable jenkins
systemctl restart jenkins

sleep 5
echo "=================================================="
echo "Jenkins is running on port 8080!"
echo "Initial Admin Password:"
cat /var/lib/jenkins/secrets/initialAdminPassword || true
echo "=================================================="
