# ToneSync tone-tag spec (v1)

A small, platform-independent format for attaching a sender's intended tone to a message. Any messaging app could adopt it; ToneSync is the reference implementation.

## Principles

- **Metadata, not content.** The tag is stored next to the message. It never modifies the text.
- **Sender-declared.** Only the sender sets a tag. Software may *suggest* adding one, never set it.
- **Optional.** No tag is a valid, common state.
- **Accessible.** Clients must show the label (text) and should show the icon; colour is an extra cue, never the only one.
- **Degrades to plain text.** Every tag has a classic text tone indicator so it survives copy/paste or a client that doesn't support the spec.

## Message shape

```json
{
  "id": 42,
  "senderId": 7,
  "body": "Where are you?",
  "tone": "worried",
  "toneNote": "it's getting late",
  "toneSource": "sent",
  "askState": null,
  "createdAt": "2026-12-11T19:02:00.000Z"
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `tone` | tone id or `null` | The sender's declared intent |
| `toneNote` | string ≤ 60 chars or `null` | Optional nuance, e.g. "annoyed, not angry". Only allowed with a `tone`. |
| `toneSource` | `"sent"` \| `"asked"` \| `null` | Whether the tag was chosen at send time or in answer to an Ask-tone request |
| `askState` | `null` \| `"pending"` \| `"answered"` | Ask-tone lifecycle |

## Vocabulary

| id | Label | Meaning | Plain-text indicator | Colour (Okabe-Ito) |
| --- | --- | --- | --- | --- |
| `joking` | Joking | Not serious, meant to be funny | `/j` | `#E69F00` |
| `serious` | Serious | I mean this literally, please take it seriously | `/srs` | `#0072B2` |
| `sarcastic` | Sarcastic | I mean the opposite of what the words say | `/s` | `#CC79A7` |
| `checking` | Just checking | A neutral question, no pressure | `/nm` | `#56B4E9` |
| `annoyed` | Annoyed | I'm a bit frustrated about this | `/ann` | `#D55E00` |
| `worried` | Worried | I'm concerned and asking because I care | `/wor` | `#8E6BD8` |
| `excited` | Excited | I'm genuinely thrilled | `/ex` | `#E6C200` |
| `genuine` | Genuine | Sincere, no hidden meaning | `/gen` | `#009E73` |

The machine-readable version is served at `GET /api/tones` and lives in [`shared/tones.ts`](../shared/tones.ts).

## Ask-tone flow

1. Reader sees an untagged message from someone else and sends `ask` → `askState = "pending"`. The sender is notified.
2. Sender answers with a tone (and optional note) → `tone` set, `toneSource = "asked"`, `askState = "answered"`. Both sides update.
3. A message that already has a tone can't be asked about. Only the reader can ask; only the sender can answer.

## Plain-text fallback

`toPlainText(body, tone, note)` → `"Fine. /j"` or `"Fine. /ann (not angry)"`.

## Why these eight

They cover the most common real misreadings: jokes taken seriously, sarcasm taken literally, neutral questions read as pressure ("Where are you?"), and short replies read as cold ("Fine."). The set is small on purpose so it can be learned at a glance. Custom tags and mixed tones are on the roadmap as an extension, not a replacement.
