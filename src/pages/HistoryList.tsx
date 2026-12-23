import type { Entry, Truck } from '../types';
import { Plate, fmtDate, fmtKm, fmtMoney } from '../ui';
import { downloadAttachment } from '../lib/files';

export default function HistoryList({ entries, trucks, empty }: { entries: Entry[]; trucks?: Truck[]; empty: string }) {
  if (!entries.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="log">
      {entries.map((h) => {
        const truck = trucks?.find((t) => t.id === h.truckId);
        return (
          <li key={h.id}>
            <time dateTime={h.date}>{fmtDate(h.date)}</time>
            <div>
              {truck && <Plate reg={truck.reg} />}
              <strong>{h.title}</strong>
              <p>{h.work}</p>
              {h.remarks && <p className="muted">{h.remarks}</p>}
              {h.attachment && <button type="button" className="link" onClick={() => downloadAttachment(h.attachment!.id, h.attachment!.name)}>Download {h.attachment.name}</button>}
            </div>
            <span className="figures">{fmtKm(h.odometer)}{h.cost !== undefined && <span>{fmtMoney(h.cost)}</span>}</span>
          </li>
        );
      })}
    </ul>
  );
}
