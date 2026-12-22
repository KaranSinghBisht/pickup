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

## Still to measure on real calls

- How Hindi and Spanish sound, and how well mixed Hindi and English is transcribed.
- Switching language mid-call.
- Time from the end of the caller's speech to our first words. Every call record stores this as `replyMs`.
- Model cost per minute.
