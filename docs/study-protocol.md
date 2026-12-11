# Reading study protocol

**Question:** Do explicit, sender-declared tone indicators help people read the intended tone of short, ambiguous messages? And which display works best: colour, label, or both?

## Design

- **Within-subjects, 4 conditions:** `none` (plain message), `color` (coloured accent + colour key), `label` (text label + icon, no colour), `both` (colour + label + icon, the ToneSync design).
- **16 items:** 8 message texts, each used twice with different intended tones (e.g. "Fine." as *annoyed* and as *joking*), each with one line of context. Items are in [`shared/study.ts`](../shared/study.ts).
- **Counterbalancing:** Latin square. Participant *k* sees item *i* in condition *(i + k) mod 4*. Every 4 participants cover every item in every condition; each participant sees 4 items per condition. Item order is shuffled per participant.
- **Measures per item:** chosen tone (8 options, shown without colour), confidence 1–5, response time.

## Running it

1. Deploy the app (or run it locally on a shared network).
2. Send participants to `/study`. It takes about 5 minutes. No name or email is collected; each run gets a random ID.
3. Watch progress at `/study/results` (set `STUDY_ADMIN_KEY` and use `/study/results?key=...` to keep it private).
4. Download the CSV for analysis.

Aim for **40+ participants** (a multiple of 4 keeps the design balanced).

## Analysis plan

- **Accuracy** (chose the intended tone) by condition: mixed-effects logistic regression with random intercepts for participant and item; or, simpler, a paired comparison of per-participant accuracy between `none` and `both`.
- **Confidence** by condition: same structure, linear model.
- **Colour vs label:** compare `color`, `label` and `both` to see whether colour adds anything over the label.
- **Response time:** check that indicators don't slow reading down.

## What to expect, honestly

`label` and `both` should be near the ceiling for accuracy, because the label effectively states the answer. That is the point of the feature, but it means accuracy alone is a weak test. The more interesting results are:

- how far `none` falls below the others on the ambiguous items (the size of the problem),
- whether `color` alone works at all (it probably needs a learned legend),
- confidence and speed.

Prior work on tone indicators found gains in confidence and reduced effort more than in raw accuracy, so report confidence as a main outcome.

## Follow-up: field pilot

A one-week pilot with 5–10 pairs of friends using the chat, then a short survey: How often did you tag? Did Ask tone ever prevent a misunderstanding? Did tags ever feel like pressure? Tone stats give the usage numbers.

## Ethics

Anonymous, voluntary, can stop any time; nothing is saved until the last item. If you run this through a university, check whether it needs ethics review.
