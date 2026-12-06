// The notifications page
import { useEffect, useState } from 'react';
import { api } from './api.js';

export function Notifications() {
  const [items, setItems] = useState(null); // null = still loading
  useEffect(() => {
    // Load the list, show it, then mark everything as read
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
