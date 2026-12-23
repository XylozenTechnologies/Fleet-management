import type { Data, Entry, Rule, Settings, Truck } from './types';
import { addDays, addMonths, today } from './lib/due';

export const defaultSettings: Settings = { leadDays: 30, leadKm: 2000, dueDays: 7, dueKm: 500, staleDays: 7, userName: '', email: '', phone: '' };

export const emptyData = (): Data => ({ version: 1, sample: false, trucks: [], rules: [], history: [], readings: [], settings: { ...defaultSettings } });

// [make, model, body type, tonnes, odometer]
const FLEET: [string, string, string, number, number][] = [
  ['Tata', 'Prima 2830.K', 'Tipper', 18, 184320],
  ['Ashok Leyland', '2820', 'Open body', 18.5, 241870],
  ['BharatBenz', '3528C', 'Tipper', 22, 132460],
  ['Eicher', 'Pro 3019', 'Container', 12, 97210],
  ['Tata', 'LPT 1618', 'Open body', 10, 312540],
  ['Ashok Leyland', 'Ecomet 1615', 'Container', 10, 154980],
  ['BharatBenz', '1917R', 'Refrigerated', 12, 88640],
  ['Tata', 'Signa 4825.T', 'Trailer', 35, 276300],
  ['Eicher', 'Pro 6048', 'Trailer', 35, 205110],
  ['Ashok Leyland', '4220', 'Tanker', 28, 167890],
  ['Tata', '407 Gold', 'Light goods', 2.5, 76420],
  ['Mahindra', 'Furio 14', 'Open body', 9, 64350],
  ['BharatBenz', '2823R', 'Tanker', 18, 143770],
  ['Eicher', 'Pro 2095', 'Container', 6, 58930],
  ['Tata', 'Ultra 1918', 'Open body', 12, 119680],
];

/** Rules added after the first release: battery, air filter and brakes. */
export function newRules(truckId: string, heavy: boolean, odometer: number, now: string, i?: number): Rule[] {
  // Sample trucks get spread-out "last done" dates; real trucks start from today.
  const ago = (days: number) => (i === undefined ? now : addDays(now, -(((i * 71 + days) % 1000))));
  const base = { truckId, schedule: 'repeat' as const, lastKm: odometer };
  return [
    { ...base, id: `${truckId}-battery`, type: 'Battery', name: heavy ? 'Batteries (2 x 12V)' : 'Battery', intervalMonths: 36, lastDate: ago(300) },
    { ...base, id: `${truckId}-airfilter`, type: 'Air filter', name: 'Air filter', intervalMonths: 3, lastDate: i === undefined ? now : addDays(now, -((i * 13 + 10) % 95)) },
    { ...base, id: `${truckId}-brakes`, type: 'Brakes', name: heavy ? 'Brake liners' : 'Brake pads', intervalMonths: 6, intervalKm: heavy ? 30000 : 40000, lastDate: i === undefined ? now : addDays(now, -((i * 29 + 15) % 170)), lastKm: i === undefined ? odometer : odometer - ((i * 2713 + 2000) % 25000) },
    { ...base, id: `${truckId}-chassis`, type: 'Chassis', name: 'Chassis', intervalMonths: 24, lastDate: i === undefined ? now : addDays(now, -((i * 97 + 120) % 700)) },
    { ...base, id: `${truckId}-suspension`, type: 'Suspension', name: 'Suspension', intervalMonths: 24, lastDate: i === undefined ? now : addDays(now, -((i * 83 + 90) % 700)) },
    { ...base, id: `${truckId}-diagnostics`, type: 'Diagnostics', name: 'Vehicle diagnostics', intervalMonths: 12, lastDate: i === undefined ? now : addDays(now, -((i * 47 + 60) % 350)) },
  ];
}

/** Keys of the rules newRules() creates, recorded in Data.addedDefaults once added. */
export const DEFAULT_KEYS = ['battery', 'airfilter', 'brakes', 'chassis', 'suspension', 'diagnostics'];

export function sampleData(now = today()): Data {
  const rules: Rule[] = [];
  const history: Entry[] = [];
  const trucks: Truck[] = FLEET.map(([make, model, type, capacityT, odometer], i) => {
    const id = `t${i + 1}`;
    // Spread the fleet so the sample shows every status.
    const offset = (n: number) => ((i * 47 + n * 89) % 330) - 6;
    const heavy = capacityT >= 18;
    const oilKm = heavy ? 15000 : 10000;
    const oilDone = odometer - ((i * 2377 + 3100) % (oilKm + 400));
    const add = (r: Omit<Rule, 'id' | 'truckId' | 'schedule'>) => rules.push({ id: `${id}r${rules.length}`, truckId: id, schedule: 'repeat', ...r });
    add({ type: 'Oil change', name: 'Engine oil and filter', intervalMonths: 6, intervalKm: oilKm, lastDate: addDays(now, -((i * 17 + 40) % 150)), lastKm: oilDone });
    add({ type: 'Routine service', name: 'General service', intervalMonths: heavy ? 4 : 6, intervalKm: heavy ? 20000 : 15000, lastDate: addDays(now, -((i * 23 + 20) % 100)), lastKm: odometer - ((i * 1931) % 14000) });
    add({ type: 'Tyres', name: heavy ? 'Rear axle tyres' : 'All tyres', intervalMonths: 36, intervalKm: heavy ? 30000 : 40000, lastDate: addDays(now, -((i * 61 + 200) % 900)), lastKm: odometer - ((i * 4243 + 5000) % 29000) });
    for (const r of newRules(id, heavy, odometer, now, i)) rules.push({ ...r, id: `${id}r${rules.length}` });
    history.push({ id: `${id}h`, truckId: id, ruleId: `${id}r${rules.findIndex((r) => r.truckId === id)}`, type: 'Oil change', title: 'Engine oil and filter', date: rules.find((r) => r.truckId === id)!.lastDate!, odometer: oilDone, work: 'Engine oil and oil filter replaced', remarks: '', cost: heavy ? 9800 : 5200 });

    // A few fixed dates so the sample always has something due and overdue.
    const fitExpiry = addDays(now, ({ 1: 4, 8: 21 } as Record<number, number>)[i] ?? offset(1));
    const insExpiry = addDays(now, ({ 5: -3, 10: 6 } as Record<number, number>)[i] ?? offset(2));
    return {
      id,
      reg: `TN ${38 + (i % 4)} ${'ABCDEFGHJKLMNPQ'[i]}Z ${String(1204 + i * 537).slice(0, 4)}`,
      make, model, type, capacityT, odometer,
      odometerDate: addDays(now, -((i * 3) % 11)),
      fitness: { certNo: `FC-${26000 + i * 113}`, issueDate: addMonths(fitExpiry, -12), expiryDate: fitExpiry, nextCheckDate: addDays(fitExpiry, -15), result: 'Passed' },
      insurance: { insurer: i % 2 ? 'Sample General Insurance' : 'Example Assurance Co.', policyNo: `POL-${884000 + i * 271}`, startDate: addDays(addMonths(insExpiry, -12), 1), expiryDate: insExpiry, renewal: 'Not started' },
    };
  });
  return { version: 1, sample: true, addedDefaults: DEFAULT_KEYS, trucks, rules, history, readings: [], settings: { ...defaultSettings } };
}
