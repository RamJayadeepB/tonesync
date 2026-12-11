import express, { type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import type { DB } from "./db";
import { checkPassword, hashPassword, requireAuth, signToken } from "./auth";
import {
  MESSAGE_MAX,
  TONES,
  TONE_IDS,
  TONE_NOTE_MAX,
  TONE_SPEC_VERSION,
  mightReadAsCurt,
  type ToneId,
} from "../../shared/tones";
import { STUDY_CONDITIONS, STUDY_ITEMS, conditionFor } from "../../shared/study";

/** Called whenever something changes that connected clients should see. */
export type Notify = (userIds: number[], event: string, payload: unknown) => void;

export interface AppOptions {
  db: DB;
  jwtSecret: string;
  /** Enables one-click demo accounts (alex / sam). */
  demoMode?: boolean;
  /** If set, study results require ?key=<this>. */
  studyAdminKey?: string;
  notify?: Notify;
}

// ---------- row shapes ----------
interface UserRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  color: string;
}
interface ConvRow {
  id: number;
  user_a: number;
  user_b: number;
  created_at: string;
}
interface MsgRow {
  id: number;
  conversation_id: number;
  sender_id: number;
  body: string;
  tone: ToneId | null;
  tone_note: string | null;
  tone_source: "sent" | "asked" | null;
  ask_state: "pending" | "answered" | null;
  created_at: string;
}

const AVATAR_COLORS = ["#1f3fd1", "#b5487a", "#0f7a5c", "#a15c00", "#6b4fc8", "#0b6e99", "#b3261e"];

export const publicUser = (u: UserRow) => ({
  id: u.id,
  username: u.username,
  displayName: u.display_name,
  color: u.color,
});

export const publicMessage = (m: MsgRow) => ({
  id: m.id,
  conversationId: m.conversation_id,
  senderId: m.sender_id,
  body: m.body,
  tone: m.tone,
  toneNote: m.tone_note,
  toneSource: m.tone_source,
  askState: m.ask_state,
  createdAt: m.created_at,
});

// ---------- validation ----------
const username = z
  .string()
  .trim()
  .min(3, "Username needs at least 3 characters")
  .max(24)
  .regex(/^[a-zA-Z0-9_.]+$/, "Use letters, numbers, _ or . only");
const registerBody = z.object({
  username,
  displayName: z.string().trim().min(1).max(40),
  password: z.string().min(8, "Password needs at least 8 characters").max(200),
});
const loginBody = z.object({ username: z.string().trim(), password: z.string() });
const toneField = z.enum(TONE_IDS as [ToneId, ...ToneId[]]);
const sendBody = z.object({
  body: z.string().trim().min(1, "Message is empty").max(MESSAGE_MAX),
  tone: toneField.nullable().optional(),
  toneNote: z.string().trim().max(TONE_NOTE_MAX).nullable().optional(),
});
const answerBody = z.object({
  tone: toneField,
  toneNote: z.string().trim().max(TONE_NOTE_MAX).nullable().optional(),
});
const studyBody = z.object({
  participant: z.string().min(6).max(64),
  responses: z
    .array(
      z.object({
        itemId: z.string(),
        condition: z.enum(STUDY_CONDITIONS as [string, ...string[]]),
        chosen: toneField,
        confidence: z.number().int().min(1).max(5),
        responseMs: z.number().int().min(0).max(10 * 60 * 1000),
      }),
    )
    .min(1)
    .max(STUDY_ITEMS.length),
});

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Handler = (req: Request, res: Response) => unknown | Promise<unknown>;
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

