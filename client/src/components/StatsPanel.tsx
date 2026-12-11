import { useEffect, useState } from "react";
import { api, type Conversation, type Stats, type User } from "../lib/api";
import { TONES } from "../../../shared/tones";
import { ToneIcon } from "./Tone";

export default function StatsPanel({ me, conv, version, onClose }: { me: User; conv: Conversation; version: string; onClose: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    api<Stats>(`/api/conversations/${conv.id}/stats`).then(setStats).catch(() => {});
  }, [conv.id, version]);

  const people = [
    { id: me.id, name: "You" },
    { id: conv.other.id, name: conv.other.displayName },
  ];

  return (
    <aside className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-white p-5 lg:static lg:w-80 lg:border-l lg:border-slate-200 dark:bg-[#161925] dark:lg:border-slate-800">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">Tone stats</h2>
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5">
          Close
        </button>
      </div>
      {!stats ? (
        <p className="text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-6">
          {people.map((p) => {
            const s = stats.bySender[p.id] ?? { total: 0, tagged: 0, tones: {} };
            const max = Math.max(1, ...Object.values(s.tones).map((n) => n ?? 0));
            return (
              <section key={p.id}>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="text-sm text-slate-500">
                  {s.tagged} of {s.total} messages tagged{s.total ? ` (${Math.round((s.tagged / s.total) * 100)}%)` : ""}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {TONES.filter((t) => s.tones[t.id]).map((t) => (
                    <li key={t.id} className="grid grid-cols-[7.5rem_1fr_1.5rem] items-center gap-2 text-sm">
                      <span className="flex items-center gap-1.5">
                        <ToneIcon tone={t.id} />
                        {t.label}
                      </span>
                      <span className="h-2.5 rounded-full bg-slate-100 dark:bg-white/5">
                        <span className="block h-full rounded-full" style={{ width: `${((s.tones[t.id] ?? 0) / max) * 100}%`, background: t.color }} />
                      </span>
                      <span className="text-right tabular-nums">{s.tones[t.id]}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <section className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <p>
              <b>{stats.asks.asked}</b> "Ask tone" request{stats.asks.asked === 1 ? "" : "s"}, <b>{stats.asks.answered}</b> answered.
            </p>
          </section>
          <p className="text-xs text-slate-500">
            Tags show what the sender intended. They don't tell the reader how to feel.
          </p>
        </div>
      )}
    </aside>
  );
}
