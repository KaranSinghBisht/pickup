#!/bin/bash
# Sets up a new Ubuntu 24.04 server for the voice server. Run it once, with "sudo bash". No secrets in here.
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive
fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
apt-get update
apt-get install -y ca-certificates curl gnupg debian-keyring debian-archive-keyring apt-transport-https
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor -o /usr/share/keyrings/nodesource.gpg
echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/*.gpg /etc/apt/sources.list.d/*.list
apt-get update
apt-get install -y nodejs caddy
corepack enable
useradd --system --create-home --home-dir /srv/pickup --shell /usr/sbin/nologin pickup
mkdir -p /var/lib/pickup && chown pickup:pickup /var/lib/pickup && chmod 700 /var/lib/pickup
