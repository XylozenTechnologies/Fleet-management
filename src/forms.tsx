import { useState, type FormEvent } from 'react';
import type { Entry, Fitness, Insurance, MaintType, Rule, Truck } from './types';
import { MAINT_TYPES } from './types';
import { Field, Modal, fmtDate, fmtKm } from './ui';
import { uid, useStore } from './store';
import { addMonths, thresholds, today, type Item } from './lib/due';
import { completeWork } from './actions';
import { saveFile } from './lib/files';

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  return {
    form,
    str: (k: string) => String(form.get(k) ?? '').trim(),
    num: (k: string) => {
      const v = String(form.get(k) ?? '').trim();
      return v === '' ? undefined : Number(v);
    },
  };
};

const Actions = ({ label, onClose, busy }: { label: string; onClose: () => void; busy?: boolean }) => (
  <footer>
    <button type="button" className="ghost" onClick={onClose}>Cancel</button>
    <button className="primary" disabled={busy}>{label}</button>
  </footer>
);

export function TruckForm({ truck, onClose }: { truck?: Truck; onClose: (id?: string) => void }) {
  const { data, update } = useStore();
  const [error, setError] = useState('');

  const submit = (e: FormEvent<HTMLFormElement>) => {
    const { str, num } = values(e);
    const reg = str('reg').toUpperCase();
    if (data.trucks.some((t) => t.id !== truck?.id && t.reg.replace(/\s/g, '') === reg.replace(/\s/g, '')))
      return setError(`${reg} is already in the fleet.`);
    const base = { reg, make: str('make'), model: str('model'), type: str('type'), capacityT: num('capacity')! };
    const id = truck?.id ?? uid();
    update((d) => ({
      ...d,
      trucks: truck
        ? d.trucks.map((t) => (t.id === id ? { ...t, ...base } : t))
        : [...d.trucks, {
            ...base, id, odometer: num('odometer')!, odometerDate: today(),
            fitness: { certNo: '', issueDate: '', expiryDate: '', nextCheckDate: '', result: 'Pending' },
            insurance: { insurer: '', policyNo: '', startDate: '', expiryDate: '', renewal: 'Not started' },
          }],
    }));
    onClose(id);
  };

  return (
    <Modal title={truck ? 'Edit truck' : 'Add truck'} onClose={() => onClose()}>
      <form onSubmit={submit}>
        <Field label="Registration number" wide><input name="reg" required defaultValue={truck?.reg} placeholder="TN 38 AB 1234" /></Field>
        <Field label="Manufacturer"><input name="make" required defaultValue={truck?.make} /></Field>
        <Field label="Model"><input name="model" required defaultValue={truck?.model} /></Field>
        <Field label="Vehicle type">
          <input name="type" required list="types" defaultValue={truck?.type} />
          <datalist id="types">{['Tipper', 'Open body', 'Container', 'Trailer', 'Tanker', 'Refrigerated', 'Light goods'].map((t) => <option key={t}>{t}</option>)}</datalist>
        </Field>
        <Field label="Carrying capacity (tonnes)"><input name="capacity" type="number" min="0.1" step="0.1" required defaultValue={truck?.capacityT} /></Field>
        {!truck && <Field label="Current odometer (km)"><input name="odometer" type="number" min="0" step="1" required /></Field>}
        {error && <p className="error wide">{error}</p>}
        <Actions label={truck ? 'Save changes' : 'Add truck'} onClose={() => onClose()} />
      </form>
    </Modal>
  );
}

