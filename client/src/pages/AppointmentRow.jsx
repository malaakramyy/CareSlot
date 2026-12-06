// One appointment as a wide row, with its buttons and its receipt
import { useState } from 'react';
import { api, formatDate, countdown, PAYMENT } from '../api.js';
import { Badge } from '../components.jsx';
import { Files } from './Files.jsx';

// The five stars of the rating (only for a completed visit)
function Stars({ a, onRate }) {
  return (
    <div className="row" role="group" aria-label="Rate your visit">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} className="ghost" aria-label={`${n} stars`} onClick={() => onRate(n)}>
          {n <= (a.rating || 0) ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}

// Blue line = upcoming, grey = passed. role = 'patient' or 'doctor'
export function AppointmentRow({ a, role, reload }) {
  const [error, setError] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);

  // Send a change to the server, then reload the list. A problem is shown under the row
  const act = async (path, method, body) => {
    setError('');
    try { await api(path, method, body); reload(); } catch (e) { setError(e.message); }
  };
  const setStatus = (status) => act(`/appointments/${a.id}`, 'PATCH', { status });

  // The lines of the receipt: [label, value]
  const lines = [
    ['Patient', a.patient], ['Doctor', `${a.doctor} (${a.specialties})`], ['Visit time', formatDate(a.starts_at)],
    ['Payment', PAYMENT[a.payment_method]], ['Amount', `${a.fee} EGP`], ['Status', a.status],
    ['Urgency', a.urgency], ['Reason', a.reason],
  ];

  return (
    <article className={`card appt ${a.passed ? 'passed' : ''}`}>
      <div className="appt-row">
        <div className="who">
          {/* The doctor sees the patient name, the patient sees the doctor name */}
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
          {role === 'doctor' && a.status === 'confirmed' && (
            <button onClick={() => setStatus('completed')}>Mark completed</button>
          )}
          {!a.passed && role === 'patient' && (
            <button className="ghost" onClick={() => confirm('Cancel this appointment?') && setStatus('cancelled')}>
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* The receipt opens when the user clicks "View receipt" */}
      {showReceipt && (
        <div className="receipt">
          {/* The booking id gives every receipt a different number: CS-00012 */}
          <h3>Receipt CS-{String(a.id).padStart(5, '0')}</h3>
          {lines.map(([label, value]) => <p key={label}><strong>{label}:</strong> {value}</p>)}
          <Files appointment={a} canUpload={role === 'patient' && !a.passed} onDone={reload} />
          {role === 'patient' && a.status === 'completed' && (
            <Stars a={a} onRate={(n) => act(`/appointments/${a.id}/rating`, 'POST', { rating: n })} />
          )}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}
