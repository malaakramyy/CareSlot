// The booking form: the problem, how urgent, and how to pay
import { api, formValues, PAYMENT } from '../api.js';
import { Form, Field } from '../components.jsx';

export function BookingForm({ slot, fee, reloadDoctor }) {
  async function book(event) {
    const values = formValues(event);
    try {
      await api('/appointments', 'POST', {
        slotId: slot.id, reason: values.reason, urgency: values.urgency, payment: values.payment,
      });
    } catch (e) {
      reloadDoctor(); // The time may have just been booked by someone else
      throw e; // The Form component shows the error message
    }
    location.hash = '#/appointments'; // Success: go to the appointments page
  }

  return (
    <Form button="Confirm booking" onSubmit={book}>
      <Field label="What is the problem?" as="textarea" name="reason" required minLength="5" maxLength="500" rows="3" />
      <label>How urgent?
        <select name="urgency">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      {/* Payment is required: the booking cannot be sent without a choice */}
      <Field label="Payment method" as="select" name="payment" required>
        <option value="">Choose…</option>
        {Object.entries(PAYMENT).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Field>
      <p>Visit fee: <strong>{fee} EGP</strong></p>
      <p className="muted">In an emergency, call emergency services instead of booking online.</p>
    </Form>
  );
}
