import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { openDb } from "../src/db";
import { createApp } from "../src/app";
import { seedDemo } from "../src/seed";

const SECRET = "test-secret";

function setup(opts: { demoMode?: boolean; studyAdminKey?: string } = {}) {
  const db = openDb(":memory:");
  const events: { users: number[]; event: string; payload: any }[] = [];
  const api = createApp({ db, jwtSecret: SECRET, notify: (users, event, payload) => events.push({ users, event, payload }), ...opts });
  return { db, api, app: api.app, events };
}

async function register(app: any, username: string) {
  const r = await request(app).post("/api/auth/register").send({ username, displayName: username.toUpperCase(), password: "password123" });
  expect(r.status).toBe(201);
  return { token: r.body.token as string, user: r.body.user };
}

describe("auth", () => {
  it("registers, logs in and returns the current user", async () => {
    const { app } = setup();
    const { token } = await register(app, "vasanth");
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.user.username).toBe("vasanth");
    const login = await request(app).post("/api/auth/login").send({ username: "VASANTH", password: "password123" });
    expect(login.status).toBe(200);
    const bad = await request(app).post("/api/auth/login").send({ username: "vasanth", password: "nope" });
    expect(bad.status).toBe(401);
  });

  it("rejects duplicate usernames, short passwords and missing tokens", async () => {
    const { app } = setup();
    await register(app, "alex");
    expect((await request(app).post("/api/auth/register").send({ username: "Alex", displayName: "A", password: "password123" })).status).toBe(409);
    expect((await request(app).post("/api/auth/register").send({ username: "bob", displayName: "B", password: "short" })).status).toBe(400);
    expect((await request(app).get("/api/me")).status).toBe(401);
    expect((await request(app).get("/api/me").set("Authorization", "Bearer junk")).status).toBe(401);
  });

  it("only allows demo sign-in in demo mode", async () => {
    const off = setup();
    expect((await request(off.app).post("/api/auth/demo").send({ who: "alex" })).status).toBe(404);
    const on = setup({ demoMode: true });
    await seedDemo(on.db, on.api);
    const r = await request(on.app).post("/api/auth/demo").send({ who: "sam" });
    expect(r.status).toBe(200);
    expect(r.body.user.username).toBe("sam");
  });
});

