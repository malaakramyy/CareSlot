// Shared helpers for appointments. Several route files use them.
import { z } from 'zod';
import { query } from './db/pool.js';
import { HttpError, validate } from './errors.js';

// An id from the URL must be a positive whole number (1, 2, 3 ...)
const id = z.coerce.number().int().positive();

// One SELECT that collects everything we show about an appointment.
// Other files add a WHERE ... at the end to choose which appointments they want.
// "a", "s", "d", "du" and "p" are short names (aliases) for the tables we join:
//   a = appointments, s = slots (the time), d = doctors,
//   du = the doctor's user row (has the name), p = the patient's user row
export const DETAILS = `
  SELECT a.id, a.status, a.urgency, a.reason, a.rating, a.payment_method, s.starts_at, d.fee,
    -- Passed = finished, cancelled, rejected, or the visit time is over
    (a.status NOT IN ('pending','confirmed') OR s.starts_at < now()) AS passed,
    (SELECT string_agg(sp.name, ', ' ORDER BY sp.name) FROM doctor_specialties ds
       JOIN specialties sp ON sp.id = ds.specialty_id WHERE ds.doctor_id = d.id) AS specialties,
    p.name AS patient, du.name AS doctor, a.patient_id, d.user_id AS doctor_user_id,
    (SELECT count(*)::int FROM medical_files f WHERE f.appointment_id = a.id) AS files
  FROM appointments a
  JOIN slots s ON s.id = a.slot_id
  JOIN doctors d ON d.id = s.doctor_id
  JOIN users du ON du.id = d.user_id
  JOIN users p ON p.id = a.patient_id`;

// Load one appointment and check that this user is part of it
// (only the patient or the doctor of the appointment may see it)
export async function ownAppointment(appointmentId, user) {
  const [a] = await query(`${DETAILS} WHERE a.id = $1`, [validate(id, appointmentId)]);
  if (!a || (a.patient_id !== user.id && a.doctor_user_id !== user.id)) {
    throw new HttpError(404, 'Appointment not found');
  }
  return a;
}
