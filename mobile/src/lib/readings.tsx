import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api, type Reading } from './api';

type ReadingsState = {
  /** Newest first. */
  readings: Reading[];
  total: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const ReadingsContext = createContext<ReadingsState | null>(null);
const POLL_MS = 5000;

export function ReadingsProvider({ children }: { children: ReactNode }) {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.history();
      setReadings(data.items);
      setTotal(data.total);
      setError(null);
    } catch (e) {
      setError((e as Error).message); // keep showing the last good data
    } finally {
      setLoading(false);
    }
  }, []);

  // Live updates: schedule the next poll only after the previous one has finished.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const poll = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [refresh]);

  return (
    <ReadingsContext.Provider value={{ readings, total, loading, error, refresh }}>
      {children}
    </ReadingsContext.Provider>
  );
}

export function useReadings() {
  const value = useContext(ReadingsContext);
  if (!value) throw new Error('useReadings must be used inside ReadingsProvider');
  return value;
}
