# ToneSync: product proposal (draft)

*A one-page pitch for messaging-platform product teams. Fill in the study numbers once you have them.*

## The problem

Text strips out tone of voice. Short replies ("Fine.", "k", "Where are you?") and sarcasm are easy to misread, and emoji have drifted in meaning (😭 for "relatable", 💀 for "funny"). Misreadings cause needless arguments and, for many people, real anxiety about how a message will land, especially for neurodivergent users who already find implicit cues hard.

## The feature

An optional, one-tap **intent tag** on any message: Joking, Serious, Sarcastic, Just checking, Annoyed, Worried, Excited or Genuine, with an optional short note. It shows as a small label + icon + colour accent. Receivers can tap **Ask tone** on an untagged message to ask the sender how they meant it.

## Why it fits existing messengers

- Lives in the existing reaction/reply affordances; no new surface.
- Stored as message metadata; text is unchanged, so end-to-end encryption, search and backups are unaffected (the tag is encrypted with the message).
- Degrades to plain-text indicators (`/j`, `/s`) for clients that don't support it.
- Sender-declared only; no sentiment analysis of private messages required.

## Evidence

- Working prototype: <link to deployed demo>
- Open-source implementation: <link to GitHub repo>
- Reading study: N = __, accuracy without tags __%, with tags __%; confidence __ → __ (see results).
- Field pilot: __ pairs, __% of messages tagged, __ Ask-tone requests.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Tag used as an excuse ("it was tagged Joking") | Framed as intent, not instruction, in the UI copy |
| Clutter | Optional, subtle accent, no background colours |
| Colour meanings vary by culture / colour blindness | Label + icon always shown; colour-blind-safe palette |
| Pressure to tag everything | No tag is the default; nudge only on very short replies |

## Ask

A conversation with the messaging/composer team about piloting intent tags behind a feature flag.

> Before sending anything to a company, check its unsolicited-idea submission policy. Many will not review ideas from outside, and publishing the concept openly (as this repo does) is often the cleaner route.
