import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { api, getToken, type Conversation, type Message, type User } from "../lib/api";
import { TONE_BY_ID } from "../../../shared/tones";
import ChatView from "./ChatView";
import NewChat from "./NewChat";
import ToneGuide from "./ToneGuide";
import { TonePill } from "./Tone";

export default function ChatApp({ me, onSignOut }: { me: User; onSignOut: () => void }) {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Record<number, Message[]>>({});
  const [typing, setTyping] = useState<Record<number, boolean>>({});
  const [connected, setConnected] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const convsRef = useRef(convs);
  convsRef.current = convs;

  const loadConvs = useCallback(async () => {
    const r = await api<{ conversations: Conversation[] }>("/api/conversations");
    setConvs(r.conversations);
    return r.conversations;
  }, []);

  useEffect(() => {
    loadConvs().then((cs) => {
      if (cs.length && window.matchMedia("(min-width: 768px)").matches) setActiveId((id) => id ?? cs[0].id);
    });
  }, [loadConvs]);

  // Realtime
  useEffect(() => {
    const s = io({ auth: { token: getToken() } });
    socketRef.current = s;
    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));
    const upsert = (m: Message) => {
      setMessages((all) => {
        const list = all[m.conversationId];
        if (!list) return all;
        const i = list.findIndex((x) => x.id === m.id);
        const next = i === -1 ? [...list, m] : list.map((x) => (x.id === m.id ? m : x));
        return { ...all, [m.conversationId]: next };
      });
      if (!convsRef.current.some((c) => c.id === m.conversationId)) {
        loadConvs();
        return;
      }
      setConvs((cs) => {
        const updated = cs.map((c) =>
          c.id === m.conversationId && (!c.lastMessage || c.lastMessage.id <= m.id) ? { ...c, lastMessage: m } : c,
        );
        return [...updated].sort((a, b) => (b.lastMessage?.id ?? 0) - (a.lastMessage?.id ?? 0));
      });
    };
    s.on("message:new", (m: Message) => {
      upsert(m);
      setTyping((t) => ({ ...t, [m.conversationId]: false }));
    });
    s.on("message:updated", upsert);
    s.on("typing", (p: { conversationId: number; typing: boolean }) =>
      setTyping((t) => ({ ...t, [p.conversationId]: p.typing })),
    );
    return () => {
      s.disconnect();
    };
  }, [loadConvs]);

  // Load messages for the open conversation
  useEffect(() => {
    if (activeId == null) return;
    api<{ messages: Message[] }>(`/api/conversations/${activeId}/messages`).then((r) =>
      setMessages((all) => ({ ...all, [activeId]: r.messages })),
    );
  }, [activeId]);

  const active = convs.find((c) => c.id === activeId) ?? null;

  return (
    <div className="flex h-full overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`${active ? "hidden md:flex" : "flex"} w-full flex-col border-r border-slate-200 bg-white md:w-80 dark:border-slate-800 dark:bg-[#161925]`}
      >
        <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="grid size-9 place-items-center rounded-full font-bold text-white" style={{ background: me.color }}>
            {me.displayName[0]?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{me.displayName}</p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className={`size-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-400"}`} />
              {connected ? "Connected" : "Connecting…"} · @{me.username}
            </p>
          </div>
          <button onClick={() => setShowGuide(true)} className="rounded-lg px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">
            Tags
          </button>
          <button onClick={onSignOut} className="rounded-lg px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">
            Sign out
          </button>
        </header>
        <NewChat
          onOpen={async (conv) => {
            await loadConvs();
            setActiveId(conv.id);
          }}
        />
        <ul className="flex-1 overflow-y-auto">
          {convs.length === 0 && (
            <li className="p-6 text-center text-sm text-slate-500">No chats yet. Search for someone by username to start one.</li>
          )}
          {convs.map((c) => {
            const lm = c.lastMessage;
            return (
              <li key={c.id}>
                <button
                  onClick={() => setActiveId(c.id)}
                  aria-current={c.id === activeId}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 aria-[current=true]:bg-indigo-50 dark:hover:bg-white/5 dark:aria-[current=true]:bg-indigo-500/10"
                >
                  <div className="grid size-11 flex-none place-items-center rounded-full font-bold text-white" style={{ background: c.other.color }}>
                    {c.other.displayName[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.other.displayName}</p>
                    <p className="flex items-center gap-1.5 truncate text-sm text-slate-500">
                      {typing[c.id] ? (
                        <span className="text-brand italic">typing…</span>
                      ) : lm ? (
                        <>
                          {lm.tone && (
                            <span className="size-2 flex-none rounded-full" style={{ background: TONE_BY_ID[lm.tone].color }} title={TONE_BY_ID[lm.tone].label} />
                          )}
                          <span className="truncate">
                            {lm.senderId === me.id ? "You: " : ""}
                            {lm.body}
                          </span>
                        </>
                      ) : (
                        "Say hi"
                      )}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Chat */}
      <main className={`${active ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {active ? (
          <ChatView
            key={active.id}
            me={me}
            conv={active}
            messages={messages[active.id]}
            otherTyping={!!typing[active.id]}
            socket={socketRef.current}
            onBack={() => setActiveId(null)}
          />
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-center text-slate-500">
            <div className="max-w-sm space-y-3">
              <p className="text-lg font-semibold text-slate-700 dark:text-slate-200">Pick a chat</p>
              <p>Tag a message before you send it, so the other person knows how you mean it.</p>
              <div className="flex justify-center">
                <TonePill tone="genuine" />
              </div>
            </div>
          </div>
        )}
      </main>

      {showGuide && <ToneGuide onClose={() => setShowGuide(false)} />}
    </div>
  );
}
