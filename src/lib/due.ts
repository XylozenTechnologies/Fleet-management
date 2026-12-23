import type { Data, Rule, Settings, Truck } from '../types';

export type Status = 'overdue' | 'due' | 'upcoming' | 'ok';
export const STATUS_LABEL: Record<Status, string> = { overdue: 'Overdue', due: 'Due now', upcoming: 'Upcoming', ok: 'On schedule' };
const RANK: Record<Status, number> = { overdue: 0, due: 1, upcoming: 2, ok: 3 };

export interface Item {
  key: string;
  truckId: string;
  kind: 'rule' | 'fitness' | 'inspection' | 'insurance';
  ruleId?: string;
  type: string;
  title: string;
  dueDate?: string;
  dueKm?: number;
  daysLeft?: number;
  kmLeft?: number;
  status: Status;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);

/** Month arithmetic that clamps to month end: 31 Jan + 1 month = 28/29 Feb. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + months + 1, 0).getDate();
  return toISO(new Date(y, m - 1 + months, Math.min(d, last)));
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toISO(new Date(y, m - 1, d + days));
}

export function thresholds(r: Rule): { dueDate?: string; dueKm?: number } {
  if (r.schedule === 'once') return { dueDate: r.dueDate || undefined, dueKm: r.dueKm };
  return {
    dueDate: r.intervalMonths && r.lastDate ? addMonths(r.lastDate, r.intervalMonths) : undefined,
    dueKm: r.intervalKm && r.lastKm !== undefined ? r.lastKm + r.intervalKm : undefined,
  };
}

/** Whichever threshold is reached first decides the status. */
export function statusOf(
  daysLeft: number | undefined,
  kmLeft: number | undefined,
  lead: { days: number; km: number },
  s: Pick<Settings, 'dueDays' | 'dueKm'>,
): Status {
  const d = daysLeft ?? Infinity;
  const k = kmLeft ?? Infinity;
  if (d < 0 || k < 0) return 'overdue';
  if (d <= Math.min(s.dueDays, lead.days) || k <= Math.min(s.dueKm, lead.km)) return 'due';
  if (d <= lead.days || k <= lead.km) return 'upcoming';
  return 'ok';
}

export function truckItems(truck: Truck, rules: Rule[], s: Settings, now = today()): Item[] {
  const make = (
    base: Pick<Item, 'key' | 'kind' | 'type' | 'title' | 'ruleId'>,
    dueDate?: string,
    dueKm?: number,
    lead = { days: s.leadDays, km: s.leadKm },
  ): Item => {
    const daysLeft = dueDate ? daysBetween(now, dueDate) : undefined;
    const kmLeft = dueKm !== undefined ? dueKm - truck.odometer : undefined;
    return { ...base, truckId: truck.id, dueDate, dueKm, daysLeft, kmLeft, status: statusOf(daysLeft, kmLeft, lead, s) };
  };

  const items = rules
    .filter((r) => r.truckId === truck.id && !r.done)
    .map((r) => {
      const t = thresholds(r);
      return make(
        { key: r.id, kind: 'rule', ruleId: r.id, type: r.type, title: r.name },
        t.dueDate,
        t.dueKm,
        { days: r.leadDays ?? s.leadDays, km: r.leadKm ?? s.leadKm },
      );
    });

  const { fitness: f, insurance: i } = truck;
  if (f.expiryDate) items.push(make({ key: `${truck.id}-fit`, kind: 'fitness', type: 'Fitness', title: 'Fitness certificate expiry' }, f.expiryDate));
  if (f.nextCheckDate) items.push(make({ key: `${truck.id}-chk`, kind: 'inspection', type: 'Inspection', title: 'Inspection check' }, f.nextCheckDate));
  if (i.expiryDate) items.push(make({ key: `${truck.id}-ins`, kind: 'insurance', type: 'Insurance', title: 'Insurance expiry' }, i.expiryDate));
  return items.sort(byUrgency);
}

/** Most urgent first. 100 km is treated as roughly one day so date and km items can be compared. */
export function byUrgency(a: Item, b: Item): number {
  const score = (x: Item) => Math.min(x.daysLeft ?? Infinity, x.kmLeft !== undefined ? x.kmLeft / 100 : Infinity);
  return RANK[a.status] - RANK[b.status] || score(a) - score(b);
}

export const worst = (items: Item[]): Status => items.reduce<Status>((w, i) => (RANK[i.status] < RANK[w] ? i.status : w), 'ok');

export const fleetItems = (data: Data, now = today()) =>
  data.trucks.flatMap((t) => truckItems(t, data.rules, data.settings, now)).sort(byUrgency);
