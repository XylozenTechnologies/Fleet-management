import { useState, type ChangeEvent } from 'react';
import { useStore } from '../store';
import { emptyData, sampleData } from '../seed';
import { clearFiles, download, loadFile, saveFile, toDataURL } from '../lib/files';
import { today } from '../lib/due';
import type { Data, Settings } from '../types';

type Backup = Data & { files?: Record<string, string> };

export default function SettingsPage() {
  const { data, update } = useStore();
  const [message, setMessage] = useState('');

  const set = (k: keyof Settings, v: string | number) => update((d) => ({ ...d, settings: { ...d.settings, [k]: v } }));
  const number = (k: keyof Settings, label: string) => (
    <label className="field"><span>{label}</span>
      <input type="number" min="0" value={data.settings[k]} onChange={(e) => set(k, Math.max(0, Number(e.target.value)))} />
    </label>
  );
  const text = (k: keyof Settings, label: string, type = 'text') => (
    <label className="field"><span>{label}</span>
      <input type={type} value={data.settings[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );

  const exportBackup = async () => {
    const files: Record<string, string> = {};
    for (const h of data.history) {
      const blob = h.attachment && (await loadFile(h.attachment.id));
      if (blob) files[h.attachment!.id] = await toDataURL(blob);
    }
    download(new Blob([JSON.stringify({ ...data, files })], { type: 'application/json' }), `fleet-backup-${today()}.json`);
  };

  const importBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { files = {}, ...next } = JSON.parse(await file.text()) as Backup;
      if (next.version !== 1 || ![next.trucks, next.rules, next.history, next.readings].every(Array.isArray) || !next.settings) throw new Error('shape');
      if (!confirm(`Replace everything on this device with ${next.trucks.length} trucks from this backup?`)) return;
      for (const [id, url] of Object.entries(files)) {
        if (url.startsWith('data:')) await saveFile(id, await (await fetch(url)).blob());
      }
      update(() => next);
      setMessage('Backup restored.');
    } catch {
      setMessage('That file is not a fleet backup. Choose a .json file exported from this page.');
    } finally {
      input.value = '';
    }
  };

  const replace = async (next: Data, question: string, done: string) => {
    if (!confirm(question)) return;
    await clearFiles();
    update(() => next);
    setMessage(done);
  };

  return (
    <>
      <header className="page"><h1>Settings</h1></header>
      {message && <p className="ok-note" role="status">{message}</p>}

      <section className="doc">
        <h2>Reminder timing</h2>
        <p className="muted">A rule can override the first two.</p>
        <div className="form">
          {number('leadDays', 'Show as upcoming (days before)')}
          {number('leadKm', 'Show as upcoming (km before)')}
          {number('dueDays', 'Show as due now (days before)')}
          {number('dueKm', 'Show as due now (km before)')}
          {number('staleDays', 'Flag odometer readings older than (days)')}
        </div>
      </section>

      <section className="doc">
        <h2>Who gets reminders</h2>
        <p className="muted">Reminders appear in the app. The WhatsApp and email buttons on the dashboard open a ready-written list for you to send. Nothing is sent automatically.</p>
        <div className="form">
          {text('userName', 'Your name (saved with odometer readings)')}
          {text('phone', 'WhatsApp number with country code', 'tel')}
          {text('email', 'Email address', 'email')}
        </div>
      </section>

      <section className="doc">
        <h2>Data</h2>
        <p className="muted">Everything is stored in this browser only. Export a backup regularly, and to move data to another device.</p>
        <div className="row">
          <button type="button" className="primary" onClick={exportBackup}>Export backup</button>
          <label className="button">Restore backup<input type="file" accept=".json,application/json" className="hidden" onChange={importBackup} /></label>
          <button type="button" onClick={() => replace({ ...emptyData(), settings: data.settings }, 'Remove all trucks, rules, history and files? This cannot be undone.', 'All fleet data removed. Add your trucks from the Trucks page.')}>Start with an empty fleet</button>
          <button type="button" onClick={() => replace(sampleData(), 'Replace all data with the 15 sample trucks? This cannot be undone.', 'Sample fleet loaded.')}>Load sample fleet</button>
        </div>
      </section>
    </>
  );
}
