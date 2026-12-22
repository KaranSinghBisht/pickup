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

To use Claude and real phone calls, copy `.env.example` to `.env` and fill in the keys you have.

## Layout

| Folder | What it holds |
|---|---|
| `packages/core` | Business profile, call records, fixed lines, and the rules that check every reply before it is spoken |
| `apps/voice` | The voice server: Twilio Conversation Relay, the agent, summaries, callbacks and limits |
| `apps/web` | Landing page, setup, practice call and dashboard |

MIT licence.
