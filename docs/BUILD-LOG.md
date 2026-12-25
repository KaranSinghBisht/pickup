# Build log

Who built what, and when (IST). All of Pickup was started on Tue Dec 22, 2026, by a solo student directing AI coding agents.

Everything here was written by **Claude Code (Opus 5.6)**, in three roles:

- **Main:** the session the student talks to. It plans, builds and decides what to fix.
- **Helper:** a second agent building one part at the same time.
- **Reviewer:** a separate agent that attacks or reads the work and didn't write it.

On Fri Dec 25, **Codex** (OpenAI) also reviewed the public code. It wrote none of it.

## Tue Dec 22: the whole path, with no keys

| Who | Work |
|---|---|
| Main | Workspace and shared core: business profile, call records, languages, fixed lines, the rules for prices, promises, emergencies and abuse, the API contract, tests |
| Main | Website: landing page, setup, practice call, messages, decisions, call-me form |
| Helper | Voice server: the agent, the scripted stand-in for Claude, Claude and Twilio connections, callbacks, limits, file store, the scripted-caller eval, wider price and promise rules |
| Main | Setup reworked after looking at six other products' first screens: steps, a summary with edit-in-place, live preview |
| Main | First full calls in the browser in English, Hindi and Spanish. Fixes: decisions use the business's time zone, one bubble per reply |
| Main | Content security policy, origin check, call-me switch, launch rehearsal on a production build |

**Security, three rounds that night**

| Who | Work |
|---|---|
| Reviewer | First review: ten findings, each reproduced or read in the code |
| Helper | Fixed all ten, plus voicemail detection and the danger line in the owner's message |
| Reviewer | Re-test: nine points still open |
| Helper | Fixed eight: limits that turned real customers away, voicemail mistakes, promises on callbacks, storage limits. The ninth is in `SECURITY.md` |
| Reviewer | Last check: nothing left that should stop a public demo with call-me off; three points to fix before calling out |
| Main | Fixed those three: stated times, possible recordings, a full store. `pnpm audit` found no known vulnerabilities |

## Wed Dec 23: real Claude, and trying to break it

| Who | Work |
|---|---|
| Main | First real Claude conversations (three eval runs, three browser journeys) and fixes for what they showed. The eval now measures a real model. Twilio number connected through a temporary tunnel |
| Main | "Call them again" and "Change your answer" for callbacks without a clear answer. The backup script no longer takes "okay, how much will it cost?" as a yes; Claude no longer says another time back to the customer |
| Main | Practice calls can use Deepgram: a natural voice in English and Spanish, and an open microphone that works out the language. Off until `DEEPGRAM_API_KEY` is set |
| Main | Small leaks are no longer marked urgent for the owner; burst pipes still are. Measured with real Claude |
| Main | A limit on requests and open lines for each address, and the files and steps for hosting on Fly.io and Vercel (not deployed) |
| Main | README rewritten, and a first draft of the SLAY HACKS write-up |

**What the reviewer found, and what changed**

| Found by the reviewer | Fixed |
|---|---|
| Three medium and four low points in the last fixes and the real-Claude changes | Times on callbacks are read as times, recordings that keep talking, daily limits for new businesses, demo tries dropped first, known hosts only |
| Test sentences: 32 ways to agree to a day, 16 ordinary ones, 20 wrong times, 15 greetings, 3 real yes answers | What they showed is fixed, and they are now tests |
| Promises beside a "no", ordinary callback sentences replaced, practice places per full IPv6 address | Rules judge each part of a sentence. Callbacks allow small talk, lengths of time and passing on a request |
| A flooded practice call could freeze the voice server | Reproduced, found to work without a call too, and closed with one limit on every connection |
| In the Deepgram code and callbacks: a microphone that could stay on, greetings saved as a yes, too many voice requests at once | Fixed, and callbacks spot a wrong day or time in a new way |
| Promises and wrong times hidden behind an excuse ("No doubt", "I've noted your visit for Monday") | Suggested fix applied, and the three wordings it still missed closed |
| One message could come in too many pieces, and listening could outlive the call | Both limited |
| "Two or three hours", an address or "have a lovely weekend" taken for another visit time | No longer mistaken |
| Unfinished requests could keep phone calls out, and the limit per address had two gaps | Unfinished requests are dropped, gaps closed |
| One visitor could still keep phone calls out | A visitor's connection closes once it's answered, and Twilio's share per address is halved |
| One visitor could ask too much through our website, saved calls could grow, and hidden callers had no limit | Limits on all three |
| "Try again" didn't ask the server again, and a full store dropped the wrong calls | It asks again, and whoever takes up the most room loses calls first |

## Thu Dec 24: reading the calls

| Who | Work |
|---|---|
| Main | Screenshots for SLAY. Reading those calls showed four flaws, now fixed: "I've noted your visit for today" passed as harmless, two harmless lines about discounts were stopped, "Best time" stayed empty, and hanging up early left a browser error |
| Reviewer | Found that one of those fixes let real discounts through ("any discount of 20%"), and that the visit rule stopped some ordinary sentences. Both fixed the same morning |
| Main | A 2-minute film for SLAY from recordings of the product, with an AI voice (Kokoro) and subtitles. No phone call in it |

## Fri Dec 25: a new dashboard, a film, and online

| Who | Work |
|---|---|
| Main | A new 2-minute film: Blender animation around recordings of the product, AI voices (Kokoro), and sound effects made in code. The Blender tools were adapted from our own earlier film. Also a fresh run of the 15 test callers, and drafts for GenHacks and ForgeHacks |
| Helper | Redesigned the owner's dashboard and the practice-call screen: inbox and message side by side, counts, a strip showing who spoke when, one-tap days and times, a green card when the customer agrees, and a timeline of the job |
| Reviewer | Reviewed the new dashboard: answering a message on a wide screen opened another customer's, and thirteen smaller points |
| Main | Fixed the first and most of the rest, with tests |
| Main | The film again, more realistic: two sunny Blender kitchens, smartphones showing the real app, new recordings of the new dashboard |
| Main | Put Pickup online: the voice server on AWS Lightsail, the website on Vercel. Checked with a real Spanish practice call on the live site |
| Main | A new homepage: scrolling flies through a Blender kitchen to the ringing phone, an example call plays out loud while its message fills in, and visitors can try the rules and the three answers. VoxSol's site, also ours, was the reference |

**Late evening: outside eyes on the whole repo**

| Who | Work |
|---|---|
| Reviewers (four Claude agents, and Codex) | Read a fresh copy from GitHub as a hackathon judge, a security auditor, a code reviewer and a first-time visitor. They found emergencies missed after a "no", promises that got past the rules, prices said without a currency, a failed disk write that could stop the voice server, and claims in our own documents that went further than the code |
| Main and a helper | Fixed what they found in the rules and the voice server, with tests first |
| Helper | Checks on every push (GitHub Actions), a linter, a README that leads with the evidence, and corrected documents |
| Main | The homepage's second version, around a 3D phone. Its body, lights and motion are adapted from VoxSol, the student's own project, where they were written the same day |
| Reviewer, then Main | Reviewed the new homepage and practice calls: nothing serious, fifteen smaller points, all fixed the same night |
