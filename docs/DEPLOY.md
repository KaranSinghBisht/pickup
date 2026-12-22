# Putting Pickup online

Two parts: the voice server on Fly.io and the website on Vercel. Nothing here has been run for real yet. The voice
server's install and start steps were tested in a clean copy on a Mac, not as a Docker image.

**Cost:** about $3.84 a month for the voice server ($3.69 for the machine, $0.15 for 1 GB of disk; Fly's pricing page,
Dec 23, 2026). The page also lists $5 of free usage a month once a card is added. Claude and Twilio cost extra, within
the daily limits in `apps/voice/fly.toml`.

## 1. The voice server

Run these from the top of the repo.

- The app name has to be free on Fly. If `pickup-voice` is taken, change it in `fly.toml` and everywhere below.
- **Replace `YOUR-SITE` before running this.** It's the website's address on Vercel. If it's wrong, practice calls are
  refused. To correct it later: `fly secrets set WEB_ORIGIN=https://the-real-address --app pickup-voice`.

```sh
fly auth login
fly apps create pickup-voice

# Copies only the named keys, and never prints them.
grep -E '^(ANTHROPIC_API_KEY|DEEPGRAM_API_KEY|TWILIO_ACCOUNT_SID|TWILIO_AUTH_TOKEN|TWILIO_DEMO_NUMBER)=.' .env \
  | fly secrets import --stage --app pickup-voice

# A new token for the public site, kept in a file git ignores.
echo "INTERNAL_API_TOKEN=$(openssl rand -hex 24)" > .env.production.local
echo "VOICE_PUBLIC_URL=https://pickup-voice.fly.dev" >> .env.production.local
echo "WEB_ORIGIN=https://YOUR-SITE.vercel.app" >> .env.production.local
fly secrets import --stage --app pickup-voice < .env.production.local

# One machine only: the data is one file on one disk.
fly deploy . --config apps/voice/fly.toml --dockerfile apps/voice/Dockerfile --remote-only --ha=false
```

## 2. The website

In Vercel, make a project with `apps/web` as its root directory. Give it four settings for production:

| Name | Value |
|---|---|
| `INTERNAL_API_TOKEN` | the same as in `.env.production.local` |
| `VOICE_INTERNAL_URL` | `https://pickup-voice.fly.dev` |
| `VOICE_PUBLIC_URL` | `https://pickup-voice.fly.dev` |
| `WEB_ORIGIN` | the site's own address, exactly as in step 1 |

## 3. Check it before sharing the link

- [ ] `https://pickup-voice.fly.dev/health` says `"brain":"claude"` and `"callMe":false`.
- [ ] **A visitor can't fake their address.** Fly's docs don't say what happens to a `Fly-Client-IP` header that the
      visitor sends. This sends a new fake one each time, all within a few seconds, and some must come back as `429`.
      If it's all `200`s, run it again with `-4` after `curl`. Still all `200`s: the limit per address isn't working.
      ```sh
      seq 1 130 | xargs -P 20 -I{} curl -s -o /dev/null -w '%{http_code}\n' \
        -H "Fly-Client-IP: 198.51.100.{}" https://pickup-voice.fly.dev/health | sort | uniq -c
      ```
- [ ] A practice call on the site works, on a computer and on a phone, and lasts past two minutes without dropping.
- [ ] The checklist in `docs/SECURITY.md` is done.

## 4. Move the phone number

The Twilio number points at one server at a time. This moves it from the tunnel to Fly, so calls stop reaching this Mac:

```sh
VOICE_PUBLIC_URL=https://pickup-voice.fly.dev pnpm --filter @pickup/voice connect-number
```

Then call it once and check that the call shows up on the dashboard.

## Taking it down

`fly apps destroy pickup-voice` deletes the server and its data for good. To pause it, run
`fly scale count 0 --app pickup-voice`; the disk is still billed.
