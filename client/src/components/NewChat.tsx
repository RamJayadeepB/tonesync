import { useEffect, useState, type FormEvent } from "react";
import { api, type Conversation, type User } from "../lib/api";

export default function NewChat({ onOpen }: { onOpen: (c: Conversation) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const term = q.trim();
    if (!term) return setResults([]);
    const t = setTimeout(() => {
      api<{ users: User[] }>(`/api/users/search?q=${encodeURIComponent(term)}`)
        .then((r) => setResults(r.users))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  async function open(username: string) {
    setError("");
    try {
      const r = await api<{ conversation: Conversation }>("/api/conversations", { body: { username } });
      setQ("");
      setResults([]);
      onOpen(r.conversation);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="relative border-b border-slate-200 p-3 dark:border-slate-800">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (q.trim()) open(results[0]?.username ?? q.trim());
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Start a chat: search username"
          aria-label="Search users to start a chat"
          className="min-h-10 w-full rounded-full border border-slate-300 bg-slate-50 px-4 text-sm dark:border-slate-700 dark:bg-[#10121b]"
        />
      </form>
      {error && <p className="mt-1 px-2 text-xs text-red-600">{error}</p>}
      {results.length > 0 && (
        <ul className="absolute inset-x-3 top-full z-10 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-[#232736]">
          {results.map((u) => (
            <li key={u.id}>
              <button onClick={() => open(u.username)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-white/5">
                <span className="grid size-8 place-items-center rounded-full text-sm font-bold text-white" style={{ background: u.color }}>
                  {u.displayName[0]?.toUpperCase()}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{u.displayName}</span>
                  <span className="block text-xs text-slate-500">@{u.username}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