export function RuleForm({ truck, rule, onClose }: { truck: Truck; rule?: Rule; onClose: () => void }) {
  const { data, update } = useStore();
  const [schedule, setSchedule] = useState<Rule['schedule']>(rule?.schedule ?? 'repeat');
  const [error, setError] = useState('');

  const submit = (e: FormEvent<HTMLFormElement>) => {
    const { str, num } = values(e);
    const next: Rule = {
      id: rule?.id ?? uid(), truckId: truck.id, type: str('type') as MaintType, name: str('name'), schedule,
      leadDays: num('leadDays'), leadKm: num('leadKm'),
      ...(schedule === 'repeat'
        ? { intervalMonths: num('intervalMonths'), intervalKm: num('intervalKm'), lastDate: str('lastDate') || undefined, lastKm: num('lastKm') }
        : { dueDate: str('dueDate') || undefined, dueKm: num('dueKm') }),
    };
    if (schedule === 'repeat') {
      if (!next.intervalMonths && !next.intervalKm) return setError('Enter a time interval, a distance interval, or both.');
      if (next.intervalMonths && !next.lastDate) return setError('A time interval needs the date it was last done.');
      if (next.intervalKm && next.lastKm === undefined) return setError('A distance interval needs the odometer reading when it was last done.');
    } else if (!next.dueDate && next.dueKm === undefined) return setError('Enter a due date, a due odometer reading, or both.');
    update((d) => ({ ...d, rules: rule ? d.rules.map((r) => (r.id === rule.id ? next : r)) : [...d.rules, next] }));
    onClose();
  };

  return (
    <Modal title={rule ? 'Edit rule' : 'Add maintenance rule'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Maintenance type">
          <select name="type" defaultValue={rule?.type ?? 'Oil change'}>{MAINT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </Field>
        <Field label="Item or component"><input name="name" required defaultValue={rule?.name} placeholder="Front axle tyres" /></Field>
        <fieldset className="wide choice">
          <legend>Schedule</legend>
          <label><input type="radio" checked={schedule === 'repeat'} onChange={() => setSchedule('repeat')} />Repeats at an interval</label>
          <label><input type="radio" checked={schedule === 'once'} onChange={() => setSchedule('once')} />One-off job</label>
        </fieldset>
        {schedule === 'repeat' ? (
          <>
            <Field label="Every (months)"><input name="intervalMonths" type="number" min="1" step="1" defaultValue={rule?.intervalMonths} /></Field>
            <Field label="Every (km)"><input name="intervalKm" type="number" min="1" step="1" defaultValue={rule?.intervalKm} /></Field>
            <Field label="Last done on"><input name="lastDate" type="date" max={today()} defaultValue={rule?.lastDate ?? today()} /></Field>
            <Field label="Odometer when last done"><input name="lastKm" type="number" min="0" step="1" defaultValue={rule ? rule.lastKm : truck.odometer} /></Field>
          </>
        ) : (
          <>
            <Field label="Due date"><input name="dueDate" type="date" defaultValue={rule?.dueDate} /></Field>
            <Field label="Due at odometer (km)"><input name="dueKm" type="number" min="0" step="1" defaultValue={rule?.dueKm} /></Field>
          </>
        )}
        <p className="note wide">If you set both a date and a distance, the reminder fires on whichever is reached first.</p>
        <Field label="Remind this many days before" hint={`Blank uses ${data.settings.leadDays}`}><input name="leadDays" type="number" min="0" defaultValue={rule?.leadDays} /></Field>
        <Field label="Remind this many km before" hint={`Blank uses ${data.settings.leadKm}`}><input name="leadKm" type="number" min="0" defaultValue={rule?.leadKm} /></Field>
        {error && <p className="error wide">{error}</p>}
        <Actions label={rule ? 'Save rule' : 'Add rule'} onClose={onClose} />
      </form>
    </Modal>
  );
}

export function FitnessForm({ truck, onClose }: { truck: Truck; onClose: () => void }) {
  const { update } = useStore();
  const f = truck.fitness;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const { str } = values(e);
    const fitness: Fitness = { certNo: str('certNo'), issueDate: str('issueDate'), expiryDate: str('expiryDate'), nextCheckDate: str('nextCheckDate'), result: str('result') as Fitness['result'] };
    update((d) => ({ ...d, trucks: d.trucks.map((t) => (t.id === truck.id ? { ...t, fitness } : t)) }));
    onClose();
  };
  return (
    <Modal title="Fitness and inspection" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Certificate number"><input name="certNo" defaultValue={f.certNo} /></Field>
        <Field label="Inspection result">
          <select name="result" defaultValue={f.result}><option>Passed</option><option>Failed</option><option>Pending</option></select>
        </Field>
        <Field label="Issue date"><input name="issueDate" type="date" defaultValue={f.issueDate} /></Field>
        <Field label="Expiry date"><input name="expiryDate" type="date" defaultValue={f.expiryDate} /></Field>
        <Field label="Next check date"><input name="nextCheckDate" type="date" defaultValue={f.nextCheckDate} /></Field>
        <Actions label="Save changes" onClose={onClose} />
      </form>
    </Modal>
  );
}

export function InsuranceForm({ truck, onClose }: { truck: Truck; onClose: () => void }) {
  const { update } = useStore();
  const i = truck.insurance;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const { str } = values(e);
    const insurance: Insurance = { insurer: str('insurer'), policyNo: str('policyNo'), startDate: str('startDate'), expiryDate: str('expiryDate'), renewal: str('renewal') as Insurance['renewal'] };
    update((d) => ({ ...d, trucks: d.trucks.map((t) => (t.id === truck.id ? { ...t, insurance } : t)) }));
    onClose();
  };
  return (
    <Modal title="Insurance" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Insurer"><input name="insurer" defaultValue={i.insurer} /></Field>
        <Field label="Policy or reference number"><input name="policyNo" defaultValue={i.policyNo} /></Field>
        <Field label="Start date"><input name="startDate" type="date" defaultValue={i.startDate} /></Field>
        <Field label="Expiry date"><input name="expiryDate" type="date" defaultValue={i.expiryDate} /></Field>
        <Field label="Renewal status">
          <select name="renewal" defaultValue={i.renewal}><option>Not started</option><option>In progress</option><option>Renewed</option></select>
        </Field>
        <Actions label="Save changes" onClose={onClose} />
      </form>
    </Modal>
  );
}

