// The admin dashboard: date filter, totals, charts, the list behind a bar, and management forms
import { useState } from 'react';
import { api, useData, formValues, formatDate } from '../api.js';
import { State, Form, Pager, Field } from '../components.jsx';
import { Chart } from '../Chart.jsx';
import { AddDoctorForm } from './AddDoctorForm.jsx';

// The appointments behind the selected bar (server-side pagination: 5 per page)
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
  const [page, setPage] = useState(1); // The page of the doctors list
  const [message, setMessage] = useState(''); // "Doctor added" or an error text
  const [dates, setDates] = useState({ from: '', to: '' }); // The date filter
  const [status, setStatus] = useState(''); // The chart bar that was clicked
  // Turn the dates into text for the address: &from=2027-01-01&to=2027-01-31
  const range = ['from', 'to'].map((k) => (dates[k] ? `&${k}=${dates[k]}` : '')).join('');

  const stats = useData(`/admin/stats?${range}`);
  const specialties = useData('/specialties');
  const doctors = useData(`/doctors?page=${page}`);
  // Load everything again after the admin adds or deletes something
  const reload = () => { stats.reload(); specialties.reload(); doctors.reload(); };

  return (
    <>
      <h1>Admin dashboard</h1>

      {/* Date filter: it changes the totals, the charts and the list */}
      <div className="filters card">
        <label>Visits from
          <input type="date" value={dates.from} onChange={(e) => setDates({ ...dates, from: e.target.value })} />
        </label>
        <label>Visits to
          <input type="date" value={dates.to} onChange={(e) => setDates({ ...dates, to: e.target.value })} />
        </label>
      </div>

      <State {...stats} />
      {stats.data && <>
        {/* Three number cards: doctors, patients, appointments */}
        <div className="grid">
          {Object.entries(stats.data.totals).map(([label, value]) => (
            <div className="card" key={label}><h2>{value}</h2><p className="muted">{label}</p></div>
          ))}
        </div>
        {/* Two charts. Clicking a bar of the first chart opens the list below it */}
        <div className="grid">
          <Chart title="Appointments by status (click a bar)" rows={stats.data.byStatus} selected={status}
            onSelect={(label) => setStatus(label === status ? '' : label)} />
          <Chart title="Appointments by specialty" rows={stats.data.bySpecialty} />
        </div>
        {status && <StatusList key={status + range} status={status} range={range} />}
      </>}
      <p role="status">{message}</p>

      <div className="grid">
        <div>
          <h2>Add doctor</h2>
          <AddDoctorForm specialties={specialties.data} onAdded={() => { setMessage('Doctor added'); reload(); }} />
        </div>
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
            {/* Ask first, because deleting a doctor also deletes all their bookings */}
            <button className="ghost" onClick={() => confirm(`Delete ${d.name} and all their bookings?`)
              && api(`/admin/doctors/${d.id}`, 'DELETE').then(reload, (e) => setMessage(e.message))}>Delete</button>
          </p>
        ))}
        <Pager {...doctors.data} onChange={setPage} />
      </>}
    </>
  );
}
