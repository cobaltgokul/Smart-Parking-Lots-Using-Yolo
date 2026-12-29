import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getApi, type Api } from "./api";
import { hasBackend, supabase } from "./supabase";

const DEMO_KEY = "smartpark-demo";

interface Person {
  name: string;
  demo: boolean;
}

interface SessionValue {
  person: Person | null;
  loading: boolean;
  api: Api;
  startDemo(): void;
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const [demo, setDemo] = useState(() => localStorage.getItem(DEMO_KEY) === "1");
  const [loading, setLoading] = useState(hasBackend);

  useEffect(() => {
    if (!hasBackend) return;
    // Fires once on start with the saved session, then on every sign-in and sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccount(user ? user.user_metadata.full_name || user.email?.split("@")[0] || "Driver" : null);
      if (user) {
        localStorage.removeItem(DEMO_KEY);
        setDemo(false);
      }
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      person: account ? { name: account, demo: false } : demo ? { name: "Guest", demo: true } : null,
      loading,
      api: getApi(!account && demo),
      startDemo() {
        localStorage.setItem(DEMO_KEY, "1");
        setDemo(true);
      },
      async signOut() {
        localStorage.removeItem(DEMO_KEY);
        setDemo(false);
        if (account) await supabase.auth.signOut();
      },
    }),
    [account, demo, loading],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
