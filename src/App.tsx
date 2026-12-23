import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from './store';
import { fleetItems } from './lib/due';
import Dashboard from './pages/Dashboard';
import Trucks from './pages/Trucks';
import TruckDetail from './pages/TruckDetail';
import OdometerPage from './pages/Odometer';
import History from './pages/History';
import SettingsPage from './pages/Settings';

const NAV = [['/', 'Dashboard'], ['/trucks', 'Trucks'], ['/odometer', 'Odometer'], ['/history', 'History'], ['/settings', 'Settings']];

export default function App() {
  const { data, saveError } = useStore();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const urgent = fleetItems(data).filter((i) => i.status === 'overdue' || i.status === 'due').length;

  return (
    <div className="shell">
      <nav aria-label="Main">
        <span className="brand">Fleet Maintenance</span>
        {NAV.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            {label}
            {to === '/' && urgent > 0 && <b aria-label={`${urgent} tasks due or overdue`}>{urgent}</b>}
          </NavLink>
        ))}
      </nav>
      <main>
        {saveError && <p className="warn" role="alert">Changes could not be saved: browser storage is full or blocked. <Link to="/settings">Export a backup</Link> before closing.</p>}
        {data.sample && <p className="sample">You are looking at made-up sample data. <Link to="/settings">Start with your own trucks</Link></p>}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/trucks" element={<Trucks />} />
          <Route path="/trucks/:id" element={<TruckDetail />} />
          <Route path="/odometer" element={<OdometerPage />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<p className="empty">Page not found. <Link to="/">Go to the dashboard</Link></p>} />
        </Routes>
      </main>
    </div>
  );
}
