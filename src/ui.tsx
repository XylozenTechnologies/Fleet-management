import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_LABEL, type Item, type Status } from './lib/due';
import type { Truck } from './types';

export const fmtDate = (iso?: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '–';
export const fmtKm = (n?: number) => (n === undefined ? '–' : `${n.toLocaleString('en-IN')} km`);
export const fmtMoney = (n?: number) => (n === undefined ? '–' : `₹${n.toLocaleString('en-IN')}`);

const plural = (n: number, w: string) => `${n.toLocaleString('en-IN')} ${w}${n === 1 ? '' : 's'}`;

export function remaining(i: Item): string {
  const parts: string[] = [];
  if (i.daysLeft !== undefined)
    parts.push(i.daysLeft < 0 ? `${plural(-i.daysLeft, 'day')} late` : i.daysLeft === 0 ? 'due today' : `in ${plural(i.daysLeft, 'day')}`);
  if (i.kmLeft !== undefined) parts.push(i.kmLeft < 0 ? `${fmtKm(-i.kmLeft)} over` : `${fmtKm(i.kmLeft)} left`);
  return parts.join(', ') || 'No threshold set';
}

export const Badge = ({ status }: { status: Status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>;

export const Plate = ({ reg, big }: { reg: string; big?: boolean }) => <span className={big ? 'plate big' : 'plate'}>{reg}</span>;

export const Odometer = ({ km }: { km: number }) => (
  <span className="odo" aria-label={`${fmtKm(km)} on odometer`}>
    {String(km).padStart(6, '0').split('').map((c, i) => <b key={i} aria-hidden="true">{c}</b>)}
    <small aria-hidden="true">km</small>
  </span>
);

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="ghost" onClick={onClose}>Close</button>
      </header>
      {children}
    </dialog>
  );
}

export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      {children}
      {hint && <em>{hint}</em>}
    </label>
  );
}

export function TaskList({ items, trucks, onDone, empty }: { items: Item[]; trucks?: Truck[]; onDone: (i: Item) => void; empty: string }) {
  if (!items.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="tasks">
      {items.map((i) => {
        const truck = trucks?.find((t) => t.id === i.truckId);
        return (
          <li key={i.key} className={i.status}>
            <div className="what">
              {truck && <Link to={`/trucks/${truck.id}`}><Plate reg={truck.reg} /></Link>}
              <strong>{i.title}</strong>
              <span className="muted">{i.type}{truck && `, odometer ${fmtKm(truck.odometer)}`}</span>
            </div>
            <dl>
              <div><dt>Due date</dt><dd>{fmtDate(i.dueDate)}</dd></div>
              <div><dt>Due at</dt><dd>{fmtKm(i.dueKm)}</dd></div>
            </dl>
            <div className="state">
              <Badge status={i.status} />
              <span>{remaining(i)}</span>
            </div>
            <button type="button" onClick={() => onDone(i)}>
              {i.kind === 'insurance' || i.kind === 'fitness' ? 'Record renewal' : 'Mark done'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
