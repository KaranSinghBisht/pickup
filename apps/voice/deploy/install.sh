#!/bin/bash
# Installs a new version on the server. Run it there as root, with the code already unpacked in /srv/pickup/next.
set -euo pipefail
cd /srv/pickup
test -f next/apps/voice/src/server.ts
test -f /etc/pickup/secrets.env
# Copied before the "pickup" user can touch them: they're installed as root, and a package's install script could change them.
deploy=$(mktemp -d)
trap 'rm -rf "$deploy"' EXIT
cp next/apps/voice/deploy/{limits.env,pickup-voice.service,Caddyfile} "$deploy"/
# A mistake in Caddy's settings stops here, while the version before is still running.
VOICE_HOST=localhost caddy validate --adapter caddyfile --config "$deploy"/Caddyfile
chown -R pickup:pickup next
sudo -u pickup env HOME=/srv/pickup COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  sh -c 'cd /srv/pickup/next && pnpm install --frozen-lockfile --prod --filter @pickup/voice...'
install -m 644 "$deploy"/limits.env /etc/pickup/limits.env
install -m 644 "$deploy"/pickup-voice.service /etc/systemd/system/pickup-voice.service
install -m 644 "$deploy"/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl stop pickup-voice 2>/dev/null || true
# The version before stays in "previous", so going back is one rename.
rm -rf previous
if [ -d app ]; then mv app previous; fi
mv next app
systemctl enable --now pickup-voice
systemctl restart caddy
