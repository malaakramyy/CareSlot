// The appointments page: "My appointments" for a patient, "Booking requests" for a doctor
import { useState } from 'react';
import { useData } from '../api.js';
import { State, Pager } from '../components.jsx';
import { AppointmentRow } from './AppointmentRow.jsx';

export function Appointments({ user, refresh }) {
  const [status, setStatus] = useState('');
  const [urgency, setUrgency] = useState('');
  const [page, setPage] = useState(1);
  // refresh changes when a notification arrives, so the data loads again.
  // An empty filter adds nothing to the address
  const list = useData(
    `/appointments?page=${page}${status && `&status=${status}`}${urgency && `&urgency=${urgency}`}&r=${refresh}`);

  // Builds one filter drop-down. Changing a filter goes back to page 1
  const select = (label, value, setter, options) => (
    <label>{label}
      <select value={value} onChange={(e) => { setter(e.target.value); setPage(1); }}>
        <option value="">All</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <h1>{user.role === 'doctor' ? 'Booking requests' : 'My appointments'}</h1>
      <div className="filters">
        {select('Status', status, setStatus, ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'])}
        {select('Urgency', urgency, setUrgency, ['high', 'medium', 'low'])}
      </div>
      <State {...list} />
      {list.data && <>
        {list.data.total === 0 && <p className="card">Nothing here yet.</p>}
        <div className="list">
          {list.data.items.map((a) => <AppointmentRow key={a.id} a={a} role={user.role} reload={list.reload} />)}
        </div>
        <Pager {...list.data} onChange={setPage} />
      </>}
    </>
  );
}
