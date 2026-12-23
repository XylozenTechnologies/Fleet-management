import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { STATUS_LABEL, addDays, fleetItems, today, worst, type Item, type Status } from '../lib/due';
import { Plate, TaskList } from '../ui';
import { CompleteForm } from '../forms';

export default function Dashboard() {
  const { data } = useStore();
  const [status, setStatus] = useState<Status | 'attention' | 'all'>('attention');
  const [truckId, setTruck] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [doing, setDoing] = useState<Item>();

  const items = fleetItems(data);
  const byTruck = data.trucks.map((t) => {
    const mine = items.filter((i) => i.truckId === t.id);
    return { truck: t, status: worst(mine), open: mine.filter((i) => i.status !== 'ok').length, next: mine[0] };
  });
  const types = [...new Set(items.map((i) => i.type))].sort();

  const shown = items.filter(
    (i) =>
      (status === 'all' || (status === 'attention' ? i.status !== 'ok' : i.status === status)) &&
      (!truckId || i.truckId === truckId) &&
      (!type || i.type === type) &&
      // A date range only matches items that have a due date.
      (!from || (i.dueDate !== undefined && i.dueDate >= from)) &&
      (!to || (i.dueDate !== undefined && i.dueDate <= to)),
  );

  const count = (s: Status) => items.filter((i) => i.status === s).length;
  const stale = data.trucks.filter((t) => t.odometerDate < addDays(today(), -data.settings.staleDays));
  const summary = items.filter((i) => i.status === 'overdue' || i.status === 'due')
    .map((i) => `${data.trucks.find((t) => t.id === i.truckId)!.reg}: ${i.title} (${STATUS_LABEL[i.status]})`);
  const message = encodeURIComponent(`Fleet maintenance, ${today()}\n${summary.join('\n')}`);

  return (
    <>
      <header className="page">
        <h1>Fleet today</h1>
        <p className="muted">{data.trucks.length} trucks</p>
      </header>

      <div className="tally" role="group" aria-label="Filter tasks by status">
        {(['overdue', 'due', 'upcoming', 'ok'] as Status[]).map((s) => (
          <button key={s} type="button" className={s} aria-pressed={status === s} onClick={() => setStatus(status === s ? 'attention' : s)}>
            <b>{count(s)}</b>{STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {stale.length > 0 && (
        <p className="warn">
          {stale.length} {stale.length === 1 ? 'truck has' : 'trucks have'} no odometer reading in the last {data.settings.staleDays} days, so distance reminders may be late.{' '}
          <Link to="/odometer">Update readings</Link>
        </p>
      )}

      {data.trucks.length === 0 ? (
        <p className="empty">No trucks yet. <Link to="/trucks">Add the first truck</Link></p>
      ) : (
        <section aria-label="Truck status">
          <ul className="yard">
            {byTruck.map(({ truck, status: s, open, next }) => (
              <li key={truck.id}>
                <Link to={`/trucks/${truck.id}`} className={s}>
                  <Plate reg={truck.reg} />
                  <span className="muted">{truck.make} {truck.model}</span>
                  <span className="line">{open ? `${next!.title}${open > 1 ? ` +${open - 1} more` : ''}` : 'Nothing due'}</span>
                  <span className={`badge ${s}`}>{STATUS_LABEL[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="bar">
          <h2>Tasks</h2>
          {summary.length > 0 && (
            <div className="row">
              <a className="button" target="_blank" rel="noreferrer" href={`https://wa.me/${data.settings.phone.replace(/\D/g, '')}?text=${message}`}>Share on WhatsApp</a>
              <a className="button" href={`mailto:${data.settings.email}?subject=Fleet maintenance due&body=${message}`}>Email list</a>
            </div>
          )}
        </div>
        <div className="filters">
          <label>Status
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="attention">Needs attention</option>
              <option value="overdue">Overdue</option>
              <option value="due">Due now</option>
              <option value="upcoming">Upcoming</option>
              <option value="ok">On schedule</option>
              <option value="all">Everything</option>
            </select>
          </label>
          <label>Truck
            <select value={truckId} onChange={(e) => setTruck(e.target.value)}>
              <option value="">All trucks</option>
              {data.trucks.map((t) => <option key={t.id} value={t.id}>{t.reg}</option>)}
            </select>
          </label>
          <label>Maintenance type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label>Due from<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>Due to<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <TaskList items={shown} trucks={data.trucks} onDone={setDoing} empty="No tasks match these filters." />
      </section>

      {doing && <CompleteForm truck={data.trucks.find((t) => t.id === doing.truckId)!} item={doing} onClose={() => setDoing(undefined)} />}
    </>
  );
}
