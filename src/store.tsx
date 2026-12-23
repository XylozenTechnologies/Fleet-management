import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Data } from './types';
import { DEFAULT_KEYS, newRules, sampleData } from './seed';
import { today } from './lib/due';

const KEY = 'fleet-maintenance-v1';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** One-off upgrade: give existing trucks any default rules (battery, air filter, brakes, chassis) not added before. */
function addDefaults(d: Data): Data {
  // 'battery-airfilter-brakes' was the marker used before per-rule keys.
  const done = new Set(d.addedDefaults?.includes('battery-airfilter-brakes') ? ['battery', 'airfilter', 'brakes', ...d.addedDefaults] : d.addedDefaults);
  const pending = DEFAULT_KEYS.filter((k) => !done.has(k));
  if (!pending.length) return d;
  const now = today();
  // The old sample "Leaf spring inspection" was 12 months; suspension is now every 2 years.
  const rules = pending.includes('suspension')
    ? d.rules.map((r) => (r.type === 'Suspension' && r.name === 'Leaf spring inspection' && r.intervalMonths === 12 ? { ...r, name: 'Suspension', intervalMonths: 24 } : r))
    : d.rules;
  const extra = d.trucks.flatMap((t) =>
    newRules(t.id, t.capacityT >= 18, t.odometer, now).filter((n) => pending.some((k) => n.id.endsWith(`-${k}`)) && !rules.some((r) => r.truckId === t.id && r.type === n.type)),
  );
  return { ...d, rules: [...rules, ...extra], addedDefaults: [...done, ...pending] };
}

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return addDefaults(JSON.parse(raw) as Data);
  } catch {
    // Unreadable storage: keep the bytes for recovery and start from the sample.
    const raw = localStorage.getItem(KEY);
    if (raw) localStorage.setItem(`${KEY}-corrupt`, raw);
  }
  return sampleData();
}

interface Store {
  data: Data;
  update: (fn: (d: Data) => Data) => void;
  saveError: boolean;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [data]);

  // Keep a second open tab from overwriting newer data with stale state.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) setData(JSON.parse(e.newValue) as Data);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return <Ctx.Provider value={{ data, update: setData, saveError }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx)!;
