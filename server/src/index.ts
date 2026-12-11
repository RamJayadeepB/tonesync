import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { openDb } from "./db";
import { createApp } from "./app";
import { verifyToken } from "./auth";
import { seedDemo } from "./seed";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const isProd = process.env.NODE_ENV === "production";
const DB_PATH = process.env.DATABASE_PATH || resolve(here, "../data/tonesync.db");
const DEMO_MODE = (process.env.DEMO_MODE || "true") !== "false";

let JWT_SECRET = process.env.JWT_SECRET ?? "";
if (!JWT_SECRET) {
  if (isProd) {
    console.error("JWT_SECRET must be set in production.");
    process.exit(1);
  }
  JWT_SECRET = "dev-only-secret-change-me";
  console.warn("JWT_SECRET not set: using an insecure development secret.");
}

const db = openDb(DB_PATH);
// eslint-disable-next-line prefer-const
let io: Server;

const api = createApp({
  db,
  jwtSecret: JWT_SECRET,
  demoMode: DEMO_MODE,
  studyAdminKey: process.env.STUDY_ADMIN_KEY || undefined,
  notify: (userIds, event, payload) => {
    for (const id of new Set(userIds)) io.to(`user:${id}`).emit(event, payload);
  },
});

// Serve the built client in production (single deployable service).
const clientDist = resolve(here, "../../client/dist");
if (existsSync(clientDist)) {
  api.app.use(express.static(clientDist, { maxAge: "1h", index: false }));
  api.app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(join(clientDist, "index.html")));
}
// Express must be the server's request handler before Socket.IO attaches,
// so Socket.IO can claim /socket.io and hand everything else to Express.
const http = createServer(api.app);
io = new Server(http, { cors: isProd ? undefined : { origin: true } });

// ---------- realtime ----------
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const user = typeof token === "string" ? verifyToken(JWT_SECRET, token) : null;
  if (!user) return next(new Error("unauthorized"));
  socket.data.user = user;
  next();
});

io.on("connection", (socket) => {
  const me = socket.data.user as { id: number };
  socket.join(`user:${me.id}`);
  socket.on("typing", (p: { conversationId?: number; to?: number; typing?: boolean }) => {
    const conv = db.prepare("SELECT user_a, user_b FROM conversations WHERE id = ?").get(Number(p?.conversationId)) as
      | { user_a: number; user_b: number }
      | undefined;
    if (!conv || (conv.user_a !== me.id && conv.user_b !== me.id)) return;
    const other = conv.user_a === me.id ? conv.user_b : conv.user_a;
    io.to(`user:${other}`).emit("typing", { conversationId: Number(p.conversationId), userId: me.id, typing: !!p.typing });
  });
});

if (DEMO_MODE && (await seedDemo(db, api))) console.log("Seeded demo accounts alex and sam.");

http.listen(PORT, () => console.log(`ToneSync server on http://localhost:${PORT}`));
