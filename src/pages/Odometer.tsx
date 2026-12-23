import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import { addReading } from '../actions';
import { today } from '../lib/due';
import { Plate, fmtDate, fmtKm } from '../ui';

export default function OdometerPage() {
  const { data, update } = useStore();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(0);
  const changes = Object.entries(draft).filter(([, v]) => v !== '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const lower = changes.filter(([id, v]) => Number(v) < data.trucks.find((t) => t.id === id)!.odometer);
    if (lower.length && !confirm(`${lower.length} of these readings are lower than the last one. Save them as corrections?`)) return;
    update((d) => changes.reduce((acc, [id, v]) => addReading(acc, id, Number(v), today()), d));
    setSaved(changes.length);
    setDraft({});
  };

  return (
    <>
      <header className="page">
        <h1>Odometer readings</h1>
        <p className="muted">Fill in only the trucks you have a reading for.</p>
      </header>
      {saved > 0 && <p className="ok-note" role="status">Saved {saved} {saved === 1 ? 'reading' : 'readings'}.</p>}
      <form onSubmit={submit}>
        <ul className="rows entry">
          {data.trucks.map((t) => {
            const v = draft[t.id] ?? '';
            const diff = v === '' ? undefined : Number(v) - t.odometer;
            return (
              <li key={t.id}>
                <Plate reg={t.reg} />
                <span><strong>{fmtKm(t.odometer)}</strong><span className="muted">on {fmtDate(t.odometerDate)}</span></span>
                <input type="number" inputMode="numeric" min="0" step="1" aria-label={`New reading for ${t.reg}`} placeholder="New reading (km)" value={v}
                  onChange={(e) => { setSaved(0); setDraft({ ...draft, [t.id]: e.target.value }); }} />
                <span className={diff !== undefined && (diff < 0 || diff > 5000) ? 'error' : 'muted'}>
                  {diff === undefined ? '' : diff < 0 ? 'Lower than last reading' : `+${fmtKm(diff)}${diff > 5000 ? ', please check' : ''}`}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="sticky"><button className="primary" disabled={!changes.length}>{changes.length ? `Save ${changes.length} ${changes.length === 1 ? 'reading' : 'readings'}` : 'Save readings'}</button></div>
      </form>
    </>
  );
}
