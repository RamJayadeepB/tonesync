import { useEffect, useState, type FormEvent } from "react";
import { api, type User } from "../lib/api";
import { TonePill } from "./Tone";

type Authed = (token: string, user: User) => void;

export default function AuthScreen({ onAuthed }: { onAuthed: Authed }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    api<{ demoMode: boolean }>("/api/config").then((c) => setDemo(c.demoMode)).catch(() => {});
  }, []);

  async function run(p: Promise<{ token: string; user: User }>) {
    setBusy(true);
    setError("");
    try {
      const r = await p;
      onAuthed(r.token, r.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(
      mode === "login"
        ? api("/api/auth/login", { body: { username, password } })
        : api("/api/auth/register", { body: { username, displayName: displayName || username, password } }),
    );
  }

  const input =
    "w-full min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-base dark:border-slate-700 dark:bg-[#10121b]";

  return (
    <div className="min-h-full bg-band text-slate-100">
      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
        <section>
          <p className="mb-3 text-sm font-semibold tracking-widest text-indigo-300 uppercase">ToneSync</p>
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-balance md:text-5xl">
            Same words. Say how you mean them.
          </h1>
          <p className="mt-4 max-w-prose text-lg text-slate-300">
            Text loses tone of voice. ToneSync lets you attach a one-tap intent tag to any message, and lets the
            reader ask how you meant one that's untagged.
          </p>
          <div className="mt-8 space-y-3 rounded-2xl bg-white/5 p-5">
            {[
              { text: "Where are you?", tone: "worried" as const },
              { text: "Where are you?", tone: "annoyed" as const },
              { text: "Fine.", tone: "joking" as const },
            ].map((m, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3">
                <span className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-slate-900">{m.text}</span>
                <span className="text-slate-900 dark:text-slate-100">
                  <span className="rounded-full bg-white/90 dark:bg-transparent">
                    <TonePill tone={m.tone} />
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-slate-400">
            Taking part in the reading study? <a className="underline" href="/study">Start the 5-minute study</a>.
          </p>
        </section>

        <section className="rounded-3xl bg-white p-6 text-slate-900 shadow-xl md:p-8 dark:bg-[#161925] dark:text-slate-100">
          {demo && (
            <div className="mb-6 rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-500/10">
              <p className="font-semibold">Try it instantly</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Sign in as a demo user. Open the other one in a private window to chat with yourself in real time.
              </p>
              <div className="mt-3 flex gap-2">
                {(["alex", "sam"] as const).map((who) => (
                  <button
                    key={who}
                    disabled={busy}
                    onClick={() => run(api("/api/auth/demo", { body: { who } }))}
                    className="min-h-11 flex-1 rounded-xl bg-brand-deep font-semibold text-white hover:bg-brand disabled:opacity-60"
                  >
                    I'm {who === "alex" ? "Alex" : "Sam"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-5 flex rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className="min-h-10 flex-1 rounded-lg text-sm font-semibold text-slate-500 aria-selected:bg-white aria-selected:text-slate-900 aria-selected:shadow dark:aria-selected:bg-[#232736] dark:aria-selected:text-white"
              >
                {m === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Username</span>
              <input className={input} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
            </label>
            {mode === "register" && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Display name</span>
                <input className={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={username || "Your name"} />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Password</span>
              <input
                className={input}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={mode === "register" ? 8 : undefined}
                required
              />
            </label>
            {error && <p className="text-sm font-medium text-red-600 dark:text-red-400" role="alert">{error}</p>}
            <button disabled={busy} className="min-h-11 w-full rounded-xl bg-band font-semibold text-white hover:opacity-90 disabled:opacity-60 dark:bg-brand">
              {mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
