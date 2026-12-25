# Build log

Who built what, and when (IST). All of Pickup was started on Tue Dec 22, 2026.

| Date | Agent | Work |
|---|---|---|
| Tue Dec 22 | Claude Code (Opus 5.6) | Workspace, shared core: business profile, call records, languages, fixed lines, rules for prices, promises, emergencies and abuse, API contract, tests |
| Tue Dec 22 | Claude Code (Opus 5.6) | Web app: landing page, setup, practice call, messages, decisions, call-me form |
| Tue Dec 22 | Claude Code (Opus 5.6), second agent | Voice server: agent, scripted stand-in for Claude, Claude and Twilio connections, callbacks, limits, file store, scripted-caller eval; wider price and promise rules |
| Tue Dec 22 | Claude Code (Opus 5.6) | Setup rework after looking at six other products' first screens: steps, a summary with edit-in-place, live preview |
| Tue Dec 22 | Claude Code (Opus 5.6) | First full calls in the browser in English, Hindi and Spanish; fixes: decisions use the business's time zone, one bubble per reply |
| Tue Dec 22 | Claude Code (Opus 5.6), separate reviewer | Security review: ten findings, each reproduced or read in the code |
| Tue Dec 22 | Claude Code (Opus 5.6), second agent | Fixes for all ten, plus voicemail detection and the danger line in the owner's message |
| Tue Dec 22 | Claude Code (Opus 5.6) | Content security policy, origin check, call-me switch, launch rehearsal on a production build |
| Tue Dec 22 | Claude Code (Opus 5.6), separate reviewer | Re-test of the security fixes, with nine points still open |
| Tue Dec 22 | Claude Code (Opus 5.6), second agent | Eight of the nine fixed: limits that turned real customers away, voicemail mistakes, promises on callbacks, storage limits. The ninth is in `SECURITY.md` |
| Tue Dec 22 | Claude Code (Opus 5.6), separate reviewer | Last check: nothing left that should stop a public demo with call-me off; three points to fix before calling out |
| Tue Dec 22 | Claude Code (Opus 5.6) | Fixed those three: stated times, possible recordings, a full store. `pnpm audit` found no known vulnerabilities |
| Wed Dec 23 | Claude Code (Opus 5.6) | First real Claude conversations (three eval runs, three browser journeys) and fixes for what they showed; the eval now measures a real model; Twilio number connected through a temporary tunnel |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Re-check of the last fixes and the real-Claude changes: three medium and four low findings |
| Wed Dec 23 | Claude Code (Opus 5.6) | Fixed all seven: times on callbacks are read as times, recordings that keep talking, daily limits for new businesses, demo tries dropped first, known hosts only |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Sent its test sentences: 32 ways to agree to a day, 16 ordinary ones, 20 wrong times, 15 greetings, 3 real yes answers |
| Wed Dec 23 | Claude Code (Opus 5.6) | Fixed what they showed, turned them into tests, and added "Call them again" and "Change your answer" for callbacks without a clear answer |
| Wed Dec 23 | Claude Code (Opus 5.6) | The backup script no longer takes "okay, how much will it cost?" as a yes; Claude no longer says another time back to the customer |
| Wed Dec 23 | Claude Code (Opus 5.6) | Practice calls can use Deepgram: a natural voice in English and Spanish, and an open microphone that works out the language. Off until `DEEPGRAM_API_KEY` is set |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Second re-check: promises beside a "no", ordinary callback sentences replaced, practice places per full IPv6 address |
| Wed Dec 23 | Claude Code (Opus 5.6) | Fixed those: rules now judge each part of a sentence, and callbacks allow small talk, lengths of time and passing on a request |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Found that a flooded practice call could freeze the voice server, and suggested a fix |
| Wed Dec 23 | Claude Code (Opus 5.6) | Reproduced it, found it also worked without a call, and put one limit on every connection |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Reviewed the Deepgram code and callbacks: a microphone that could stay on, greetings saved as a yes, too many voice requests at once |
| Wed Dec 23 | Claude Code (Opus 5.6) | Fixed those, and rebuilt how callbacks spot a wrong day or time |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Fourth look: promises and wrong times hidden behind an excuse ("No doubt", "I've noted your visit for Monday"), with a suggested fix |
| Wed Dec 23 | Claude Code (Opus 5.6) | Applied it, and closed the three wordings it still missed |
| Wed Dec 23 | Claude Code (Opus 5.6) | Limited how many pieces one message may come in, and ended listening with the call. Both found by the separate reviewer |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Callbacks no longer mistake "two or three hours", an address or "have a lovely weekend" for another visit time |
| Wed Dec 23 | Claude Code (Opus 5.6) | A limit on requests and open lines for each address, and the files and steps for hosting on Fly.io and Vercel (not deployed) |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Unfinished requests are dropped, so they can't keep phone calls out. Two gaps in the limit for each address closed |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | A visitor's connection closes once it's answered, and Twilio's share per address is halved, so one visitor can't keep phone calls out |
| Wed Dec 23 | Claude Code (Opus 5.6) | Small leaks are no longer marked urgent for the owner; burst pipes still are. Measured with real Claude |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | Limits on what one visitor can ask through our website, on the size of saved calls, and on callers who hide their number |
| Wed Dec 23 | Claude Code (Opus 5.6), separate reviewer | "Try again" on the error page now asks the server again. When storage is full, whoever takes up the most room loses calls first |
| Wed Dec 23 | Claude Code (Opus 5.6) | README rewritten for what Pickup is now, and a first draft of the SLAY HACKS write-up |
| Thu Dec 24 | Claude Code (Opus 5.6) | Screenshots for SLAY. Reading those calls showed four flaws, now fixed: "I've noted your visit for today" passed as harmless, two harmless lines about discounts were stopped, "Best time" stayed empty, and hanging up early left a browser error |
| Thu Dec 24 | Claude Code (Opus 5.6), separate reviewer | Found that one of those fixes let real discounts through ("any discount of 20%"), and that the visit rule stopped some ordinary sentences. Both fixed the same morning |
| Thu Dec 24 | Claude Code (Opus 5.6) | A 2-minute film for SLAY from recordings of the product, with an AI voice (Kokoro) and subtitles. No phone call in it |
| Fri Dec 25 | Claude Code (Opus 5.6) | A new 2-minute film: Blender animation around recordings of the product, AI voices (Kokoro), and sound effects made in code. The Blender tools were adapted from our own earlier film. Also a fresh run of the 15 test callers, and drafts for GenHacks and ForgeHacks |
| Fri Dec 25 | Claude Code (Opus 5.6), helper agent | Redesigned the owner's dashboard and the practice-call screen: inbox and message side by side, counts, a strip showing who spoke when, one-tap days and times, a green card when the customer agrees, and a timeline of the job |
| Fri Dec 25 | Claude Code (Opus 5.6), separate reviewer | Reviewed the new dashboard: answering a message on a wide screen opened another customer's, and thirteen smaller points |
| Fri Dec 25 | Claude Code (Opus 5.6) | Fixed the first and most of the rest, with tests |
| Fri Dec 25 | Claude Code (Opus 5.6) | The film again, more realistic: two sunny Blender kitchens, smartphones showing the real app, new recordings of the new dashboard |
| Fri Dec 25 | Claude Code (Opus 5.6) | Put Pickup online: the voice server on AWS Lightsail, the website on Vercel. Checked with a real Spanish practice call on the live site |
| Fri Dec 25 | Claude Code (Opus 5.6) | A new homepage: scrolling flies through a Blender kitchen to the ringing phone, an example call plays out loud while its message fills in, and visitors can try the rules and the three answers. VoxSol's site, also ours, was the reference |