describe("chat with tone tags", () => {
  let ctx: ReturnType<typeof setup>;
  let a: { token: string; user: any };
  let b: { token: string; user: any };
  let c: { token: string; user: any };
  let convId: number;

  beforeEach(async () => {
    ctx = setup();
    a = await register(ctx.app, "alex");
    b = await register(ctx.app, "sam");
    c = await register(ctx.app, "eve");
    const r = await request(ctx.app).post("/api/conversations").set("Authorization", `Bearer ${a.token}`).send({ username: "sam" });
    expect(r.status).toBe(201);
    convId = r.body.conversation.id;
  });

  const as = (u: { token: string }) => ({ Authorization: `Bearer ${u.token}` });

  it("reuses the same conversation for the same pair", async () => {
    const r = await request(ctx.app).post("/api/conversations").set(as(b)).send({ username: "alex" });
    expect(r.body.conversation.id).toBe(convId);
  });

  it("sends a tagged message, keeps the text unchanged and notifies both people", async () => {
    const r = await request(ctx.app)
      .post(`/api/conversations/${convId}/messages`)
      .set(as(a))
      .send({ body: "Where are you?", tone: "worried", toneNote: "it's late" });
    expect(r.status).toBe(201);
    expect(r.body.message).toMatchObject({ body: "Where are you?", tone: "worried", toneNote: "it's late", toneSource: "sent" });
    const ev = ctx.events.find((e) => e.event === "message:new")!;
    expect(ev.users.sort()).toEqual([a.user.id, b.user.id].sort());
    const list = await request(ctx.app).get(`/api/conversations/${convId}/messages`).set(as(b));
    expect(list.body.messages).toHaveLength(1);
  });

  it("rejects unknown tones and empty messages", async () => {
    expect((await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(a)).send({ body: "hi", tone: "angry" })).status).toBe(400);
    expect((await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(a)).send({ body: "   " })).status).toBe(400);
  });

  it("drops a note when there is no tag", async () => {
    const r = await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(a)).send({ body: "hi", toneNote: "orphan" });
    expect(r.body.message.toneNote).toBeNull();
  });

  it("keeps outsiders out of the conversation", async () => {
    expect((await request(ctx.app).get(`/api/conversations/${convId}/messages`).set(as(c))).status).toBe(404);
    expect((await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(c)).send({ body: "hi" })).status).toBe(404);
  });

  it("runs the Ask tone flow end to end", async () => {
    const sent = await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(b)).send({ body: "Fine." });
    const id = sent.body.message.id;

    // Sender can't ask about own message; outsider can't ask at all.
    expect((await request(ctx.app).post(`/api/messages/${id}/ask`).set(as(b))).status).toBe(400);
    expect((await request(ctx.app).post(`/api/messages/${id}/ask`).set(as(c))).status).toBe(404);

    const asked = await request(ctx.app).post(`/api/messages/${id}/ask`).set(as(a));
    expect(asked.body.message.askState).toBe("pending");
    expect((await request(ctx.app).post(`/api/messages/${id}/ask`).set(as(a))).status).toBe(409);

    // Only the sender can answer.
    expect((await request(ctx.app).post(`/api/messages/${id}/answer`).set(as(a)).send({ tone: "joking" })).status).toBe(403);
    const answered = await request(ctx.app).post(`/api/messages/${id}/answer`).set(as(b)).send({ tone: "joking" });
    expect(answered.body.message).toMatchObject({ tone: "joking", toneSource: "asked", askState: "answered", body: "Fine." });
    expect(ctx.events.filter((e) => e.event === "message:updated")).toHaveLength(2);

    // Can't ask about a message that now has a tone.
    expect((await request(ctx.app).post(`/api/messages/${id}/ask`).set(as(a))).status).toBe(409);
  });

  it("reports tone stats", async () => {
    for (const [u, body, tone] of [
      [a, "one", "joking"],
      [a, "two", "joking"],
      [a, "three", null],
      [b, "four", "genuine"],
    ] as const)
      await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(u)).send({ body, tone });
    const r = await request(ctx.app).get(`/api/conversations/${convId}/stats`).set(as(a));
    expect(r.body.bySender[a.user.id]).toEqual({ total: 3, tagged: 2, tones: { joking: 2 } });
    expect(r.body.bySender[b.user.id]).toEqual({ total: 1, tagged: 1, tones: { genuine: 1 } });
  });

  it("lists conversations with the latest message first", async () => {
    await request(ctx.app).post(`/api/conversations/${convId}/messages`).set(as(a)).send({ body: "hello" });
    const r = await request(ctx.app).get("/api/conversations").set(as(b));
    expect(r.body.conversations[0]).toMatchObject({ other: { username: "alex" }, lastMessage: { body: "hello" } });
  });

  it("searches users but not yourself", async () => {
    const r = await request(ctx.app).get("/api/users/search?q=a").set(as(a));
    expect(r.body.users.map((u: any) => u.username)).toEqual(["sam"]);
  });
});

describe("tone spec + study", () => {
  it("serves the tone spec", async () => {
    const { app } = setup();
    const r = await request(app).get("/api/tones");
    expect(r.body.version).toBe(1);
    expect(r.body.tones).toHaveLength(8);
  });

  it("collects study responses and summarises them per condition", async () => {
    const { app } = setup({ studyAdminKey: "k" });
    const s = await request(app).get("/api/study/session");
    expect(s.body.items).toHaveLength(16);
    const responses = s.body.items.map((it: any, i: number) => ({
      itemId: it.id,
      condition: it.condition,
      chosen: i % 2 ? it.intended : "serious",
      confidence: 3,
      responseMs: 1000,
    }));
    expect((await request(app).post("/api/study/responses").send({ participant: "participant-1", responses })).status).toBe(201);
    expect((await request(app).get("/api/study/results")).status).toBe(403);
    const r = await request(app).get("/api/study/results?key=k");
    expect(r.body.participants).toBe(1);
    const total = Object.values(r.body.byCondition).reduce((n: number, c: any) => n + c.responses, 0);
    expect(total).toBe(16);
    const csv = await request(app).get("/api/study/results?key=k&format=csv");
    expect(csv.text.trim().split("\n")).toHaveLength(17);
    // Second participant gets the next Latin-square row.
    expect((await request(app).get("/api/study/session")).body.participantIndex).toBe(1);
  });

  it("rejects unknown study items", async () => {
    const { app } = setup();
    const r = await request(app)
      .post("/api/study/responses")
      .send({ participant: "participant-2", responses: [{ itemId: "nope", condition: "none", chosen: "joking", confidence: 3, responseMs: 1 }] });
    expect(r.status).toBe(400);
  });
});
