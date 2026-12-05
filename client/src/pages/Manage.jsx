// Doctor times page and admin dashboard
import { useState } from 'react';
import { api, useData, formValues, formatDate } from '../api.js';
import { State, Form, Pager, Field } from '../components.jsx';

export function Slots() {
  const slots = useData('/slots');
  const [error, setError] = useState('');
  return (
    <>
      <h1>My available times</h1>
      {/* THE DOCTOR ADDS A TIME HERE */}
      <Form button="Add time" onSubmit={async (e) => {
        await api('/slots', 'POST', { startsAt: new Date(formValues(e).startsAt).toISOString() });
        e.target.reset();
        slots.reload();
      }}>
        <Field label="Date and time" name="startsAt" type="datetime-local" required />
      </Form>
      <State {...slots} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid">
        {slots.data?.map((s) => (
          <div className="card row" key={s.id}>
            <span>{formatDate(s.starts_at)}</span>
            {s.is_booked ? <strong>Booked</strong> : (
              <button className="ghost" onClick={() => api(`/slots/${s.id}`, 'DELETE').then(() => { setError(''); slots.reload(); }, (e) => setError(e.message))}>Delete</button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

// Simple bar chart. If onSelect is given, each bar becomes a button
export function Chart({ title, rows, onSelect, selected }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card">
      <h2>{title}</h2>
      {!rows.length && <p>No data for these dates.</p>}
      {rows.map((r) => {
        const content = <>
          <span>{r.label}: <strong>{r.value}</strong></span>
          <span className="bar" style={{ display: 'block', width: `${(r.value / max) * 100}%` }} />
        </>;
        return onSelect
          ? <button key={r.label} type="button" className="bar-button" aria-pressed={selected === r.label}
              onClick={() => onSelect(r.label)}>{content}</button>
          : <div key={r.label}>{content}</div>;
      })}
    </section>
  );
}

// Appointments behind the selected bar (server-side pagination)
function StatusList({ status, range }) {
  const [page, setPage] = useState(1);
  const list = useData(`/admin/appointments?status=${status}&page=${page}${range}`);
  return (
    <section className="card">
      <h2>{status} appointments</h2>
      <State {...list} />
      {list.data && <>
        {list.data.items.map((a) => <p key={a.id}>{formatDate(a.starts_at)} · {a.patient} with {a.doctor}</p>)}
        <Pager {...list.data} onChange={setPage} />
      </>}
    </section>
  );
}

export function Admin() {
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  // Date filter and selected chart bar
  const [dates, setDates] = useState({ from: '', to: '' });
  const [status, setStatus] = useState('');
  const range = ['from', 'to'].map((k) => (dates[k] ? `&${k}=${dates[k]}` : '')).join('');
  const stats = useData(`/admin/stats?${range}`);
  const specialties = useData('/specialties');
  const doctors = useData(`/doctors?page=${page}`);
  const reload = () => { stats.reload(); specialties.reload(); doctors.reload(); };

  async function addDoctor(event) {
    const specialtyIds = new FormData(event.target).getAll('specialtyIds').map(Number);
    if (!specialtyIds.length) throw new Error('Choose at least one specialty');
    const values = formValues(event);
    await api('/admin/doctors', 'POST', { ...values, fee: Number(values.fee), experience: Number(values.experience), specialtyIds });
    event.target.reset();
    setMessage('Doctor added');
    reload();
  }

  return (
    <>
      <h1>Admin dashboard</h1>
      <div className="filters card">
        <label>Visits from<input type="date" value={dates.from} onChange={(e) => setDates({ ...dates, from: e.target.value })} /></label>
        <label>Visits to<input type="date" value={dates.to} onChange={(e) => setDates({ ...dates, to: e.target.value })} /></label>
      </div>
      <State {...stats} />
      {stats.data && <>
        <div className="grid">
          {Object.entries(stats.data.totals).map(([label, value]) => (
            <div className="card" key={label}><h2>{value}</h2><p className="muted">{label}</p></div>
          ))}
        </div>
        <div className="grid">
          <Chart title="Appointments by status (click a bar)" rows={stats.data.byStatus} selected={status}
            onSelect={(label) => setStatus(label === status ? '' : label)} />
          <Chart title="Appointments by specialty" rows={stats.data.bySpecialty} />
        </div>
        {status && <StatusList key={status + range} status={status} range={range} />}
      </>}
      <p role="status">{message}</p>

      <div className="grid">
        {/* ===== ADD DOCTOR FORM ===== */}
        <div>
          <h2>Add doctor</h2>
          <Form button="Add doctor" onSubmit={addDoctor}>
            <Field label="Name" name="name" required minLength="3" />
            <Field label="Email" name="email" type="email" required />
            <Field label="Password" name="password" type="password" required minLength="8" autoComplete="new-password" />
            <Field label="City" name="city" required minLength="2" />
            <Field label="Fee (EGP)" name="fee" type="number" min="0" required />
            <Field label="Experience (years)" name="experience" type="number" min="0" required />
            <fieldset><legend>Specialties</legend>
              {specialties.data?.map((s) => <label key={s.id}><input type="checkbox" name="specialtyIds" value={s.id} /> {s.name}</label>)}
            </fieldset>
          </Form>
        </div>

        {/* ===== ADD SPECIALTY FORM ===== */}
        <div>
          <h2>Add specialty</h2>
          <Form button="Add specialty" onSubmit={async (e) => {
            await api('/admin/specialties', 'POST', formValues(e));
            e.target.reset();
            setMessage('Specialty added');
            reload();
          }}>
            <Field label="Specialty name" name="name" required minLength="3" />
          </Form>
        </div>
      </div>

      <h2>Doctors</h2>
      {doctors.data && <>
        {doctors.data.items.map((d) => (
          <p className="card row" key={d.id}>
            <span>{d.name} — {d.specialties}</span>
            <button className="ghost" onClick={() => confirm(`Delete ${d.name} and all their bookings?`)
              && api(`/admin/doctors/${d.id}`, 'DELETE').then(reload, (e) => setMessage(e.message))}>Delete</button>
          </p>
        ))}
        <Pager {...doctors.data} onChange={setPage} />
      </>}
    </>
  );
}
