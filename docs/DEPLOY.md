# Putting Pickup online

Two parts: the voice server on one small AWS Lightsail server, and the website on Vercel. This is how
<https://heypickup.vercel.app> has run since Fri Dec 25, 2026.

**Cost:** $7 a month for the server (`micro_3_0`: 1 GB of memory, 2 TB of traffic). Claude costs extra, within the daily
limits in `apps/voice/deploy/limits.env`. The files the server needs are in `apps/voice/deploy/`.

## 1. The voice server

1. Create a Lightsail server with Ubuntu 24.04, and attach a static IP.
2. In its firewall, open 80 and 443 to everyone, and 22 only to your own address and Lightsail's browser login. Keep 8787
   shut: anyone who can reach it directly can pretend to be any visitor.
3. Run `apps/voice/deploy/first-boot.sh` on it once, with `sudo bash`. It installs Node 22 and Caddy.
4. Put the keys in `/etc/pickup/secrets.env`, readable by root only:

   | Name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | your key |
   | `INTERNAL_API_TOKEN` | a new random string: `openssl rand -hex 24` |
   | `VOICE_PUBLIC_URL` | `https://` and the server's public name |
   | `WEB_ORIGIN` | the website's address. If it's wrong, practice calls are refused |
   | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_DEMO_NUMBER` | only for real phone calls |
   | `DEEPGRAM_API_KEY` | only for Deepgram's voices in practice calls |

5. Tell Caddy the server's public name, in `/etc/systemd/system/caddy.service.d/pickup.conf`. It gets the certificate
   by itself. Without a domain, `<the IP with dashes>.sslip.io` works.

   ```ini
   [Service]
   Environment=VOICE_HOST=voice.example.com
   ```

6. Send the code and install it. Run this again for every new version:

   ```sh
   tar czf - package.json pnpm-lock.yaml pnpm-workspace.yaml packages/core/package.json packages/core/src \
     apps/web/package.json apps/voice/package.json apps/voice/src apps/voice/deploy \
     | ssh ubuntu@SERVER 'sudo rm -rf /srv/pickup/next && sudo mkdir -p /srv/pickup/next \
       && sudo tar xzf - -C /srv/pickup/next && sudo bash /srv/pickup/next/apps/voice/deploy/install.sh'
   ```

## 2. The website

In Vercel, make a project with `apps/web` as its root directory. Give it four settings for production, then run
`vercel deploy --prod` from the top of the repo:

| Name | Value |
|---|---|
| `INTERNAL_API_TOKEN` | the same as on the server |
| `VOICE_INTERNAL_URL`, `VOICE_PUBLIC_URL` | the server's `VOICE_PUBLIC_URL` |
| `WEB_ORIGIN` | the site's own address, the same as on the server |

## 3. Check it before sharing the link

- [ ] `/health` on the server says `"brain":"claude"` and `"callMe":false`.
- [ ] A visitor can't fake their address. This sends a new fake one each time, and some must come back as `429`. It also
      blocks you for a minute, practice calls included.
      ```sh
      seq 1 130 | xargs -P 20 -I{} curl -s -o /dev/null -w '%{http_code}\n' \
        -H "X-Real-IP: 198.51.100.{}" https://SERVER/health | sort | uniq -c
      ```
- [ ] A practice call on the site works, on a computer and on a phone, and lasts past two minutes without dropping.
- [ ] The checklist in `docs/SECURITY.md` is done.

## 4. Move the phone number

The Twilio number points at one server at a time. This points it at the live one:

```sh
VOICE_PUBLIC_URL=https://SERVER pnpm --filter @pickup/voice connect-number
```

Then call it once. A connected number always answers as the shared demo business, and those calls don't show on anyone's
dashboard yet, so check the server's log for the call. Giving each business its own number comes next.

## Taking it down

In this order:

1. Take the website down, or remove its four settings in Vercel. A public name such as `<the IP with dashes>.sslip.io` is
   made from the server's address. Whoever gets that address next could receive the site's token and what visitors type.
2. Delete the Lightsail server. That deletes its data for good and stops its bill.
3. Release the static IP. One that isn't attached to a server costs money.
