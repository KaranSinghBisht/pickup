# Pickup

**An AI receptionist for people who can't pick up the phone while they work.** Describe your business in a sentence and
get a line that answers in the caller's language, sends you one short message in yours, and calls the customer back with
your decision.

It speaks English, Hindi and Spanish. Claude does the talking, and our own code checks every reply before it's spoken,
to stop it quoting a price you never set or promising a visit you haven't agreed to.

```mermaid
flowchart LR
  caller[Customer] <-->|phone| twilio[Twilio Conversation Relay]
  visitor[Practice call in the browser] <-->|voice or typing| voice
  twilio <-->|words| voice[Voice server]
  voice <-->|draft reply| claude[Claude]
  voice --> rules{Rules in code}
  rules -->|allowed or replaced| voice
  voice --> message[Message in the owner's language]
  message --> owner[Owner decides]
  owner -->|Pickup calls the customer back| voice
```

**Try it:** <https://heypickup.vercel.app>, no sign-up. **Watch it:** [the 2-minute film](https://youtu.be/guW7bvK-A5o).

![The owner's messages: a customer has agreed to a visit](docs/screenshots/5-customer-agreed.png)

**Status:** early. The whole path works in the browser with real Claude. Real phone calls are built but not tested yet, and
they're off on the public site. With no keys at all, it runs on a scripted stand-in for Claude and simulated calls. What we
measured is in [docs/FINDINGS.md](docs/FINDINGS.md), and what's protected or missing is in [docs/SECURITY.md](docs/SECURITY.md).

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
