import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { uid, useStore } from '../store';
import { addReading, deleteTruck } from '../actions';
import { thresholds, today, truckItems, type Item } from '../lib/due';
import { Odometer, Plate, TaskList, fmtDate, fmtKm } from '../ui';
import { CompleteForm, FitnessForm, InsuranceForm, RuleForm, TruckForm } from '../forms';
import type { Rule } from '../types';
import HistoryList from './HistoryList';

type Dialog = { kind: 'truck' | 'fitness' | 'insurance' | 'log' } | { kind: 'rule'; rule?: Rule } | { kind: 'done'; item: Item };

export default function TruckDetail() {
  const { id } = useParams();
  const { data, update } = useStore();
  const nav = useNavigate();
  const [dialog, setDialog] = useState<Dialog>();
  const [km, setKm] = useState('');
  const truck = data.trucks.find((t) => t.id === id);
  if (!truck) return <p className="empty">This truck is not in the fleet. <Link to="/trucks">See all trucks</Link></p>;

  const close = () => setDialog(undefined);
  const items = truckItems(truck, data.rules, data.settings);
  const rules = data.rules.filter((r) => r.truckId === truck.id && !r.done);
  const readings = data.readings.filter((r) => r.truckId === truck.id).slice(0, 5);
  const { fitness: f, insurance: i } = truck;
  const sources = data.trucks.filter((t) => t.id !== truck.id && data.rules.some((r) => r.truckId === t.id && r.schedule === 'repeat'));

  const saveKm = (e: FormEvent) => {
    e.preventDefault();
    const next = Number(km);
    if (next < truck.odometer && !confirm(`${fmtKm(next)} is lower than the last reading of ${fmtKm(truck.odometer)}. Save it as a correction?`)) return;
    update((d) => addReading(d, truck.id, next, today()));
    setKm('');
  };

  const copyFrom = (sourceId: string) => {
    const have = new Set(rules.map((r) => r.name.toLowerCase()));
    const copies = data.rules
      .filter((r) => r.truckId === sourceId && r.schedule === 'repeat' && !have.has(r.name.toLowerCase()))
      .map((r) => ({ ...r, id: uid(), truckId: truck.id, lastDate: today(), lastKm: truck.odometer }));
    if (!copies.length) return alert('This truck already has all of those rules.');
    if (confirm(`Copy ${copies.length} rules? Each starts counting from today at ${fmtKm(truck.odometer)}. Edit a rule to set when it was really last done.`))
      update((d) => ({ ...d, rules: [...d.rules, ...copies] }));
  };

  return (
    <>
      <header className="truck">
        <div>
          <h1><Plate reg={truck.reg} big /></h1>
          <p>{truck.make} {truck.model}, {truck.type.toLowerCase()}, {truck.capacityT} t capacity</p>
          <div className="row">
            <button type="button" onClick={() => setDialog({ kind: 'truck' })}>Edit truck</button>
            <button type="button" className="ghost danger" onClick={() => {
              if (confirm(`Delete ${truck.reg} with its rules and history? This cannot be undone.`)) {
                update((d) => deleteTruck(d, truck.id));
                nav('/trucks');
              }
            }}>Delete</button>
          </div>
        </div>
        <form className="reading" onSubmit={saveKm}>
          <Odometer km={truck.odometer} />
          <span className="muted">Read on {fmtDate(truck.odometerDate)}</span>
          <div className="row">
            <input type="number" inputMode="numeric" min="0" step="1" required aria-label="New odometer reading in km" placeholder="New reading (km)" value={km} onChange={(e) => setKm(e.target.value)} />
            <button className="primary">Save reading</button>
          </div>
        </form>
      </header>

      <section>
        <div className="bar">
          <h2>What is due</h2>
          <button type="button" onClick={() => setDialog({ kind: 'log' })}>Log unscheduled work</button>
        </div>
        <TaskList items={items} onDone={(item) => setDialog({ kind: 'done', item })} empty="Nothing is being tracked. Add a maintenance rule or certificate dates." />
      </section>

      <div className="two">
        <section className="doc">
          <div className="bar"><h2>Fitness and inspection</h2><button type="button" onClick={() => setDialog({ kind: 'fitness' })}>Edit</button></div>
          <dl>
            <div><dt>Certificate</dt><dd>{f.certNo || '–'}</dd></div>
            <div><dt>Result</dt><dd>{f.result}</dd></div>
            <div><dt>Issued</dt><dd>{fmtDate(f.issueDate)}</dd></div>
            <div><dt>Expires</dt><dd>{fmtDate(f.expiryDate)}</dd></div>
            <div><dt>Next check</dt><dd>{fmtDate(f.nextCheckDate)}</dd></div>
          </dl>
        </section>
        <section className="doc">
          <div className="bar"><h2>Insurance</h2><button type="button" onClick={() => setDialog({ kind: 'insurance' })}>Edit</button></div>
          <dl>
            <div><dt>Insurer</dt><dd>{i.insurer || '–'}</dd></div>
            <div><dt>Policy</dt><dd>{i.policyNo || '–'}</dd></div>
            <div><dt>Starts</dt><dd>{fmtDate(i.startDate)}</dd></div>
            <div><dt>Expires</dt><dd>{fmtDate(i.expiryDate)}</dd></div>
            <div><dt>Renewal</dt><dd>{i.renewal}</dd></div>
          </dl>
        </section>
      </div>

      <section>
        <div className="bar">
          <h2>Maintenance rules</h2>
          <div className="row">
            {sources.length > 0 && (
              <select aria-label="Copy rules from another truck" value="" onChange={(e) => copyFrom(e.target.value)}>
                <option value="" disabled>Copy rules from…</option>
                {sources.map((t) => <option key={t.id} value={t.id}>{t.reg} ({t.make} {t.model})</option>)}
              </select>
            )}
            <button type="button" className="primary" onClick={() => setDialog({ kind: 'rule' })}>Add rule</button>
          </div>
        </div>
        {rules.length === 0 ? <p className="empty">No rules yet for this truck.</p> : (
          <ul className="rules">
            {rules.map((r) => {
              const t = thresholds(r);
              const every = r.schedule === 'once'
                ? `One-off: ${[t.dueDate && fmtDate(t.dueDate), t.dueKm !== undefined && fmtKm(t.dueKm)].filter(Boolean).join(' or ')}`
                : `Every ${[r.intervalMonths && `${r.intervalMonths} months`, r.intervalKm && fmtKm(r.intervalKm)].filter(Boolean).join(' or ')}`;
              return (
                <li key={r.id}>
                  <span><strong>{r.name}</strong><span className="muted">{r.type}. {every}</span></span>
                  <span className="row">
                    <button type="button" onClick={() => setDialog({ kind: 'rule', rule: r })}>Edit</button>
                    <button type="button" className="ghost danger" onClick={() => confirm(`Delete the rule "${r.name}"? Its history is kept.`) && update((d) => ({ ...d, rules: d.rules.filter((x) => x.id !== r.id) }))}>Delete</button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2>History</h2>
        <HistoryList entries={data.history.filter((h) => h.truckId === truck.id).sort((a, b) => b.date.localeCompare(a.date))} empty="No completed work recorded for this truck." />
      </section>

      {readings.length > 0 && (
        <section>
          <h2>Recent odometer updates</h2>
          <ul className="plain">
            {readings.map((r) => <li key={r.id}>{fmtDate(r.date)}: {fmtKm(r.km)}{r.by && `, entered by ${r.by}`}</li>)}
          </ul>
        </section>
      )}

      {dialog?.kind === 'truck' && <TruckForm truck={truck} onClose={close} />}
      {dialog?.kind === 'fitness' && <FitnessForm truck={truck} onClose={close} />}
      {dialog?.kind === 'insurance' && <InsuranceForm truck={truck} onClose={close} />}
      {dialog?.kind === 'rule' && <RuleForm truck={truck} rule={dialog.rule} onClose={close} />}
      {dialog?.kind === 'log' && <CompleteForm truck={truck} onClose={close} />}
      {dialog?.kind === 'done' && <CompleteForm truck={truck} item={dialog.item} onClose={close} />}
    </>
  );
}
