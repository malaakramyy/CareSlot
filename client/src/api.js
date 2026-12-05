// All server requests go through here
import { useEffect, useState } from 'react';

export async function api(path, method = 'GET', body) {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Hook: load data with loading and error states
export function useData(path) {
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true; // Stops an old response from replacing a newer one
    api(path)
      .then((data) => active && setState({ data }))
      .catch((e) => active && setState({ error: e.message }));
    return () => { active = false; };
  }, [path, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}

export const formatDate = (value) =>
  new Date(value).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Payment choices: value saved in the database => text shown to the user
export const PAYMENT = { cash: 'Cash at the clinic', card: 'Credit/debit card online', wallet: 'E-wallets' };

// Text like "in 3 days" for an upcoming visit
export function countdown(value) {
  const minutes = Math.max(0, Math.round((new Date(value) - Date.now()) / 60000));
  if (minutes < 60) return `in ${minutes} min`;
  if (minutes < 1440) return `in ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / 1440);
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
}

// Turn form fields into an object
export const formValues = (event) => Object.fromEntries(new FormData(event.target));
