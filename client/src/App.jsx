// The main component: page routing, login state, live notifications, and dark mode
import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Header } from './Header.jsx';
import { Notifications } from './Notifications.jsx';
import { Home, Login } from './pages/Public.jsx';
import { Doctors } from './pages/Doctors.jsx';
import { Doctor } from './pages/Booking.jsx';
import { Appointments } from './pages/Appointments.jsx';
import { Slots } from './pages/Slots.jsx';
import { Admin } from './pages/Admin.jsx';

// CHOOSE WHO CAN OPEN EACH PROTECTED PAGE HERE (a page that is not listed is public)
export const ACCESS = {
  appointments: ['patient', 'doctor'], slots: ['doctor'], admin: ['admin'], notifications: ['patient', 'doctor', 'admin'],
};
export const canOpen = (page, user) => !ACCESS[page] || ACCESS[page].includes(user?.role);

// Read the saved theme (light or dark). The try/catch is for browsers that block storage
const saved = () => { try { return localStorage.getItem('theme') || 'light'; } catch { return 'light'; } };

export function App() {
  const [hash, setHash] = useState(location.hash); // The part of the address after #, for example #/doctors
  const [user, setUser] = useState(undefined); // undefined = still checking, null = visitor
  const [toast, setToast] = useState(''); // The small message that appears for a live notification
  const [refresh, setRefresh] = useState(0); // Changes when a notification arrives, so pages reload
  const [theme, setTheme] = useState(saved);

  // When the app opens: follow address changes, and ask the server who is logged in
  useEffect(() => {
    const change = () => setHash(location.hash);
    addEventListener('hashchange', change);
    api('/auth/me').then(setUser, () => setUser(null));
    return () => removeEventListener('hashchange', change);
  }, []);

  // Apply the theme and remember it
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch { /* Not important */ }
  }, [theme]);

  // Live connection (WebSocket): opens after login, closes on logout
  useEffect(() => {
    if (!user) return;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    socket.onmessage = (event) => {
      setToast(JSON.parse(event.data).message); // Show the message for 6 seconds
      setRefresh((n) => n + 1);
      setTimeout(() => setToast(''), 6000);
    };
    return () => socket.close();
  }, [user]);

  // "#/doctor/7" becomes page = 'doctor' and id = '7'
  const [page = '', id] = hash.replace('#/', '').split('/');

  function onLogin(u) {
    setUser(u);
    // Return to the doctor page the user came from, or go to the right start page for the role
    const back = sessionStorage.getItem('back');
    sessionStorage.removeItem('back');
    location.hash = u.role === 'admin' ? '#/admin' : u.role === 'doctor' ? '#/appointments' : back || '#/doctors';
  }
  if (page === 'doctor') sessionStorage.setItem('back', hash); // Remember the doctor page

  async function logout() {
    await api('/auth/logout', 'POST');
    setUser(null);
    location.hash = '#/';
  }

  // Choose which page to show
  function content() {
    if (user === undefined) return <p role="status">Loading…</p>;
    // Not allowed to open this page: show the login form instead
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
      <Header user={user} theme={theme} setTheme={setTheme} onLogout={logout} />
      <main tabIndex="-1">{content()}</main>
      <footer>CareSlot Clinic. Open Saturday to Thursday, 09:00 to 17:00. Closed on Fridays.</footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
