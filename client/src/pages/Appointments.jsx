// Patient appointments / doctor requests
import { useState } from 'react';
import { api, useData, formatDate, countdown, PAYMENT } from '../api.js';
import { State, Badge, Pager } from '../components.jsx';

const MIMES = ['application/pdf', 'image/png', 'image/jpeg'];

// Read a file and convert it to base64
const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

function Files({ appointment, canUpload, onDone }) {
  const files = useData(`/appointments/${appointment.id}/files`);
  const [message, setMessage] = useState('');
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!MIMES.includes(file.type) || file.size > 2_000_000) return setMessage('Only PDF, PNG or JPG up to 2 MB');
    try {
      setMessage('Uploading…');
      await api(`/appointments/${appointment.id}/files`, 'POST', { name: file.name, mime: file.type, data: await readFile(file) });
      setMessage('Uploaded');
      files.reload();
      onDone();
    } catch (err) { setMessage(err.message); }
  }
  return (
    <div>
      {files.data?.map((f) => <p key={f.id}><a href={`/api/v1/files/${f.id}`}>📎 {f.name}</a></p>)}
      {canUpload && <label>Add report (PDF/image)<input type="file" accept={MIMES.join(',')} onChange={upload} /></label>}
      <p role="status">{message}</p>
    </div>
  );
}

// One booking as a wide row: blue line = upcoming, grey = passed
export function AppointmentRow({ a, role, reload }) {
  const [error, setError] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);
  const act = async (path, method, body) => {
    setError('');
    try { await api(path, method, body); reload(); } catch (e) { setError(e.message); }
  };
  const setStatus = (status) => act(`/appointments/${a.id}`, 'PATCH', { status });
  // Receipt lines. The booking id makes every receipt number different
  const lines = [
    ['Patient', a.patient], ['Doctor', `${a.doctor} (${a.specialties})`], ['Visit time', formatDate(a.starts_at)],
    ['Payment', PAYMENT[a.payment_method]], ['Amount', `${a.fee} EGP`], ['Status', a.status],
    ['Urgency', a.urgency], ['Reason', a.reason],
  ];
  return (
    <article className={`card appt ${a.passed ? 'passed' : ''}`}>
      <div className="appt-row">
        <div className="who">
          <strong>{role === 'doctor' ? a.patient : a.doctor}</strong>
          <div className="muted">{a.specialties} · {formatDate(a.starts_at)}</div>
        </div>
        <span>Paid: <strong>{a.fee} EGP</strong></span>
        <span>{a.passed ? 'Passed' : `Upcoming · ${countdown(a.starts_at)}`}</span>
        <Badge tone={a.status}>{a.status}</Badge>
        <div className="row">
          <button className="ghost" onClick={() => setShowReceipt(!showReceipt)}>View receipt</button>
          {/* Passed bookings have no buttons, except the doctor closing a confirmed visit */}
          {!a.passed && role === 'doctor' && a.status === 'pending' && <>
            <button onClick={() => setStatus('confirmed')}>Accept</button>
            <button className="ghost" onClick={() => setStatus('rejected')}>Reject</button>
          </>}
          {role === 'doctor' && a.status === 'confirmed' && <button onClick={() => setStatus('completed')}>Mark completed</button>}
          {!a.passed && role === 'patient' && <button className="ghost" onClick={() => confirm('Cancel this appointment?') && setStatus('cancelled')}>Cancel</button>}
        </div>
      </div>
      {showReceipt && (
        <div className="receipt">
          <h3>Receipt CS-{String(a.id).padStart(5, '0')}</h3>
          {lines.map(([label, value]) => <p key={label}><strong>{label}:</strong> {value}</p>)}
          <Files appointment={a} canUpload={role === 'patient' && !a.passed} onDone={reload} />
          {role === 'patient' && a.status === 'completed' && (
            <div className="row" role="group" aria-label="Rate your visit">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} className="ghost" aria-label={`${n} stars`}
                  onClick={() => act(`/appointments/${a.id}/rating`, 'POST', { rating: n })}>{n <= (a.rating || 0) ? '★' : '☆'}</button>
              ))}
            </div>
          )}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}

export function Appointments({ user, refresh }) {
  const [status, setStatus] = useState('');
  const [urgency, setUrgency] = useState('');
  const [page, setPage] = useState(1);
  // refresh changes when a notification arrives, so data reloads
  const list = useData(`/appointments?page=${page}${status && `&status=${status}`}${urgency && `&urgency=${urgency}`}&r=${refresh}`);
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
