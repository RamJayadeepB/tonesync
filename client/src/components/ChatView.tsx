import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import { api, type Conversation, type Message, type User } from "../lib/api";
import { dayLabel, timeOf } from "../lib/time";
import { TONE_BY_ID, TONE_NOTE_MAX, mightReadAsCurt, type ToneId } from "../../../shared/tones";
import { TonePicker, TonePill } from "./Tone";
import StatsPanel from "./StatsPanel";

interface Props {
  me: User;
  conv: Conversation;
  messages: Message[] | undefined;
  otherTyping: boolean;
  socket: Socket | null;
  onBack: () => void;
}

export default function ChatView({ me, conv, messages, otherTyping, socket, onBack }: Props) {
  const [draft, setDraft] = useState("");
  const [tone, setTone] = useState<ToneId | null>(null);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<number | undefined>(undefined);
  const other = conv.other;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages?.length, otherTyping]);

  useEffect(() => () => window.clearTimeout(typingTimer.current), []);

  function emitTyping(typing: boolean) {
    socket?.emit("typing", { conversationId: conv.id, typing });
  }

  function onDraft(v: string) {
    setDraft(v);
    setNudge(false);
    emitTyping(true);
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => emitTyping(false), 2500);
  }

  async function send(e?: FormEvent, force = false) {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    if (!tone && !force && mightReadAsCurt(body)) {
      setNudge(true);
      return;
    }
    setSending(true);
    setError("");
    try {
      await api(`/api/conversations/${conv.id}/messages`, {
        body: { body, tone, toneNote: tone && note.trim() ? note.trim() : null },
      });
      setDraft("");
      setTone(null);
      setNote("");
      setShowNote(false);
      setNudge(false);
      emitTyping(false);
      inputRef.current?.focus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function ask(m: Message) {
    try {
      await api(`/api/messages/${m.id}/ask`, { method: "POST" });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function answer(m: Message, t: ToneId) {
    try {
      await api(`/api/messages/${m.id}/answer`, { body: { tone: t } });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  let lastDay = "";

  return (
    <div className="flex h-full min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#161925]">
        <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 md:px-5 dark:border-slate-800">
          <button onClick={onBack} className="rounded-lg px-2 py-1 text-xl md:hidden" aria-label="Back to chats">
            ‹
          </button>
          <div className="grid size-10 place-items-center rounded-full font-bold text-white" style={{ background: other.color }}>
            {other.displayName[0]?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{other.displayName}</p>
            <p className="text-xs text-slate-500">{otherTyping ? "typing…" : `@${other.username}`}</p>
          </div>
          <button
            onClick={() => setShowStats((s) => !s)}
            aria-pressed={showStats}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 aria-pressed:bg-indigo-50 aria-pressed:text-brand-deep dark:text-slate-300 dark:hover:bg-white/5 dark:aria-pressed:bg-indigo-500/10"
          >
            Tone stats
          </button>
        </header>

        <div ref={listRef} className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-slate-50 px-3 py-4 md:px-6 dark:bg-[#10121b]" aria-live="polite">
          {!messages && <p className="m-auto text-slate-500">Loading…</p>}
          {messages?.length === 0 && (
            <p className="m-auto max-w-xs text-center text-sm text-slate-500">
              No messages yet. Pick a tag below before you send, or leave it untagged.
            </p>
          )}
          {messages?.map((m) => {
            const mine = m.senderId === me.id;
            const t = m.tone ? TONE_BY_ID[m.tone] : null;
            const day = dayLabel(m.createdAt);
            const showDay = day !== lastDay;
            lastDay = day;
            return (
              <Fragment key={m.id}>
                {showDay && (
                  <p className="my-1 self-center rounded-full bg-white px-3 py-0.5 text-xs text-slate-500 shadow-sm dark:bg-white/5">{day}</p>
                )}
                <div className={`flex max-w-[82%] flex-col ${mine ? "items-end self-end" : "items-start self-start"}`}>
                  <div
                    className={`rounded-2xl px-3.5 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap ${
                      mine
                        ? `rounded-br-md bg-brand-deep text-white dark:bg-brand ${t ? "bubble-tagged-me" : ""}`
                        : `rounded-bl-md bg-white shadow-sm dark:bg-[#232736] ${t ? "bubble-tagged-them" : ""}`
                    }`}
                    style={t ? { ["--tone" as string]: t.color } : undefined}
                  >
                    {m.body}
                    {t && <span className="sr-only">. Tagged {t.label}{m.toneNote ? `, ${m.toneNote}` : ""}.</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    {m.tone && (
                      <TonePill tone={m.tone} note={m.toneNote} suffix={m.toneSource === "asked" ? "answered when asked" : undefined} />
                    )}
                    {!m.tone && m.askState === "pending" && !mine && (
                      <span className="italic">Asked {other.displayName} how they meant this</span>
                    )}
                    {!m.tone && !m.askState && !mine && (
                      <button onClick={() => ask(m)} className="min-h-7 px-0.5 font-semibold text-brand hover:underline">
                        Ask tone
                      </button>
                    )}
                    <time dateTime={m.createdAt}>{timeOf(m.createdAt)}</time>
                  </div>
                </div>
                {mine && m.askState === "pending" && (
                  <div className="self-stretch rounded-2xl border border-slate-200 bg-white p-3 text-sm md:self-end md:max-w-md dark:border-slate-700 dark:bg-[#161925]">
                    <p className="mb-2">
                      <b>{other.displayName}</b> asked how you meant "<span className="italic">{m.body}</span>"
                    </p>
                    <TonePicker value={null} onChange={(t) => t && answer(m, t)} label="Answer with a tag" />
                  </div>
                )}
              </Fragment>
            );
          })}
          {otherTyping && (
            <div className="self-start rounded-2xl rounded-bl-md bg-white px-4 py-2 text-slate-400 shadow-sm dark:bg-[#232736]" aria-label={`${other.displayName} is typing`}>
              •••
            </div>
          )}
        </div>

        <form onSubmit={send} className="grid gap-2 border-t border-slate-200 px-3 pt-2.5 pb-3 md:px-5 dark:border-slate-800">
          {nudge && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-500/10" role="status">
              <span className="flex-[1_1_200px]">
                Short replies like this can read as curt. Add a tag so {other.displayName} knows how you mean it?
              </span>
              <button type="button" onClick={() => send(undefined, true)} className="min-h-8 rounded-full border border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-transparent">
                Send anyway
              </button>
            </div>
          )}
          <TonePicker
            value={tone}
            onChange={(t) => {
              setTone(t);
              setNudge(false);
              if (!t) setShowNote(false);
            }}
          />
          {tone && (
            <div className="flex items-center gap-2 text-sm">
              {showNote ? (
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, TONE_NOTE_MAX))}
                  placeholder={`Optional note, e.g. "${tone === "annoyed" ? "annoyed, not angry" : "don't overthink it"}"`}
                  aria-label="Optional note for the tag"
                  className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                />
              ) : (
                <button type="button" onClick={() => setShowNote(true)} className="font-medium text-brand hover:underline">
                  + Add a note to "{TONE_BY_ID[tone].label}"
                </button>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => onDraft(e.target.value)}
              placeholder={tone ? `Message, tagged ${TONE_BY_ID[tone].label}` : "Message, no tag"}
              aria-label={`Message to ${other.displayName}`}
              autoComplete="off"
              maxLength={2000}
              className="min-h-11 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 text-base dark:border-slate-700 dark:bg-[#10121b]"
            />
            <button
              disabled={!draft.trim() || sending}
              aria-label="Send"
              className="grid size-11 flex-none place-items-center rounded-full bg-brand-deep text-white disabled:opacity-50 dark:bg-brand"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3 10l14-7-5 15-2.5-6z" fill="currentColor" />
              </svg>
            </button>
          </div>
          {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        </form>
      </div>
      {showStats && <StatsPanel me={me} conv={conv} version={messages?.map((m) => `${m.id}${m.tone ?? ""}${m.askState ?? ""}`).join() ?? ""} onClose={() => setShowStats(false)} />}
    </div>
  );
}
