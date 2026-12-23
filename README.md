# Fleet Maintenance

Tracks maintenance, inspections and document expiry for a truck fleet, by date and by kilometres. React, TypeScript, Vite.

    npm install
    npm run dev      # development server
    npm test         # due-date logic tests
    npm run build    # static site in dist/

## Where things are
- `src/lib/due.ts`: when something is upcoming, due or overdue
- `src/actions.ts`: completing work and rolling the next due point forward
- `src/seed.ts`: the 15 made-up sample trucks

## Limits of this version
- Data is stored in one browser (localStorage, attachments in IndexedDB). No sharing between devices; use Settings > Export backup.
- No login or user roles.
- No automatic email, SMS or WhatsApp. The dashboard buttons open a prepared message to send by hand.
- No GPS import; odometer readings are typed in.

## Open questions for the client
- Who enters odometer readings, and how often? Manual or from GPS?
- What reminder lead times? (Defaults: 30 days or 2,000 km for upcoming; 7 days or 500 km for due now.)
- Which rules apply to each truck? (Sample intervals are placeholders.)
- Track tyres individually, by axle, or per vehicle? (Rules are free-named, so any of these works.)
- Which reminder channels?
