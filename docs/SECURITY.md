# Security notes

Separate agents that didn't write the code have attacked it since Tue Dec 22, 2026, against fakes of Twilio and Claude.
`BUILD-LOG.md` lists what they found and what changed. Where it stands:

- **Access:** the last audit (Fri Dec 25) found no way to read, change or listen to another owner's business or calls.
- **Verdict:** no critical or high security finding is open for the public demo with "call me" off.
- **The live server**, checked Fri Dec 25: a faked address is ignored, the port behind the front door is shut, and other
  websites can't use the site's API.
- **Not tested:** a real Twilio call, heavy load, and how the hosts behave under attack.

## How the money is protected

- Every model request sets aside its worst-case cost first, against `CAP_MODEL_USD_PER_DAY`.
- Every call holds time against `CAP_CALL_MINUTES_PER_DAY`: 30 seconds while it connects, then its longest possible length.
  A last goodbye can run a few seconds over. Calls we start stop at two thirds of the day, so customers can still ring in.
- Limits per visitor, per address and per phone number sit on top. One address gets 60 drafts and practice calls a day.
- Deepgram's voice and listening in practice calls count against `CAP_MODEL_USD_PER_DAY` too. Its key stays on the voice
  server: the page sends its microphone over the practice call's own connection, and only sentences the agent really says
  are spoken. Every request asks Deepgram not to keep the sound or the words (`mip_opt_out`). Its docs say they're then
  not stored after the reply, and that usage records without sound or words stay for 90 days or more. The practice page
  tells visitors about Deepgram.
- Each practice call asks Deepgram for one sentence at a time and may only send sound in the pieces our page makes.
- These are our own limits. Also set a spend limit in the Anthropic Console, and usage triggers and voice geographic
  permissions in the Twilio console.

## Before a public launch

- [ ] `INTERNAL_API_TOKEN` is a long random string, the same in the web app and the voice server.
- [ ] `CALL_ME_ENABLED` stays `false`. Nobody checks that a number belongs to the visitor who types it.
- [ ] Twilio voice geographic permissions allow only the countries we mean to call. Puerto Rico and Alaska share +1.
- [ ] Spend limits are set in both consoles.
- [ ] `CLIENT_IP_HEADER` is set, and the check in `docs/DEPLOY.md` shows a visitor can't fake their address.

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
- On a callback, a day or time that isn't the owner's is stopped and theirs is said instead. Any bare hour counts as a
  time ("No, it's 5"), but it only knows the wordings we and the reviewer thought of, in English, Hindi and Spanish.
- Every connection has one limit (`apps/voice/src/limits/sockets.ts`), and one that breaks a rule is cut in a second.
- One address may make 120 requests a minute and keep 12 lines open (`apps/voice/src/limits/addresses.ts`), but only when
  `CLIENT_IP_HEADER` names a header the host sets itself. Checked through the Cloudflare tunnel: 120 of 130 got through,
  and made-up addresses were refused. IPv4 and IPv6 count apart, so one visitor can have both shares. A flood from many networks at once is still the host's job.
- On a callback, "tomorrow at 3:30" is replaced by the owner's own wording even when it's right, because the rule doesn't
  know today's date. The customer still hears the correct time.
- A request that isn't finished in 10 seconds is dropped, and a visitor's connection closes as soon as it's answered.
  Without either, one address could hold enough connections open to keep every phone call out; the reviewer found both
  before anything was deployed. We tested against Node's own limit on connections, not the host's.
- Our website asks on its visitors' behalf, so each visitor gets 240 of those requests a minute and 12 at once. That's
  enough for three windows watching a live call. Five behind one address, such as one office, get an error page. Before
  that, one visitor could load enough pages to crash the voice server; also found before anything was deployed.
- Saved calls may take about 5 MB together, and about 2,000 are kept. Room is checked when a call starts, so calls still
  going can take it a little over. A normal call is about 2 KB. When it's full, tries of the
  shared demo go first and customers' phone calls last, each time from whoever takes up the most room. Saved businesses can add about 21 MB more, which slows each save.
- People who hide their number share two thirds of the day's minutes, because one person could be all of them.
- Visitors connect to Caddy, which stands in front of the voice server and closes connections that stay silent for 30
  seconds, or take over 5 to say what they want (`apps/voice/deploy/Caddyfile`). Nothing limits how many one address may open there, so someone opening thousands could
  use up the server's memory and keep calls out. Stopping that is the host's job.
- Telling a recording from a person is a guess. When unsure, the owner is told so and can have the customer
  called again, within the daily limit for one number.
- The price, promise and danger rules are word patterns in three languages. They blocked every lie in our tests, which we
  wrote ourselves; new wording can get through. So can one of the owner's real prices said about the wrong service, when the
  sentence doesn't name the service plainly.
