import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { truckItems, worst } from '../lib/due';
import { Badge, Odometer, Plate } from '../ui';
import { TruckForm } from '../forms';

export default function Trucks() {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const nav = useNavigate();
  const needle = q.toLowerCase().replace(/\s/g, '');
  const shown = data.trucks.filter((t) => `${t.reg}${t.make}${t.model}${t.type}`.toLowerCase().replace(/\s/g, '').includes(needle));

  return (
    <>
      <header className="page">
        <h1>Trucks</h1>
        <button type="button" className="primary" onClick={() => setAdding(true)}>Add truck</button>
      </header>
      <input className="search" type="search" aria-label="Search trucks" placeholder="Search registration, make, model or type" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 ? (
        <p className="empty">{data.trucks.length ? 'No trucks match that search.' : 'No trucks yet. Add one to start tracking.'}</p>
      ) : (
        <ul className="rows">
          {shown.map((t) => (
            <li key={t.id}>
              <Link to={`/trucks/${t.id}`}>
                <Plate reg={t.reg} />
                <span><strong>{t.make} {t.model}</strong><span className="muted">{t.type}, {t.capacityT} t</span></span>
                <Odometer km={t.odometer} />
                <Badge status={worst(truckItems(t, data.rules, data.settings))} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {adding && <TruckForm onClose={(id) => { setAdding(false); if (id) nav(`/trucks/${id}`); }} />}
    </>
  );
}
