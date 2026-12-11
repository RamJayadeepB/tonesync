import type { ToneId } from "../../../shared/tones";

export interface User {
  id: number;
  username: string;
  displayName: string;
  color: string;
}
export interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  tone: ToneId | null;
  toneNote: string | null;
  toneSource: "sent" | "asked" | null;
  askState: "pending" | "answered" | null;
  createdAt: string;
}
export interface Conversation {
  id: number;
  other: User;
  lastMessage: Message | null;
}
export interface Stats {
  bySender: Record<number, { total: number; tagged: number; tones: Partial<Record<ToneId, number>> }>;
  asks: { asked: number; answered: number };
}

const TOKEN_KEY = "tonesync.token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}