export function createApp(opts: AppOptions) {
  const { db, jwtSecret } = opts;
  const notify: Notify = opts.notify ?? (() => {});
  const auth = requireAuth(jwtSecret);
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));

  // ---------- queries ----------
  const q = {
    userById: db.prepare("SELECT * FROM users WHERE id = ?"),
    userByName: db.prepare("SELECT * FROM users WHERE username = ?"),
    insertUser: db.prepare(
      "INSERT INTO users (username, display_name, password_hash, color) VALUES (?, ?, ?, ?)",
    ),
    searchUsers: db.prepare(
      "SELECT * FROM users WHERE id != ? AND (username LIKE ? OR display_name LIKE ?) ORDER BY username LIMIT 10",
    ),
    convById: db.prepare("SELECT * FROM conversations WHERE id = ?"),
    convByPair: db.prepare("SELECT * FROM conversations WHERE user_a = ? AND user_b = ?"),
    insertConv: db.prepare("INSERT INTO conversations (user_a, user_b) VALUES (?, ?)"),
    convsForUser: db.prepare(`
      SELECT c.*,
        (SELECT id FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_id
      FROM conversations c WHERE c.user_a = ? OR c.user_b = ?
      ORDER BY COALESCE(last_id, 0) DESC, c.id DESC`),
    msgById: db.prepare("SELECT * FROM messages WHERE id = ?"),
    msgsForConv: db.prepare(
      "SELECT * FROM messages WHERE conversation_id = ? AND id < ? ORDER BY id DESC LIMIT ?",
    ),
    insertMsg: db.prepare(
      "INSERT INTO messages (conversation_id, sender_id, body, tone, tone_note, tone_source) VALUES (?, ?, ?, ?, ?, ?)",
    ),
    askMsg: db.prepare("UPDATE messages SET ask_state = 'pending' WHERE id = ?"),
    answerMsg: db.prepare(
      "UPDATE messages SET tone = ?, tone_note = ?, tone_source = 'asked', ask_state = 'answered' WHERE id = ?",
    ),
    toneStats: db.prepare(
      "SELECT sender_id, tone, COUNT(*) AS n FROM messages WHERE conversation_id = ? GROUP BY sender_id, tone",
    ),
    askStats: db.prepare(
      "SELECT COUNT(*) AS asked, SUM(ask_state = 'answered') AS answered FROM messages WHERE conversation_id = ? AND ask_state IS NOT NULL",
    ),
    insertStudy: db.prepare(
      "INSERT INTO study_responses (participant, condition, item_id, intended, chosen, confidence, response_ms) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ),
    studyRows: db.prepare("SELECT * FROM study_responses ORDER BY id"),
    studyParticipants: db.prepare("SELECT COUNT(DISTINCT participant) AS n FROM study_responses"),
  };

  const getUser = (id: number) => q.userById.get(id) as unknown as UserRow | undefined;

  function getConvFor(userId: number, convId: number): ConvRow {
    const c = q.convById.get(convId) as unknown as ConvRow | undefined;
    if (!c || (c.user_a !== userId && c.user_b !== userId)) throw new HttpError(404, "Conversation not found");
    return c;
  }
  const otherId = (c: ConvRow, me: number) => (c.user_a === me ? c.user_b : c.user_a);

  function getMsgFor(userId: number, msgId: number) {
    const m = q.msgById.get(msgId) as unknown as MsgRow | undefined;
    if (!m) throw new HttpError(404, "Message not found");
    const c = getConvFor(userId, m.conversation_id);
    return { m, c };
  }

  function convSummary(c: ConvRow & { last_id?: number | null }, me: number) {
    const other = getUser(otherId(c, me))!;
    const last = c.last_id ? (q.msgById.get(c.last_id) as unknown as MsgRow) : null;
    return { id: c.id, other: publicUser(other), lastMessage: last ? publicMessage(last) : null };
  }

  async function createUser(name: string, displayName: string, password: string) {
    if (q.userByName.get(name)) throw new HttpError(409, "That username is taken");
    const count = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
    const color = AVATAR_COLORS[count % AVATAR_COLORS.length];
    const r = q.insertUser.run(name, displayName, await hashPassword(password), color);
    return getUser(Number(r.lastInsertRowid))!;
  }

  function openConversation(a: number, b: number): ConvRow {
    const [x, y] = a < b ? [a, b] : [b, a];
    let c = q.convByPair.get(x, y) as unknown as ConvRow | undefined;
    if (!c) {
      const r = q.insertConv.run(x, y);
      c = q.convById.get(Number(r.lastInsertRowid)) as unknown as ConvRow;
    }
    return c;
  }

  function sendMessage(senderId: number, conv: ConvRow, body: string, tone: ToneId | null, note: string | null) {
    const r = q.insertMsg.run(conv.id, senderId, body, tone, tone ? note : null, tone ? "sent" : null);
    return q.msgById.get(Number(r.lastInsertRowid)) as unknown as MsgRow;
  }

  const parse = <T>(schema: z.ZodType<T>, v: unknown): T => {
    const r = schema.safeParse(v);
    if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? "Invalid input");
    return r.data;
  };

  const tokenFor = (u: UserRow) => ({ token: signToken(jwtSecret, { id: u.id, username: u.username }), user: publicUser(u) });

  // ---------- public ----------
  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  app.get("/api/tones", (_req, res) =>
    res.json({ version: TONE_SPEC_VERSION, noteMax: TONE_NOTE_MAX, tones: TONES }),
  );

  app.post("/api/tones/check", (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    res.json({ mightReadAsCurt: mightReadAsCurt(text) });
  });

  app.get("/api/config", (_req, res) => res.json({ demoMode: !!opts.demoMode }));

  app.post(
    "/api/auth/register",
    h(async (req, res) => {
      const b = parse(registerBody, req.body);
      const u = await createUser(b.username, b.displayName, b.password);
      res.status(201).json(tokenFor(u));
    }),
  );

  app.post(
    "/api/auth/login",
    h(async (req, res) => {
      const b = parse(loginBody, req.body);
      const u = q.userByName.get(b.username) as unknown as UserRow | undefined;
      if (!u || !(await checkPassword(b.password, u.password_hash)))
        throw new HttpError(401, "Wrong username or password");
      res.json(tokenFor(u));
    }),
  );

  /** One-click sign-in as a seeded demo account. Only when demo mode is on. */
  app.post(
    "/api/auth/demo",
    h(async (req, res) => {
      if (!opts.demoMode) throw new HttpError(404, "Demo mode is off");
      const who = req.body?.who === "sam" ? "sam" : "alex";
      const u = q.userByName.get(who) as unknown as UserRow | undefined;
      if (!u) throw new HttpError(404, "Demo accounts are not seeded");
      res.json(tokenFor(u));
    }),
  );

  // ---------- signed in ----------
  app.get("/api/me", auth, (req, res) => {
    const u = getUser(req.user!.id);
    if (!u) throw new HttpError(401, "Account no longer exists");
    res.json({ user: publicUser(u) });
  });

  app.get("/api/users/search", auth, (req, res) => {
    const term = String(req.query.q ?? "").trim().replace(/[%_]/g, "");
    if (!term) return res.json({ users: [] });
    const like = `%${term}%`;
    const rows = q.searchUsers.all(req.user!.id, like, like) as unknown as UserRow[];
    res.json({ users: rows.map(publicUser) });
  });

  app.get("/api/conversations", auth, (req, res) => {
    const me = req.user!.id;
    const rows = q.convsForUser.all(me, me) as unknown as (ConvRow & { last_id: number | null })[];
    res.json({ conversations: rows.map((c) => convSummary(c, me)) });
  });

  app.post("/api/conversations", auth, (req, res) => {
    const me = req.user!.id;
    const name = String(req.body?.username ?? "").trim();
    const other = q.userByName.get(name) as unknown as UserRow | undefined;
    if (!other) throw new HttpError(404, "No user with that username");
    if (other.id === me) throw new HttpError(400, "You can't start a chat with yourself");
    const c = openConversation(me, other.id);
    res.status(201).json({ conversation: convSummary(c, me) });
  });

  app.get("/api/conversations/:id/messages", auth, (req, res) => {
    const c = getConvFor(req.user!.id, Number(req.params.id));
    const before = Number(req.query.before) || Number.MAX_SAFE_INTEGER;
    const limit = Math.min(Number(req.query.limit) || 100, 200);
    const rows = (q.msgsForConv.all(c.id, before, limit) as unknown as MsgRow[]).reverse();
    res.json({ messages: rows.map(publicMessage) });
  });

  app.post("/api/conversations/:id/messages", auth, (req, res) => {
    const me = req.user!.id;
    const c = getConvFor(me, Number(req.params.id));
    const b = parse(sendBody, req.body);
    const m = publicMessage(sendMessage(me, c, b.body, b.tone ?? null, b.toneNote || null));
    notify([c.user_a, c.user_b], "message:new", m);
    res.status(201).json({ message: m });
  });

  /** The reader asks the sender how they meant an untagged message. */
  app.post("/api/messages/:id/ask", auth, (req, res) => {
    const me = req.user!.id;
    const { m, c } = getMsgFor(me, Number(req.params.id));
    if (m.sender_id === me) throw new HttpError(400, "You can't ask about your own message");
    if (m.tone) throw new HttpError(409, "This message already has a tone");
    if (m.ask_state === "pending") throw new HttpError(409, "Already asked");
    q.askMsg.run(m.id);
    const updated = publicMessage(q.msgById.get(m.id) as unknown as MsgRow);
    notify([c.user_a, c.user_b], "message:updated", updated);
    res.json({ message: updated });
  });

  /** The sender answers an ask-tone request (or adds a tag after the fact). */
  app.post("/api/messages/:id/answer", auth, (req, res) => {
    const me = req.user!.id;
    const { m, c } = getMsgFor(me, Number(req.params.id));
    if (m.sender_id !== me) throw new HttpError(403, "Only the sender can say how they meant it");
    if (m.ask_state !== "pending") throw new HttpError(409, "Nobody asked about this message");
    const b = parse(answerBody, req.body);
    q.answerMsg.run(b.tone, b.toneNote || null, m.id);
    const updated = publicMessage(q.msgById.get(m.id) as unknown as MsgRow);
    notify([c.user_a, c.user_b], "message:updated", updated);
    res.json({ message: updated });
  });

  app.get("/api/conversations/:id/stats", auth, (req, res) => {
    const c = getConvFor(req.user!.id, Number(req.params.id));
    const rows = q.toneStats.all(c.id) as unknown as { sender_id: number; tone: ToneId | null; n: number }[];
    const ask = q.askStats.get(c.id) as { asked: number; answered: number | null };
    const bySender: Record<number, { total: number; tagged: number; tones: Partial<Record<ToneId, number>> }> = {};
    for (const r of rows) {
      const s = (bySender[r.sender_id] ??= { total: 0, tagged: 0, tones: {} });
      s.total += r.n;
      if (r.tone) {
        s.tagged += r.n;
        s.tones[r.tone] = r.n;
      }
    }
    res.json({ bySender, asks: { asked: ask.asked, answered: ask.answered ?? 0 } });
  });

  // ---------- study ----------
  app.get("/api/study/session", (_req, res) => {
    const n = (q.studyParticipants.get() as { n: number }).n;
    const participantIndex = n % STUDY_CONDITIONS.length;
    res.json({
      participantIndex,
      items: STUDY_ITEMS.map((it, i) => ({
        id: it.id,
        context: it.context,
        text: it.text,
        intended: it.intended,
        condition: conditionFor(i, participantIndex),
      })),
    });
  });

  app.post("/api/study/responses", (req, res) => {
    const b = parse(studyBody, req.body);
    const items = new Map(STUDY_ITEMS.map((i) => [i.id, i]));
    db.exec("BEGIN");
    try {
      for (const r of b.responses) {
        const it = items.get(r.itemId);
        if (!it) throw new HttpError(400, `Unknown item ${r.itemId}`);
        q.insertStudy.run(b.participant, r.condition, it.id, it.intended, r.chosen, r.confidence, r.responseMs);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.status(201).json({ saved: b.responses.length });
  });

  app.get("/api/study/results", (req, res) => {
    if (opts.studyAdminKey && req.query.key !== opts.studyAdminKey) throw new HttpError(403, "Key required");
    const rows = q.studyRows.all() as unknown as {
      participant: string;
      condition: string;
      item_id: string;
      intended: string;
      chosen: string;
      confidence: number;
      response_ms: number;
      created_at: string;
    }[];
    if (req.query.format === "csv") {
      const head = "participant,condition,item_id,intended,chosen,correct,confidence,response_ms,created_at";
      const lines = rows.map((r) =>
        [r.participant, r.condition, r.item_id, r.intended, r.chosen, r.intended === r.chosen ? 1 : 0, r.confidence, r.response_ms, r.created_at].join(","),
      );
      res.type("text/csv").attachment("tonesync-study.csv").send([head, ...lines].join("\n") + "\n");
      return;
    }
    const byCondition = Object.fromEntries(
      STUDY_CONDITIONS.map((cond) => {
        const rs = rows.filter((r) => r.condition === cond);
        const n = rs.length;
        const mean = (f: (r: (typeof rs)[number]) => number) => (n ? rs.reduce((s, r) => s + f(r), 0) / n : null);
        return [
          cond,
          {
            responses: n,
            accuracy: mean((r) => (r.intended === r.chosen ? 1 : 0)),
            meanConfidence: mean((r) => r.confidence),
            meanResponseMs: mean((r) => r.response_ms),
          },
        ];
      }),
    );
    res.json({ participants: new Set(rows.map((r) => r.participant)).size, byCondition });
  });

  // ---------- errors ----------
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Malformed JSON" });
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  });

  return { app, createUser, openConversation, sendMessage, getUser };
}
