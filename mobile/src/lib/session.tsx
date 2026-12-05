import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api, setAuth, type Account } from './api';
import { sessionStorage } from './storage';

type SessionState = {
  account: Account | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  const apply = useCallback((next: Account | null) => {
    const forget = () => {
      setAuth(null);
      setAccount(null);
      sessionStorage.write(null).catch(() => {});
    };
    setAuth(next?.token ?? null, forget); // an expired token signs the user out
    setAccount(next);
  }, []);

  useEffect(() => {
    sessionStorage
      .read()
      .then((raw) => raw && apply(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setReady(true));
  }, [apply]);

  const signIn = useCallback(async (email: string, password: string) => {
    const next = await api.signIn(email.trim(), password);
    apply(next);
    await sessionStorage.write(JSON.stringify(next)).catch(() => {});
  }, [apply]);

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => {});
    apply(null);
    await sessionStorage.write(null).catch(() => {});
  }, [apply]);

  return (
    <SessionContext.Provider value={{ account, ready, signIn, signOut }}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
