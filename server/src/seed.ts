import type { createApp } from "./app";
import type { DB } from "./db";

/**
 * Demo data: two accounts (alex, sam) and a short conversation that shows off
 * tagged messages, an answered "Ask tone" and an untagged message to ask about.
 * Demo accounts are reached through the one-click demo sign-in, not a password.
 */
export async function seedDemo(db: DB, api: ReturnType<typeof createApp>) {
  const exists = db.prepare("SELECT 1 FROM users WHERE username = 'alex'").get();
  if (exists) return false;
  // Random password: demo accounts are only used via /api/auth/demo.
  const pw = crypto.randomUUID();
  const alex = await api.createUser("alex", "Alex", pw);
  const sam = await api.createUser("sam", "Sam", pw);
  const c = api.openConversation(alex.id, sam.id);
  api.sendMessage(alex.id, c, "Where are you?", "worried", null);
  api.sendMessage(sam.id, c, "Stuck in traffic, 15 more minutes", "genuine", null);
  api.sendMessage(alex.id, c, "Wow, amazing timing as always", "sarcastic", "but I'm smiling");
  const fine = api.sendMessage(sam.id, c, "Fine.", null, null);
  db.prepare("UPDATE messages SET tone = 'joking', tone_source = 'asked', ask_state = 'answered' WHERE id = ?").run(fine.id);
  api.sendMessage(alex.id, c, "Haha ok, I saved you a seat", null, null);
  return true;
}
