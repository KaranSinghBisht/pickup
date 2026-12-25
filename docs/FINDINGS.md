# Findings

What we checked, how, and when (IST). "Docs" means read in Twilio's or Deepgram's documentation, not yet heard on a
real call.

## Tue Dec 22, 2026: from the docs

| Question | Answer | Status |
|---|---|---|
| Can the agent detect the caller's language by itself? | Yes, with `<Language code="multi">`. It needs Deepgram for listening and ElevenLabs for speaking; any other provider ends the session with an error | Docs |
| Hindi and Spanish? | Both have default ElevenLabs voices (`hi-IN`, `es-US`, `es-ES`) and Deepgram Nova-3 transcription. Deepgram Flux lists both too | Docs; not heard yet |
| Tamil, Telugu, Marathi, Bengali? | Listed for Deepgram Nova-3, not for Flux. Voices need checking by ear | Docs |
| Conversation Relay price | $0.07 a minute, plus the call itself | Pricing page |
| US local number | $1.15 a month. Receiving $0.0085 a minute, calling the US $0.0140 | Pricing page |
| Browser calls | $0.0040 a minute | Pricing page |
| Calling an Indian mobile | $0.0496 a minute | Pricing page |
| Account step before the first call | Accept the "Predictive and Generative AI/ML Features Addendum" in the Twilio console | Docs |
| Swearing | Twilio masks it by default (`profanityFilter`), which would hide abuse from our rule, so we turn it off | Docs |

So before model tokens, a minute costs about $0.079 on the US number, $0.074 in the browser, and $0.120 on a "call me"
to an Indian mobile.

## Wed Dec 23, 2026: real Claude, typed callers

From `pnpm eval --claude`: 15 scripted callers in English, Hindi and Spanish, run from a Mac in India. No phone or sound
involved, so listening and speaking time come on top. "First words" is when Claude starts writing. Nothing is spoken until
its first sentence is complete and checked, so callers wait a little longer than this.

| Question | Measured |
|---|---|
| Time until Claude's first words (`claude-haiku-5-5`, 68 replies a run) | Half within 0.72 to 0.75 s, 95% within 0.88 to 1.39 s, over three runs |
| The same, Thu Dec 24, with the full test suite and a web build running beside it | Half within 0.93 s, 95% within 1.35 s |
| The same, Fri Dec 25, 8:47 PM, with two film renders running beside it. All 15 calls went as expected, no made-up price or promise found, $0.13 | Half within 0.94 s, 95% within 1.46 s |
| Time to write the owner's message (`claude-sonnet-5-6`) | Half within 2.5 s (3.2 s on the first run) |
| Time to draft a business from one sentence | 2.9 to 4.2 s, four drafts |
| Claude's cost | About $0.008 a call, message included. About $0.008 a draft |
| Times Claude failed and the script took over | 0 in three runs |
| Made-up prices or promises the caller heard | 0 found by the grader. Reading the calls turned up one it missed, "tomorrow works", now blocked |
| Calls that went as expected | First run 7 of 15: seven of the eight misses were the grader wanting the caller's own words where Claude had translated or reworded them, one was Claude asking for a street address until the call was lost. After the fixes 15, then 14 of 15 (one goodbye without hanging up) |

Our Claude account allows only so many requests at once: 12 short ones together were fine, 64 were mostly refused ("Number
of concurrent requests"), and the script answered instead. That could happen with many callers at the same moment. The
limit rises with the account's usage tier. The scripted callers run five calls at a time, and refusals are counted.

Also checked through the public address: requests without Twilio's signature are refused, signed ones get the right
answer. Twilio won't let a number call itself (error 21216), so the first real call has to ring a person.

## Wed Dec 23, 2026: Deepgram for practice calls (from its docs, not heard yet)

| Question | Answer |
|---|---|
| Can it be the voice of real phone calls? | No. Conversation Relay speaks with ElevenLabs, Google or Amazon only. It already listens with Deepgram, billed by Twilio |
| Voices | Aura-2 speaks English and Spanish, among others. No Hindi, so the browser's own voice says those lines |
| Listening | Nova-3 with `language=multi` hears English, Hindi and Spanish on one line and tags each word's language |
| Price | $0.03 per 1,000 characters spoken, $0.0058 a minute heard. New accounts get $200 of credit |
| At once | 15 sentences being made at the same time on pay-as-you-go |

Tested in Chrome with a pretend microphone and a pretend Deepgram. Still to check with a real key: how it sounds, how
long the first sound takes, whether it hears its own voice through speakers, and mixed Hindi and English.

## The urgent mark on a message (Wed Dec 23, real Claude, no phone)

One test call marked a kitchen leak wanted "today if possible" as an emergency. Claude had been told "emergency for danger
or damage happening now", and a leak fits that. The new wording is in `apps/voice/src/brain/claude/notes.ts`. Each call was
written up 8 times with each wording:

| The caller | Right answer | Old wording | New wording |
|---|---|---|---|
| Kitchen sink is leaking, today if possible | soon | 7 of 8 | 8 of 8 |
| Water leaking under the sink, today if you can | soon | 0 of 8 | 8 of 8 |
| The same in Spanish | soon | 0 of 8 | 8 of 8 |
| Burst pipe, water going everywhere, today if possible | emergency | 8 of 8 | 8 of 8 |

A wider set of 12 calls in English, Spanish and Hindi, from burst pipes to "no rush", were right 36 times out of 36. We wrote
all of these ourselves.

## Still to measure on real calls

- How Hindi and Spanish sound, and how well mixed Hindi and English is transcribed.
- Switching language mid-call.
- Time from the end of the caller's speech to our first words. Every call record stores part of it as `replyMs`: from the
  caller's words arriving at our server to our first checked sentence leaving it. Listening and speaking time come on top.
- Model cost per minute.