/** One completion form for maintenance, inspections and renewals. `item` is absent for unscheduled work. */
export function CompleteForm({ truck, item, onClose }: { truck: Truck; item?: Item; onClose: () => void }) {
  const { data, update } = useStore();
  const [date, setDate] = useState(today());
  const [km, setKm] = useState(String(truck.odometer));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rule = data.rules.find((r) => r.id === item?.ruleId);
  const renewal = item?.kind === 'fitness' || item?.kind === 'insurance';
  const inspection = item?.kind === 'inspection';

  const next = rule?.schedule === 'repeat' && km !== '' && date
    ? thresholds({ ...rule, lastDate: date, lastKm: Number(km) })
    : undefined;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    const { form, str, num } = values(e);
    setBusy(true);
    let attachment: Entry['attachment'];
    const file = form.get('file');
    try {
      if (file instanceof File && file.size) {
        attachment = { id: uid(), name: file.name };
        await saveFile(attachment.id, file);
      }
    } catch {
      setBusy(false);
      return setError('The file could not be saved on this device. Remove it or try a smaller one.');
    }
    const entry: Entry = {
      id: uid(), truckId: truck.id, ruleId: rule?.id,
      type: item?.type ?? str('type'), title: item?.title ?? str('title'),
      date, odometer: Number(km), work: str('work'), remarks: str('remarks'), cost: num('cost'), attachment,
    };
    update((d) => {
      const done = completeWork(d, entry);
      if (!item || item.kind === 'rule') return done;
      return {
        ...done,
        trucks: done.trucks.map((t) => {
          if (t.id !== truck.id) return t;
          if (item.kind === 'insurance')
            return { ...t, insurance: { insurer: str('insurer'), policyNo: str('number'), startDate: date, expiryDate: str('newExpiry'), renewal: 'Renewed' as const } };
          if (item.kind === 'fitness')
            return { ...t, fitness: { certNo: str('number'), issueDate: date, expiryDate: str('newExpiry'), nextCheckDate: str('nextCheck'), result: 'Passed' as const } };
          return { ...t, fitness: { ...t.fitness, nextCheckDate: str('nextCheck'), result: str('result') as Fitness['result'] } };
        }),
      };
    });
    onClose();
  };

  const title = !item ? 'Log work' : renewal ? `Record ${item.kind === 'fitness' ? 'fitness' : 'insurance'} renewal` : `Complete: ${item.title}`;

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="note wide">{truck.reg}, {truck.make} {truck.model}. Last reading {fmtKm(truck.odometer)}.</p>
        {!item && (
          <>
            <Field label="Maintenance type"><select name="type">{MAINT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Title"><input name="title" required placeholder="Clutch plate repair" /></Field>
          </>
        )}
        <Field label={renewal ? 'New start date' : 'Completion date'}><input type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Odometer reading (km)" hint={Number(km) < truck.odometer ? 'Lower than the last reading. Check this is a back-dated entry.' : undefined}>
          <input type="number" min="0" step="1" required value={km} onChange={(e) => setKm(e.target.value)} />
        </Field>
        {item?.kind === 'insurance' && (
          <>
            <Field label="Insurer"><input name="insurer" required defaultValue={truck.insurance.insurer} /></Field>
            <Field label="New policy number"><input name="number" required /></Field>
            <Field label="New expiry date"><input name="newExpiry" type="date" required min={date} defaultValue={addMonths(today(), 12)} /></Field>
          </>
        )}
        {item?.kind === 'fitness' && (
          <>
            <Field label="New certificate number"><input name="number" required /></Field>
            <Field label="New expiry date"><input name="newExpiry" type="date" required min={date} defaultValue={addMonths(today(), 12)} /></Field>
            <Field label="Next check date"><input name="nextCheck" type="date" min={date} /></Field>
          </>
        )}
        {inspection && (
          <>
            <Field label="Result"><select name="result"><option>Passed</option><option>Failed</option><option>Pending</option></select></Field>
            <Field label="Next check date" hint="Blank stops this reminder"><input name="nextCheck" type="date" min={date} /></Field>
          </>
        )}
        <Field label="Work performed" wide><textarea name="work" required rows={2} /></Field>
        <Field label="Remarks" wide><textarea name="remarks" rows={2} /></Field>
        <Field label="Cost (₹, optional)"><input name="cost" type="number" min="0" step="0.01" /></Field>
        <Field label="Bill or photo (optional)"><input name="file" type="file" accept="image/*,.pdf" /></Field>
        {next && (
          <p className="next wide">
            Next due {[next.dueDate && `on ${fmtDate(next.dueDate)}`, next.dueKm !== undefined && `at ${fmtKm(next.dueKm)}`].filter(Boolean).join(' or ')}, whichever comes first.
          </p>
        )}
        {error && <p className="error wide">{error}</p>}
        <Actions label={renewal ? 'Save renewal' : 'Save to history'} onClose={onClose} busy={busy} />
      </form>
    </Modal>
  );
}
