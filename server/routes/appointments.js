// Book an appointment, and list my appointments
import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';
import { notify } from '../realtime.js';
import { DETAILS } from '../appointmentData.js';

const router = Router();
const id = z.coerce.number().int().positive();

// BOOK AN APPOINTMENT (patients only)
router.post('/appointments', requireRole('patient'), async (req, res) => {
  // Step 1: check the data sent by the browser. A wrong value stops here with error 400
  const body = validate(z.object({
    slotId: id,
    reason: z.string().trim().min(5).max(500),
    urgency: z.enum(['low', 'medium', 'high']),
    payment: z.enum(['cash', 'card', 'wallet']), // Payment method is required
  }), req.body);

  // Step 2: do all database changes inside one transaction.
  // A transaction means "all steps succeed, or none of them is saved"
  const result = await transaction(async (run) => {
    // A patient cannot hold two visits within 30 minutes of each other (1800 seconds)
    const [clash] = await run(
      `SELECT 1 FROM appointments a JOIN slots s ON s.id = a.slot_id JOIN slots t ON t.id = $2
       WHERE a.patient_id = $1 AND a.status IN ('pending','confirmed')
         AND abs(extract(epoch FROM s.starts_at - t.starts_at)) < 1800`, [req.user.id, body.slotId]);
    if (clash) throw new HttpError(409, 'You already have a visit at this time');

    // Mark the time as booked. If two people book at once, only one UPDATE returns a row
    const [slot] = await run(
      'UPDATE slots SET is_booked = TRUE WHERE id = $1 AND is_booked = FALSE AND starts_at > now() RETURNING doctor_id',
      [body.slotId]);
    if (!slot) throw new HttpError(409, 'This time is no longer available');

    // Save the appointment itself
    const [appointment] = await run(
      'INSERT INTO appointments (slot_id,patient_id,reason,urgency,payment_method) VALUES ($1,$2,$3,$4,$5) RETURNING id, status',
      [body.slotId, req.user.id, body.reason, body.urgency, body.payment]);
    return { appointment, doctorId: slot.doctor_id };
  });

  // Step 3: tell the doctor (saved notification + live message if the doctor is online)
  const [doctor] = await query('SELECT user_id FROM doctors WHERE id = $1', [result.doctorId]);
  await notify(doctor.user_id, `New ${body.urgency}-urgency request from ${req.user.name}`);
  res.status(201).json(result.appointment);
});

// MY APPOINTMENTS: upcoming first (soonest), then passed (most recent)
router.get('/appointments', requireRole('patient', 'doctor'), async (req, res) => {
  // Optional filters and the page number come from the URL (?status=...&page=2)
  const { status, urgency, page } = validate(z.object({
    status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']).optional(),
    urgency: z.enum(['low', 'medium', 'high']).optional(),
    page: id.default(1),
  }), req.query);

  // Build the WHERE part. A patient sees own bookings, a doctor sees bookings made to them.
  // Values go into "params" and the SQL only has $1, $2 ... (this blocks SQL injection)
  const params = [req.user.id];
  let where = req.user.role === 'patient' ? 'a.patient_id = $1' : 'd.user_id = $1';
  if (status) { params.push(status); where += ` AND a.status = $${params.length}`; }
  if (urgency) { params.push(urgency); where += ` AND a.urgency = $${params.length}`; }

  // How many bookings match in total (needed to know the number of pages)
  const [{ total }] = await query(
    `SELECT count(*)::int AS total FROM appointments a JOIN slots s ON s.id = a.slot_id
     JOIN doctors d ON d.id = s.doctor_id WHERE ${where}`, params);

  // Only 8 bookings per page. OFFSET skips the bookings of the earlier pages
  const items = await query(
    `${DETAILS} WHERE ${where} ORDER BY passed, abs(extract(epoch FROM s.starts_at - now())), a.id
     LIMIT 8 OFFSET $${params.length + 1}`,
    [...params, (page - 1) * 8]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 8)) });
});

export default router;
