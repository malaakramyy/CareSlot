// The doctor's page "My available times": add a time, see the times, delete a free time
import { useState } from 'react';
import { api, useData, formValues, formatDate } from '../api.js';
import { State, Form, Field } from '../components.jsx';

export function Slots() {
  const slots = useData('/slots');
  const [error, setError] = useState('');

  // Delete one time. The server refuses if the time has a booking
  const remove = (slotId) => api(`/slots/${slotId}`, 'DELETE').then(
    () => { setError(''); slots.reload(); },
    (e) => setError(e.message));

  return (
    <>
      <h1>My available times</h1>
      {/* THE DOCTOR ADDS A TIME HERE */}
      <Form button="Add time" onSubmit={async (e) => {
        // The date box gives local time. toISOString() converts it to the format the server expects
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
            {/* A booked time cannot be deleted, so it shows "Booked" instead of a button */}
            {s.is_booked ? <strong>Booked</strong> : <button className="ghost" onClick={() => remove(s.id)}>Delete</button>}
          </div>
        ))}
      </div>
    </>
  );
}
