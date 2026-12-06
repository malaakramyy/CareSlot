// Change the status of an appointment, and rate a finished visit
import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';
import { notify } from '../realtime.js';
import { ownAppointment } from '../appointmentData.js';

const router = Router();

// The rules: who can change the status, and from which old status
// Example: only a doctor can confirm, and only a "pending" appointment can be confirmed
// ADD A NEW APPOINTMENT STATUS HERE
const RULES = {
  confirmed: { role: 'doctor', from: ['pending'] },
  rejected: { role: 'doctor', from: ['pending'] },
  completed: { role: 'doctor', from: ['confirmed'] },
  cancelled: { role: 'patient', from: ['pending', 'confirmed'] },
};

router.patch('/appointments/:id', requireRole('patient', 'doctor'), async (req, res) => {
  // The new status must be one of the names in RULES
  const { status } = validate(z.object({ status: z.enum(Object.keys(RULES)) }), req.body);
  // Load the appointment (this also checks that the user is part of it)
  const a = await ownAppointment(req.params.id, req.user);
  // Check that this role is allowed to make this change
  const rule = RULES[status];
  if (req.user.role !== rule.role) throw new HttpError(403, 'Not allowed');

  await transaction(async (run) => {
    // The UPDATE works only if the old status is allowed. If not, no row is returned
    const [updated] = await run(
      'UPDATE appointments SET status = $1 WHERE id = $2 AND status = ANY($3::text[]) RETURNING slot_id',
      [status, a.id, `{${rule.from.join(',')}}`]);
    if (!updated) throw new HttpError(409, `Cannot change ${a.status} to ${status}`);
    // Rejected or cancelled: the time becomes free again for other patients
    if (status === 'rejected' || status === 'cancelled') {
      await run('UPDATE slots SET is_booked = FALSE WHERE id = $1', [updated.slot_id]);
    }
  });

  // Tell the other side of the appointment (the doctor tells the patient and the opposite)
  const otherUser = req.user.role === 'doctor' ? a.patient_id : a.doctor_user_id;
  await notify(otherUser, `Appointment with ${req.user.name} is now ${status}`);
  res.json({ id: a.id, status });
});

// Rate the doctor after the visit (extra feature)
router.post('/appointments/:id/rating', requireRole('patient'), async (req, res) => {
  // The rating is a whole number from 1 to 5
  const { rating } = validate(z.object({ rating: z.number().int().min(1).max(5) }), req.body);
  const a = await ownAppointment(req.params.id, req.user);
  if (a.status !== 'completed') throw new HttpError(409, 'You can rate only after the visit');
  await query('UPDATE appointments SET rating = $1 WHERE id = $2', [rating, a.id]);
  res.json({ ok: true });
});

export default router;
