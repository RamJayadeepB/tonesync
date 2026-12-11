import { useEffect, useState } from "react";
import { api, getToken, setToken, type User } from "./lib/api";
import AuthScreen from "./components/AuthScreen";
import ChatApp from "./components/ChatApp";
import StudyPage from "./components/StudyPage";
import StudyResults from "./components/StudyResults";

export default function App() {
  const path = window.location.pathname;
  if (path === "/study") return <StudyPage />;
  if (path === "/study/results") return <StudyResults />;
  return <Main />;
}

function Main() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api<{ user: User }>("/api/me")
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid h-full place-items-center text-slate-500">Loading…</div>;
  if (!user)
    return (
      <AuthScreen
        onAuthed={(token, u) => {
          setToken(token);
          setUser(u);
        }}
      />
    );
  return (
    <ChatApp
      me={user}
      onSignOut={() => {
        setToken(null);
        setUser(null);
      }}
    />
  );
}
