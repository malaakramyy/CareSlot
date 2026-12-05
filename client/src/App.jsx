// Page routing and role-protected pages
import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Home, Doctors, Login } from './pages/Public.jsx';
import { Doctor } from './pages/Booking.jsx';
import { Appointments } from './pages/Appointments.jsx';
import { Slots, Admin } from './pages/Manage.jsx';

// CHOOSE WHO CAN OPEN EACH PROTECTED PAGE HERE
export const ACCESS = { appointments: ['patient', 'doctor'], slots: ['doctor'], admin: ['admin'], notifications: ['patient', 'doctor', 'admin'] };
export const canOpen = (page, user) => !ACCESS[page] || ACCESS[page].includes(user?.role);

// Read local storage safely
const saved = () => { try { return localStorage.getItem('theme') || 'light'; } catch { return 'light'; } };

function Notifications() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api('/notifications').then(setItems).then(() => api('/notifications/read', 'POST')).catch(() => setItems([]));
  }, []);
  if (!items) return <p role="status">Loading…</p>;
  return (
    <>
      <h1>Notifications</h1>
      {!items.length && <p className="card">No notifications.</p>}
      {items.map((n) => <p className="card" key={n.id}>{!n.is_read && <strong>New · </strong>}{n.message}</p>)}
    </>
  );
}

export function App() {
  const [hash, setHash] = useState(location.hash);
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [toast, setToast] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [theme, setTheme] = useState(saved);

  useEffect(() => {
    const change = () => setHash(location.hash);
    addEventListener('hashchange', change);
    api('/auth/me').then(setUser, () => setUser(null));
    return () => removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch { /* Not important */ }
  }, [theme]);

  // Live connection: opens after login
  useEffect(() => {
    if (!user) return;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    socket.onmessage = (event) => {
      setToast(JSON.parse(event.data).message);
      setRefresh((n) => n + 1);
      setTimeout(() => setToast(''), 6000);
    };
    return () => socket.close();
  }, [user]);

  const [page = '', id] = hash.replace('#/', '').split('/');

  function onLogin(u) {
    setUser(u);
    // Return to the doctor page the user came from
    const back = sessionStorage.getItem('back');
    sessionStorage.removeItem('back');
    location.hash = u.role === 'admin' ? '#/admin' : u.role === 'doctor' ? '#/appointments' : back || '#/doctors';
  }
  if (page === 'doctor') sessionStorage.setItem('back', hash);

  async function logout() {
    await api('/auth/logout', 'POST');
    setUser(null);
    location.hash = '#/';
  }

  function content() {
    if (user === undefined) return <p role="status">Loading…</p>;
    if (!canOpen(page, user)) return <Login onLogin={onLogin} />;
    // ADD A NEW PAGE HERE
    switch (page) {
      case 'doctors': return <Doctors key={id} specialty={id} />;
      case 'doctor': return <Doctor key={id} id={id} user={user} />;
      case 'login': return <Login onLogin={onLogin} />;
      case 'appointments': return <Appointments user={user} refresh={refresh} />;
      case 'slots': return <Slots />;
      case 'admin': return <Admin />;
      case 'notifications': return <Notifications key={refresh} />;
      default: return <Home user={user} />;
    }
  }

  return (
    <>
      <button className="skip" onClick={() => document.querySelector('main').focus()}>Skip to content</button>
      <header>
        <a className="logo" href="#/"><span className="logo-mark">+</span> CareSlot</a>
        <a href="#/">Home</a>
        <a href="#/doctors">Our doctors</a>
        {user && user.role !== 'admin' && <a href="#/appointments">Appointments</a>}
        {user?.role === 'doctor' && <a href="#/slots">My times</a>}
        {user?.role === 'admin' && <a href="#/admin">Dashboard</a>}
        {user && <a href="#/notifications">Notifications</a>}
        <button className="ghost" aria-label="Toggle dark mode" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>◐</button>
        {user ? <button className="ghost" onClick={logout}>Log out</button> : <a href="#/login">Log in</a>}
      </header>
      <main tabIndex="-1">{content()}</main>
      <footer>CareSlot Clinic. Open Saturday to Thursday, 09:00 to 17:00. Closed on Fridays.</footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
