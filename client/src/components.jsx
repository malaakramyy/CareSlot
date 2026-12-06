// Small parts used by more than one page
import { useId, useState } from 'react';
import { formatDate } from './api.js';

// Shows "Loading..." or the error text. Shows nothing when everything is fine
export function State({ loading, error }) {
  if (loading) return <p role="status">Loading…</p>;
  if (error) return <p className="error" role="alert">{error}</p>;
  return null;
}

// A small colored label. tone = status name, so the color can change (confirmed = green ...)
export function Badge({ children, tone = '' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

// Doctor card: show new doctor information here
export function DoctorCard({ doctor }) {
  return (
    <article className="card">
      {/* The circle with the first letter of the name */}
      <div className="avatar" aria-hidden="true">{doctor.name.replace('Dr. ', '')[0]}</div>
      <h3>{doctor.name}</h3>
      <p><Badge>{doctor.specialties}</Badge></p>
      <p className="muted">{doctor.experience} years of experience</p>
      <p className="muted">
        {doctor.city} · {doctor.fee} EGP · {doctor.rating ? `★ ${doctor.rating}` : 'No ratings yet'}
      </p>
      <p>{doctor.next_slot ? `Next: ${formatDate(doctor.next_slot)}` : 'No free times'}</p>
      <a className="button" href={`#/doctor/${doctor.id}`}>View & book</a>
    </article>
  );
}

// Previous / Next buttons. The page asks the server for the new page when onChange runs
export function Pager({ page, pages, onChange }) {
  return (
    <nav className="row" aria-label="Pages">
      <button className="ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}

// Generic form: prevents double submit and shows errors.
// The page gives onSubmit (what to do) and the fields (children)
export function Form({ onSubmit, button, children }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false); // true while we wait for the server
  async function submit(event) {
    event.preventDefault(); // Stop the browser from reloading the page
    setError('');
    setBusy(true);
    try { await onSubmit(event); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  return (
    <form className="card" onSubmit={submit}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : button}</button>
    </form>
  );
}

// Input with real-time validation: the message appears while the user types
export function Field({ label, as: Tag = 'input', ...props }) {
  const [error, setError] = useState('');
  const id = useId(); // A unique id that links the label to its input
  // The browser already knows the rules (required, minLength ...): we just show its message
  const check = (e) => setError(e.target.validationMessage);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} {...props} onInput={check} onBlur={check} onInvalid={check}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
      {error && <span id={`${id}-error`} className="error" role="alert">{error}</span>}
    </div>
  );
}
