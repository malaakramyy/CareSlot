// Doctor page and booking
import { useState } from 'react';
import { api, useData, formValues, formatDate, PAYMENT } from '../api.js';
import { State, Form, Badge, Field } from '../components.jsx';

const BOOKED = 'Booked';
const CLASH = 'You already have a visit at this time';
// Date as YYYY-MM-DD in the user's time zone (the value of a date box)
const dayKey = (value) => new Date(value).toLocaleDateString('en-CA');
const timeText = (value) => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export function Doctor({ id, user }) {
  const doctor = useData(`/doctors/${id}`);
  const [slot, setSlot] = useState(null);
  const [day, setDay] = useState('');
  if (!doctor.data) return <State {...doctor} />;
  const d = doctor.data;

  // Until the patient picks a day, show the first day that has a free time
  const firstFree = d.slots.find((s) => !s.is_booked);
  const selected = day || dayKey(firstFree ? firstFree.starts_at : Date.now());
  const isFriday = new Date(`${selected}T12:00`).getDay() === 5; // Friday is a day off
  const times = d.slots.filter((s) => dayKey(s.starts_at) === selected);

  // Why a time cannot be chosen (null = free). d.mine = times this patient already booked
  const blocked = (s) => {
    if (d.mine.some((t) => Math.abs(new Date(t) - new Date(s.starts_at)) < 30 * 60000)) return CLASH;
    return s.is_booked ? BOOKED : null;
  };

  async function book(event) {
    const values = formValues(event);
    try {
      await api('/appointments', 'POST', { slotId: slot.id, reason: values.reason, urgency: values.urgency, payment: values.payment });
    } catch (e) {
      doctor.reload(); // The time may have just been booked
      throw e;
    }
    location.hash = '#/appointments';
  }

  return (
    <>
      <div className="card">
        <h1>{d.name}</h1>
        <p><Badge>{d.specialties}</Badge></p>
        <p>{d.bio}</p>
        <p className="muted">{d.experience} years of experience</p>
        <p className="muted">{d.city} · {d.fee} EGP {d.rating && `· ★ ${d.rating}`}</p>
      </div>

      <h2>1. Choose a day</h2>
      <label className="day-box">Month and day
        <input type="date" value={selected} min={dayKey(Date.now())}
          onChange={(e) => { setDay(e.target.value); setSlot(null); }} />
      </label>
      {isFriday && <p className="error" role="alert">Friday is a day off. Please choose another day.</p>}

      <h2>2. Choose a time</h2>
      {!isFriday && !times.length && <p className="card">No times on this day.</p>}
      <div className="row times">
        {!isFriday && times.map((s) => {
          const reason = blocked(s);
          const picked = slot?.id === s.id;
          return (
            <div className="time" key={s.id}>
              {/* Booked = crossed out, clash = dashed orange. Both cannot be chosen */}
              <button className={reason ? `ghost ${reason === BOOKED ? 'taken' : 'clash'}` : picked ? '' : 'ghost'}
                disabled={!!reason} aria-pressed={picked} onClick={() => setSlot(s)}>{timeText(s.starts_at)}</button>
              {reason && <small className={reason === BOOKED ? 'muted' : 'warn'}>{reason}</small>}
            </div>
          );
        })}
      </div>

      {slot && !blocked(slot) && !isFriday && (
        <>
          <h2>3. Confirm {formatDate(slot.starts_at)}</h2>
          {user?.role === 'patient' ? (
            <Form button="Confirm booking" onSubmit={book}>
              <Field label="What is the problem?" as="textarea" name="reason" required minLength="5" maxLength="500" rows="3" />
              <label>How urgent?
                <select name="urgency"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
              </label>
              {/* Payment is required: the booking cannot be sent without a choice */}
              <Field label="Payment method" as="select" name="payment" required>
                <option value="">Choose…</option>
                {Object.entries(PAYMENT).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Field>
              <p>Visit fee: <strong>{d.fee} EGP</strong></p>
              <p className="muted">In an emergency, call emergency services instead of booking online.</p>
            </Form>
          ) : <p className="card"><a href="#/login">Log in as a patient</a> to book this time.</p>}
        </>
      )}
    </>
  );
}
