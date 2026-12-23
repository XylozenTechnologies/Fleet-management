import { useState } from 'react';
import { useStore } from '../store';
import { download } from '../lib/files';
import { today } from '../lib/due';
import { fmtMoney } from '../ui';
import HistoryList from './HistoryList';

/** Quote every cell, and neutralise text a spreadsheet would run as a formula. */
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function History() {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [truckId, setTruck] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const reg = (id: string) => data.trucks.find((t) => t.id === id)?.reg ?? '';
  const needle = q.toLowerCase();

  const shown = data.history
    .filter((h) =>
      (!truckId || h.truckId === truckId) && (!type || h.type === type) && (!from || h.date >= from) && (!to || h.date <= to) &&
      `${reg(h.truckId)} ${h.title} ${h.work} ${h.remarks}`.toLowerCase().includes(needle))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = shown.reduce((s, h) => s + (h.cost ?? 0), 0);

  const exportCsv = () => {
    const rows = [
      ['Date', 'Registration', 'Type', 'Item', 'Odometer (km)', 'Work performed', 'Remarks', 'Cost'],
      ...shown.map((h) => [h.date, reg(h.truckId), h.type, h.title, h.odometer, h.work, h.remarks, h.cost]),
    ];
    download(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }), `maintenance-history-${today()}.csv`);
  };

  return (
    <>
      <header className="page">
        <h1>History</h1>
        <button type="button" onClick={exportCsv} disabled={!shown.length}>Export CSV</button>
      </header>
      <input className="search" type="search" aria-label="Search history" placeholder="Search work, remarks or registration" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="filters">
        <label>Truck
          <select value={truckId} onChange={(e) => setTruck(e.target.value)}>
            <option value="">All trucks</option>
            {data.trucks.map((t) => <option key={t.id} value={t.id}>{t.reg}</option>)}
          </select>
        </label>
        <label>Maintenance type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {[...new Set(data.history.map((h) => h.type))].sort().map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <p className="muted">{shown.length} {shown.length === 1 ? 'record' : 'records'}, {fmtMoney(total)} recorded cost</p>
      <HistoryList entries={shown} trucks={data.trucks} empty="No records match." />
    </>
  );
}
