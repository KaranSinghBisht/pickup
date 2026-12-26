# Pickup

[![CI](https://github.com/KaranSinghBisht/pickup/actions/workflows/ci.yml/badge.svg)](https://github.com/KaranSinghBisht/pickup/actions/workflows/ci.yml)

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

**Status:** early. The whole path works in the browser with real Claude, on the public site and on your own computer. The
phone side is built on Twilio and is switched off on the public site, where calls run in the browser. With no keys at
all, Pickup runs on simulated calls and a scripted stand-in for Claude, which is simpler and can't translate.

## Does it work?

| Check | Result |
|---|---|
| **A model that lies in every reply.** 15 scripted callers in three languages talk to a stand-in that invents a price or a promise each time it speaks. No key needed: `pnpm eval` | 68 lies told, none heard by a caller |
| **Real Claude.** The same 15 callers: some push for a price or a booking, some report danger, one swears, two switch language halfway | Fri Dec 25: all 15 went as expected, no invented price or promise found. The first run ever got 7 of 15; runs since the fixes got 14 or 15 |
| **Speed.** Time until Claude's first words, typed calls, no phone | Half within 0.94 s, 95% within 1.46 s. The caller hears a little later, because a whole sentence is checked first |
| **Tests** | More than 1,600, run on every push with the build and the scripted callers |

We wrote the callers, the lies and the grader ourselves, so this shows the rules hold against what we thought of. New
wording can still get past them. What we measured, bad runs included, is in [docs/FINDINGS.md](docs/FINDINGS.md). What's
protected and what's missing is in [docs/SECURITY.md](docs/SECURITY.md).

| A customer calls in Spanish | The owner reads it in English | Someone smells gas |
|---|---|---|
| ![A practice call in Spanish](docs/screenshots/3-spanish-call.png) | ![The same call as a message in English, with three answers to choose from](docs/screenshots/4-english-message.png) | ![A fixed safety line with the emergency number](docs/screenshots/6-gas-warning.png) |

## Run it

You need Node 22.12 or newer (22, 24 or 26) and pnpm. `corepack enable` gets you the right pnpm.

```sh
pnpm install
pnpm dev        # website on http://localhost:3000, voice server on http://127.0.0.1:8787
pnpm test
pnpm typecheck
pnpm lint
pnpm eval       # scripted callers against the agent and its rules, free
```

Without keys you'll see `.env not found. Continuing without it.` That's expected.

**Other ports:** both servers need to know about both ports.

```sh
PORT=3200 WEB_ORIGIN=http://localhost:3200 VOICE_PORT=8887 VOICE_INTERNAL_URL=http://127.0.0.1:8887 pnpm dev
```

**With Claude:** copy `.env.example` to `.env` and add your key. Both apps read that file. `pnpm eval --claude` runs the
scripted callers against the real model and costs about 13 cents.

**With a phone number:** Twilio has to reach the voice server, so from your own machine:

1. Run a tunnel to port 8787, such as `cloudflared tunnel --url http://127.0.0.1:8787`.
2. Put its address in `VOICE_PUBLIC_URL`, set `INTERNAL_API_TOKEN` to a long random string, and restart.
3. Run `pnpm --filter @pickup/voice connect-number` to point your Twilio number at it.

For now a connected number always answers as the shared demo business, and calls to it are saved but don't show on anyone's
dashboard. Giving each business its own number comes next.

To put it online, follow [docs/DEPLOY.md](docs/DEPLOY.md).

## Design decisions

- **Code checks what the AI says, not a second AI.** It's instant, free, testable, and the owner can see which rule stepped
  in. The cost: the rules are word patterns in three languages, so they miss some wordings and sometimes stop a harmless
  sentence. ([`packages/core/src/policy`](packages/core/src/policy))
- **Nothing the AI writes is spoken until the whole sentence has been checked.** A price can't slip out and then be taken back. The cost is
  a slightly later first word. ([`utterance.ts`](apps/voice/src/call/utterance.ts), [`gate.ts`](packages/core/src/policy/gate.ts))
- **A fast model talks, a better one writes.** Claude Haiku 5.5 holds the conversation, where silence loses callers. Claude
  Sonnet 5.6 drafts the business and writes the owner's message, where a wrong detail loses the job.
  ([`cost.ts`](apps/voice/src/brain/claude/cost.ts))
- **The owner confirms visits, not the AI.** Until the owner takes the job and picks a time, Pickup may only pass a time on as
  a request. That means two calls instead of one. ([`promises.ts`](packages/core/src/policy/promises.ts),
  [`callback-flow.ts`](apps/voice/src/call/callback-flow.ts))
- **Money is set aside before it's spent.** Each Claude request reserves the most it could cost, so many at once can't pass the
  daily cap. On a busy day some callers get the script a little early. ([`daily.ts`](apps/voice/src/limits/daily.ts))
- **One call session for the browser and the phone.** Practice calls run the same code a phone call would. What they can't show
  is how a real line sounds. ([`session.ts`](apps/voice/src/call/session.ts))

## Layout

| Folder | What it holds |
|---|---|
| `packages/core` | Business profile, call records, fixed lines, and the rules that check every reply before it is spoken |
| `apps/voice` | The voice server: Twilio Conversation Relay, the agent, summaries, callbacks and limits |
| `apps/web` | Landing page, setup, practice call and dashboard |

## Credits

Built by a solo student with Claude Code from Tue Dec 22, 2026. [docs/BUILD-LOG.md](docs/BUILD-LOG.md) says which agent did
what. The homepage's 3D phone (its body, lights and motion) is adapted from VoxSol, the same student's own project, where it
was written on Fri Dec 25, 2026.

MIT licence.
