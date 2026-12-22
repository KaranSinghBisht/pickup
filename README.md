# Pickup

An AI receptionist a small business can set up in a minute. Describe the business in a sentence and get a phone
line that answers in the caller's language and reports back in the owner's.

**Status: early build.** It runs locally with no keys, using a scripted stand-in model and simulated calls.

## Run it

```sh
pnpm install
pnpm dev        # web on http://localhost:3000, voice server on http://127.0.0.1:8787
pnpm test
pnpm typecheck
pnpm eval       # scripted callers against the agent and its rules
```

To use Claude and real phone calls, copy `.env.example` to `.env` and fill in the keys you have. Both apps read that file.

Twilio has to reach the voice server, so for real calls from your own machine:

1. Run a tunnel to port 8787, such as `cloudflared tunnel --url http://127.0.0.1:8787`.
2. Put its address in `VOICE_PUBLIC_URL`, set `INTERNAL_API_TOKEN` to a long random string, and restart.
3. Run `pnpm --filter @pickup/voice connect-number` to point your Twilio number at it.

`pnpm eval --claude` runs the scripted callers against the real model. It costs about 12 cents.

To put it online, follow [docs/DEPLOY.md](docs/DEPLOY.md).

## Layout

| Folder | What it holds |
|---|---|
| `packages/core` | Business profile, call records, fixed lines, and the rules that check every reply before it is spoken |
| `apps/voice` | The voice server: Twilio Conversation Relay, the agent, summaries, callbacks and limits |
| `apps/web` | Landing page, setup, practice call and dashboard |

MIT licence.
