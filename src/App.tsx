import { useState } from "react";
import { ActiveSession, StoreState } from "./types";
import { loadSession, loadStore, saveSession } from "./utils/storage";
import { LoginPage } from "./components/LoginPage";
import { ScholarWorkspace } from "./components/ScholarWorkspace";
import { SupervisorDashboard } from "./components/SupervisorDashboard";

export default function App() {
  const [store, setStore] = useState<StoreState>(() => loadStore());
  const [session, setSession] = useState<ActiveSession | null>(() => loadSession());

  const handleLogin = (nextSession: ActiveSession) => {
    saveSession(nextSession);
    setStore(loadStore());
    setSession(nextSession);
  };

  const handleLogout = () => {
    saveSession(null);
    setSession(null);
  };

  if (!session) {
    return <LoginPage onLogin={handleLogin} />;
  }

  if (session.role === "supervisor") {
    return (
      <SupervisorDashboard
        store={store}
        onStoreChange={setStore}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <ScholarWorkspace
      scholarCode={session.scholarCode ?? "S99"}
      store={store}
      onStoreChange={setStore}
      onLogout={handleLogout}
    />
  );
}
