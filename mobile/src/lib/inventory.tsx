import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api, type Batch, type BatchStatus, type Category, type Inventory } from './api';
import { useSession } from './session';

export type Filters = {
  query: string;
  category: Category | 'All';
  status: BatchStatus | 'All';
  fridge: number | 'All';
};

export const NO_FILTERS: Filters = { query: '', category: 'All', status: 'All', fridge: 'All' };

export function filterBatches(batches: Batch[], filters: Filters) {
  const query = filters.query.trim().toLowerCase();
  return batches.filter((b) =>
    (!query || b.serial.toLowerCase().includes(query) || b.name.toLowerCase().includes(query)) &&
    (filters.category === 'All' || b.category === filters.category) &&
    (filters.status === 'All' || b.status === filters.status) &&
    (filters.fridge === 'All' || b.fridge_id === filters.fridge));
}

type InventoryState = {
  data: Inventory | null;
  error: string | null;
  refresh: () => Promise<void>;
  filters: Filters;
  setFilters: (filters: Filters) => void;
};

const InventoryContext = createContext<InventoryState | null>(null);
const POLL_MS = 5000;

export function InventoryProvider({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const [data, setData] = useState<Inventory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);

  const refresh = useCallback(async () => {
    try {
      setData(await api.inventory());
      setError(null);
    } catch (e) {
      setError((e as Error).message); // keep showing the last good data
    }
  }, []);

  useEffect(() => {
    if (!account) {
      setData(null);
      setFilters(NO_FILTERS);
      return;
    }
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
  }, [account, refresh]);

  return (
    <InventoryContext.Provider value={{ data, error, refresh, filters, setFilters }}>
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const value = useContext(InventoryContext);
  if (!value) throw new Error('useInventory must be used inside InventoryProvider');
  return value;
}
