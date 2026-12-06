// The free times (slots) of a doctor. Only doctors can use these routes
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';

const router = Router();
const id = z.coerce.number().int().positive();

// ===== DOCTOR ADDS A NEW TIME HERE =====
router.post('/slots', requireRole('doctor'), async (req, res) => {
  // The time must be a date-time text like 2027-01-10T10:00:00.000Z
  const { startsAt } = validate(z.object({ startsAt: z.string().datetime() }), req.body);
  if (new Date(startsAt) <= new Date()) throw new HttpError(400, 'Time must be in the future');

  // Friday is the weekly day off (we check the day name in Cairo time)
  const dayName = new Date(startsAt).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Cairo' });
  if (dayName === 'Friday') throw new HttpError(400, 'Friday is a day off');

  // Find the doctor row of the logged-in user, then save the time for that doctor
  const [slot] = await query(
    'INSERT INTO slots (doctor_id,starts_at) VALUES ((SELECT id FROM doctors WHERE user_id = $1), $2) RETURNING id, starts_at',
    [req.user.id, startsAt]);
  res.status(201).json(slot);
});

// MY FUTURE TIMES (both free and booked)
router.get('/slots', requireRole('doctor'), async (req, res) => {
  res.json(await query(
    `SELECT s.id, s.starts_at, s.is_booked FROM slots s JOIN doctors d ON d.id = s.doctor_id
     WHERE d.user_id = $1 AND s.starts_at > now() ORDER BY s.starts_at`, [req.user.id]));
});

// Delete a time only if it was never booked (keeps the history)
router.delete('/slots/:id', requireRole('doctor'), async (req, res) => {
  const deleted = await query(
    `DELETE FROM slots s USING doctors d WHERE s.doctor_id = d.id AND d.user_id = $1 AND s.id = $2
     AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = s.id) RETURNING s.id`,
    [req.user.id, validate(id, req.params.id)]);
  if (!deleted.length) throw new HttpError(409, 'This time has booking history and cannot be deleted');
  res.json({ ok: true });
});

export default router;
