import { describe, expect, it } from 'vitest';
import { addMonths, statusOf, thresholds, truckItems } from './due';
import type { Rule, Settings, Truck } from '../types';

const s: Settings = { leadDays: 30, leadKm: 2000, dueDays: 7, dueKm: 500, staleDays: 7, userName: '', email: '', phone: '' };
const tyre: Rule = { id: 'r', truckId: 't', type: 'Tyres', name: 'Tyres', schedule: 'repeat', intervalMonths: 36, intervalKm: 30000, lastDate: '2025-01-10', lastKm: 100000 };
const truck = (odometer: number): Truck => ({
  id: 't', reg: 'X', make: '', model: '', type: '', capacityT: 1, odometer, odometerDate: '2026-01-01',
  fitness: { certNo: '', issueDate: '', expiryDate: '', nextCheckDate: '', result: 'Passed' },
  insurance: { insurer: '', policyNo: '', startDate: '', expiryDate: '', renewal: 'Not started' },
});

describe('due logic', () => {
  it('derives both thresholds from the rule', () => {
    expect(thresholds(tyre)).toEqual({ dueDate: '2028-01-10', dueKm: 130000 });
  });
  it('clamps month ends', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
  });
  it('triggers on distance before date', () => {
    expect(truckItems(truck(130001), [tyre], s, '2026-01-01')[0].status).toBe('overdue');
  });
  it('triggers on date before distance', () => {
    expect(truckItems(truck(101000), [tyre], s, '2028-01-11')[0].status).toBe('overdue');
  });
  it('grades lead windows', () => {
    const lead = { days: 30, km: 2000 };
    expect(statusOf(31, 2001, lead, s)).toBe('ok');
    expect(statusOf(30, undefined, lead, s)).toBe('upcoming');
    expect(statusOf(undefined, 500, lead, s)).toBe('due');
    expect(statusOf(0, undefined, lead, s)).toBe('due');
    expect(statusOf(-1, 9999, lead, s)).toBe('overdue');
  });
  it('skips completed one-off jobs', () => {
    expect(truckItems(truck(0), [{ ...tyre, schedule: 'once', done: true }], s)).toHaveLength(0);
  });
});
