# ToneSync

**Same words. Say how you mean them.**

Text messages lose tone of voice. "Fine." can mean *fine*, *I'm annoyed*, or *lol ok*. Emojis don't fix it any more, because 😭 now means "this is relatable" as often as it means "I'm crying".

ToneSync is a real-time chat app that adds a small, optional **intent layer** to messaging:

- **Intent tags.** Before sending, tap one of 8 tags (Joking, Serious, Sarcastic, Just checking, Annoyed, Worried, Excited, Genuine). The message text never changes; the tag travels with it as metadata and shows as a label, an icon and a thin colour accent.
- **Optional note.** Add a few words to a tag, like *Annoyed · not angry, just tired*.
- **Ask tone.** If a message arrives untagged, the reader can tap **Ask tone**. The sender gets a one-tap prompt to answer, and the tag then shows *answered when asked*.
- **Curt-message nudge.** Very short replies like "Fine.", "k" or "Where are you?" get a gentle "this can read as curt, add a tag?" hint. You can always send anyway.
- **Tone stats.** A per-conversation panel showing how often each person tags, which tones they use, and how many Ask-tone requests were answered.
- **Reading study built in.** `/study` runs a 16-message tone-reading test across four display conditions, and `/study/results` summarises it (with a CSV export) so the idea can be tested with real people, not just argued for.

![Chat with tone tags](docs/screenshots/chat.png)

| Ask tone, from the sender's side | Mobile | Reading study |
| --- | --- | --- |
| ![Ask tone](docs/screenshots/ask-tone.png) | ![Mobile](docs/screenshots/mobile.png) | ![Study](docs/screenshots/study.png) |

## Design principles

1. **Sender-declared, never inferred.** A tag is what the sender *intends*. The app never guesses someone's feelings. The curt nudge only suggests adding a tag.
2. **Never colour alone.** Every tag shows a text label and an icon as well as a colour, and the palette is the colour-blind-safe Okabe-Ito set. Light and dark mode are both supported.
3. **Subtle, not loud.** A thin accent and a small pill, not a red chat background, so a conversation with mixed moods stays readable.
4. **Intent, not instruction.** A tag says "this is how I mean it", not "this is how you must feel about it". Tagging something hurtful as *Joking* doesn't make it OK, and the tag guide in the app says so.
5. **Interoperable.** Each tag maps to a classic text tone indicator (`/j`, `/s`, `/srs`…), so tagged messages degrade gracefully to plain text. See the [tone-tag spec](docs/tone-tag-spec.md).

## Quick start

Requires **Node.js 22.13+** (ToneSync uses Node's built-in SQLite, so there's no database to install).

```bash
git clone <your-repo-url> tonesync
cd tonesync
npm install
npm run dev
```

Open http://localhost:5173 and click **I'm Alex**. Open a private window, click **I'm Sam**, and chat with yourself in real time. Or create real accounts and start a chat by username.

### Production build

```bash
npm run build      # builds the React client and bundles the server
JWT_SECRET=change-me npm start   # serves API + websocket + client on :3001
```

### Tests

```bash
npm test           # 33 API, Ask-tone flow, validation, nudge and study tests
npm run typecheck
```

## Deploy

- **Render:** `render.yaml` is included. Create a new Blueprint from this repo and it deploys as a single free web service (data resets on redeploy unless you add a disk).
- **Docker:** `docker build -t tonesync . && docker run -p 3001:3001 -e JWT_SECRET=change-me -v tonesync-data:/data tonesync`
- Any host that runs Node 22 works: `npm ci && npm run build && npm start`.

Environment variables are listed in [`.env.example`](.env.example).

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Client | React 19, TypeScript, Vite, Tailwind CSS 4 | Fast to build, easy to read |
| Realtime | Socket.IO | Reliable websockets with fallback |
| Server | Node 22, Express 5, Zod validation | One small service |
| Database | SQLite via `node:sqlite` | Zero setup; swap for Postgres when scaling |
| Auth | bcrypt password hashes + JWT | Simple and self-contained |
| Tests | Vitest + Supertest | API and logic coverage |

## Project structure

```
shared/        Tone vocabulary, curt-message heuristic, study items (used by client and server)
server/src/    Express API, Socket.IO, SQLite schema, demo seed
server/test/   API tests
client/src/    React app: chat, tone picker, Ask tone, stats, study pages
docs/          Tone-tag spec, study protocol, product proposal, screenshots
```

## API overview

| Method | Path | What it does |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Create account / sign in, returns a JWT |
| POST | `/api/auth/demo` | One-click demo sign-in (only when `DEMO_MODE` is on) |
| GET | `/api/conversations` | Your chats, newest first |
| POST | `/api/conversations` | Open a chat with `{ username }` |
| GET/POST | `/api/conversations/:id/messages` | Read / send `{ body, tone?, toneNote? }` |
| POST | `/api/messages/:id/ask` | Reader asks how an untagged message was meant |
| POST | `/api/messages/:id/answer` | Sender answers with `{ tone, toneNote? }` |
| GET | `/api/conversations/:id/stats` | Tone stats for a chat |
| GET | `/api/tones` | The tone-tag spec as JSON |
| GET/POST | `/api/study/session`, `/api/study/responses` | Reading study |
| GET | `/api/study/results[?format=csv]` | Study summary or raw CSV |

Socket events: `message:new`, `message:updated`, `typing`.

## Research context

People already use text tone indicators (`/j`, `/s`, `/srs`) in some online communities. Recent research on explicit tone indicators for neurodivergent users found they reduced the effort of interpreting tone and increased confidence, but didn't always improve accuracy, and other work finds that everyday text tone is understood correctly more often than people assume. So ToneSync's claim is deliberately modest: **it helps in the ambiguous cases (sarcasm, short replies, jokes taken seriously) and should make readers more confident and less anxious.** The built-in study is there to test exactly that. See [docs/study-protocol.md](docs/study-protocol.md).

## Roadmap

- [x] Core chat with intent tags, notes, Ask tone, curt nudge, stats
- [x] Reading study with counterbalanced conditions and CSV export
- [ ] Run the study with ~40 people and publish results
- [ ] Group chats
- [ ] Custom tags and mixed tones (e.g. *bittersweet*)
- [ ] Optional on-device AI suggestion ("this might read as harsh, add a tag?"), always confirmed by the sender
- [ ] Browser extension that adds tags to existing web messengers via the plain-text indicators

## License

MIT. See [LICENSE](LICENSE).
