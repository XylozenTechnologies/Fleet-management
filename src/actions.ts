import type { Data, Entry } from './types';
import { uid } from './store';

export function addReading(d: Data, truckId: string, km: number, date: string): Data {
  return {
    ...d,
    trucks: d.trucks.map((t) => (t.id === truckId ? { ...t, odometer: km, odometerDate: date } : t)),
    readings: [{ id: uid(), truckId, km, date, by: d.settings.userName }, ...d.readings],
  };
}

/** Saves a completed job and rolls the rule forward to its next due point. */
export function completeWork(d: Data, entry: Entry): Data {
  const truck = d.trucks.find((t) => t.id === entry.truckId)!;
  const next = entry.odometer > truck.odometer ? addReading(d, truck.id, entry.odometer, entry.date) : d;
  return {
    ...next,
    history: [entry, ...next.history],
    rules: next.rules.map((r) => {
      if (r.id !== entry.ruleId) return r;
      if (r.schedule === 'once') return { ...r, done: true };
      // A back-dated entry must not pull the schedule backwards.
      if (r.lastDate && entry.date < r.lastDate) return r;
      return { ...r, lastDate: entry.date, lastKm: entry.odometer };
    }),
  };
}

export function deleteTruck(d: Data, id: string): Data {
  return {
    ...d,
    trucks: d.trucks.filter((t) => t.id !== id),
    rules: d.rules.filter((r) => r.truckId !== id),
    history: d.history.filter((h) => h.truckId !== id),
    readings: d.readings.filter((r) => r.truckId !== id),
  };
}
