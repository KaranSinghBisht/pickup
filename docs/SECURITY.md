# Security notes

Reviewed Tue Dec 22, 2026 by a separate agent, which tried attacks against fakes of Twilio and Claude. No real call or
model request was part of it. Checked again Wed Dec 23 after the first real Claude conversations: three medium and four
low findings, fixed the same night. The re-check found four of them closed, two partly, and one that needs real Claude to
confirm. What was left is fixed and tested by the author: a "no" or a question no longer excuses a promise beside it.

## How the money is protected

- Every model request sets aside its worst-case cost first, against `CAP_MODEL_USD_PER_DAY`.
- Every call holds its longest possible length against `CAP_CALL_MINUTES_PER_DAY`. Calls we start stop at two thirds of
  the day, so customers can still ring in.
- Limits per visitor, per address and per phone number sit on top.
- Deepgram's voice and listening in practice calls count against `CAP_MODEL_USD_PER_DAY` too. Its key stays on the voice
  server: the page sends its microphone over the practice call's own connection, and only sentences the agent really says
  are spoken. Every request asks Deepgram not to keep the sound or the words (`mip_opt_out`).
- These are our own limits. Also set a spend limit in the Anthropic Console, and usage triggers and voice geographic
  permissions in the Twilio console.

## Before a public launch

- [ ] `INTERNAL_API_TOKEN` is a long random string, the same in the web app and the voice server.
- [ ] `CALL_ME_ENABLED` stays `false`. Nobody checks that a number belongs to the visitor who types it.
- [ ] Twilio voice geographic permissions allow only the countries we mean to call. Puerto Rico and Alaska share +1.
- [ ] Spend limits are set in both consoles.

## Must fix before businesses get their own numbers

- **Callbacks repeat the caller's words** ("It's about your call: ..."). Prices, promises, links and codes are filtered
  out (`apps/voice/src/call/sayable.ts`), but a determined caller can word around the filter. Say only a service name
  from the owner's own list instead.
- **There are no accounts.** A business belongs to a random id in a browser cookie. Clear the cookies and it's gone.
- **Data is one file on one server** (`FileStore`), readable only by the user that runs it. Move to Supabase with
  row-level security.

## Known and accepted for now

- Limits per address count an IPv6 /64 as one, and new businesses also count a /48 (60 a day). Someone with many
  separate networks can still get past them and fill our 1,000 places, which refuses new sign-ups but deletes nothing.
- On a callback, a day or time that isn't the owner's is stopped and theirs is said instead. It reads the ways of
  saying a time that we thought of, in English, Hindi and Spanish.
- The limit on every connection (`apps/voice/src/limits/sockets.ts`) was added after a reviewer froze the voice server
  with tiny messages sent after the goodbye. It's tested, but the reviewer hasn't re-checked it.
- Nothing here limits how many connections one address opens, or a flood of ordinary web requests. The host in front of
  the voice server has to do that.
- Telling a recording from a person is a guess. When unsure, the owner is told so and can have the customer
  called again, within the daily limit for one number.
- The price and promise rules are word patterns. They blocked every lie in our tests, which we wrote ourselves; new
  wording can get through.
