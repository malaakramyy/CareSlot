// Public pages: home, search, and login
import { useState } from 'react';
import { api, useData, formValues } from '../api.js';
import { State, DoctorCard, Pager, Form, Field } from '../components.jsx';

// Texts of the "How it works" cards
const STEPS = [
  ['Choose a doctor', 'Search by name or filter by specialty. Each card shows experience and the visit fee.'],
  ['Pick a day and time', 'Choose a day on the calendar, then a free time. Fridays are days off.'],
  ['Pay and confirm', 'Choose how you will pay, confirm, then find the visit in Appointments with a reminder.'],
];

export function Home({ user }) {
  return (
    <>
      <section className="hero">
        <h1>Book your doctor in three clicks</h1>
        <p className="muted">Choose a doctor, pick a free time and confirm. No phone calls and no waiting on hold.</p>
        <div className="row">
          {/* Booking needs an account, so visitors go to the login page first */}
          <a className="button" href={user ? '#/doctors' : '#/login'}>Book a visit</a>
          <a className="button ghost" href="#/doctors">Browse doctors</a>
        </div>
        <p className="muted small">You can browse the doctors without an account. You log in only when you book.</p>
      </section>
      <h2>How it works</h2>
      <div className="grid">
        {STEPS.map(([title, text], i) => (
          <article className="card" key={title}>
            <span className="step">{i + 1}</span>
            <h3>{title}</h3>
            <p className="muted">{text}</p>
          </article>
        ))}
      </div>
    </>
  );
}

export function Doctors({ specialty }) {
  const [filters, setFilters] = useState({ specialty: specialty || '', page: 1 });
  // Remove empty filters and build the query string
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ''));
  const doctors = useData(`/doctors?${params}`);
  const specialties = useData('/specialties');
  // Any filter change goes back to page 1
  const set = (name) => (e) => setFilters({ ...filters, [name]: e.target.value, page: 1 });

  return (
    <>
      <h1>Find a doctor</h1>
      <div className="filters card">
        <label>Name<input value={filters.search || ''} maxLength="60" onChange={set('search')} /></label>
        <label>Specialty
          <select value={filters.specialty} onChange={set('specialty')}>
            <option value="">All</option>
            {specialties.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>City
          <select value={filters.city || ''} onChange={set('city')}>
            <option value="">All</option>
            {['Cairo', 'Giza', 'Alexandria', 'Mansoura'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Max fee<input type="number" min="0" step="50" value={filters.maxFee || ''} onChange={set('maxFee')} /></label>
        <label>Date<input type="date" value={filters.date || ''} onChange={set('date')} /></label>
      </div>
      <State {...doctors} />
      {doctors.data && (
        <>
          <p role="status">{doctors.data.total} doctors found</p>
          {doctors.data.total === 0 && <p className="card">No doctors match. Try removing a filter.</p>}
          <div className="doctors">{doctors.data.items.map((d) => <DoctorCard key={d.id} doctor={d} />)}</div>
          <Pager {...doctors.data} onChange={(page) => setFilters({ ...filters, page })} />
        </>
      )}
    </>
  );
}

export function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  return (
    <div className="narrow">
      <h1>{isNew ? 'Create account' : 'Log in'}</h1>
      <Form button={isNew ? 'Register' : 'Log in'}
        onSubmit={async (e) => onLogin(await api(`/auth/${isNew ? 'register' : 'login'}`, 'POST', formValues(e)))}>
        {isNew && <Field label="Full name" name="name" required minLength="3" autoComplete="name" />}
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Password" name="password" type="password" required minLength="8" />
      </Form>
      <p><button className="ghost" onClick={() => setIsNew(!isNew)}>
        {isNew ? 'I already have an account' : 'Create a patient account'}
      </button></p>
    </div>
  );
}
