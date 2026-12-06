// Public pages: the home page and the login / register page
import { useState } from 'react';
import { api, formValues } from '../api.js';
import { Form, Field } from '../components.jsx';

// Texts of the "How it works" cards: [title, description]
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
        {/* One card for each item of STEPS */}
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

// One page for both login and register. isNew = true shows the register form
export function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  return (
    <div className="narrow">
      <h1>{isNew ? 'Create account' : 'Log in'}</h1>
      {/* Send the fields to /auth/register or /auth/login, then tell the app who logged in */}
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
