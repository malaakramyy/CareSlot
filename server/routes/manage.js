// Admin dashboard + doctor times
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, transaction } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';

const router = Router();
const admin = requireRole('admin');
const id = z.coerce.number().int().positive();

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
// Visit date range; an empty value means "no limit"
const IN_RANGE = `($1::date IS NULL OR (sl.starts_at AT TIME ZONE 'Africa/Cairo')::date >= $1::date)
  AND ($2::date IS NULL OR (sl.starts_at AT TIME ZONE 'Africa/Cairo')::date <= $2::date)`;

// Dashboard numbers
router.get('/admin/stats', admin, async (req, res) => {
  const { from = null, to = null } = validate(z.object({ from: day, to: day }), req.query);
  const [totals] = await query(`SELECT
    (SELECT count(*)::int FROM doctors) AS doctors,
    (SELECT count(*)::int FROM users WHERE role = 'patient') AS patients,
    (SELECT count(*)::int FROM appointments a JOIN slots sl ON sl.id = a.slot_id WHERE ${IN_RANGE}) AS appointments`,
  [from, to]);
  const byStatus = await query(
    `SELECT a.status AS label, count(*)::int AS value FROM appointments a JOIN slots sl ON sl.id = a.slot_id
     WHERE ${IN_RANGE} GROUP BY a.status ORDER BY a.status`, [from, to]);
  const bySpecialty = await query(
    `SELECT s.name AS label, count(a.id)::int AS value FROM specialties s
     LEFT JOIN doctor_specialties ds ON ds.specialty_id = s.id
     LEFT JOIN slots sl ON sl.doctor_id = ds.doctor_id AND ${IN_RANGE}
     LEFT JOIN appointments a ON a.slot_id = sl.id
     GROUP BY s.id, s.name ORDER BY value DESC, s.name`, [from, to]);
  res.json({ totals, byStatus, bySpecialty });
});

// List behind a chart bar. No medical details: the admin does not need them
router.get('/admin/appointments', admin, async (req, res) => {
  const { status, page, from = null, to = null } = validate(z.object({
    status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']),
    page: id.default(1), from: day, to: day,
  }), req.query);
  const FROM = `FROM appointments a JOIN slots sl ON sl.id = a.slot_id JOIN doctors d ON d.id = sl.doctor_id
    JOIN users du ON du.id = d.user_id JOIN users p ON p.id = a.patient_id
    WHERE ${IN_RANGE} AND a.status = $3`;
  const [{ total }] = await query(`SELECT count(*)::int AS total ${FROM}`, [from, to, status]);
  const items = await query(
    `SELECT a.id, sl.starts_at, p.name AS patient, du.name AS doctor ${FROM}
     ORDER BY sl.starts_at, a.id LIMIT 5 OFFSET $4`, [from, to, status, (page - 1) * 5]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 5)) });
});

// ===== ADD A NEW DOCTOR HERE =====
router.post('/admin/doctors', admin, async (req, res) => {
  const body = validate(z.object({
    name: z.string().trim().min(3).max(60),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(72),
    city: z.string().trim().min(2).max(40),
    fee: z.number().int().min(0).max(100000),
    experience: z.number().int().min(0).max(60).default(1),
    bio: z.string().max(500).default(''),
    specialtyIds: z.array(id).min(1),
  }), req.body);
  const hash = await bcrypt.hash(body.password, 10);

  // 3 steps: user account, doctor data, then specialties
  const doctorId = await transaction(async (run) => {
    const [user] = await run(
      "INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'doctor') RETURNING id",
      [body.name, body.email, hash]);
    const [doctor] = await run('INSERT INTO doctors (user_id,city,fee,bio,experience) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [user.id, body.city, body.fee, body.bio, body.experience]);
    for (const specialtyId of new Set(body.specialtyIds)) {
      await run('INSERT INTO doctor_specialties VALUES ($1,$2)', [doctor.id, specialtyId]);
    }
    return doctor.id;
  });
  res.status(201).json({ id: doctorId });
});

// Delete a doctor (deleting the user removes all related data)
router.delete('/admin/doctors/:id', admin, async (req, res) => {
  const deleted = await query('DELETE FROM users WHERE id = (SELECT user_id FROM doctors WHERE id = $1) RETURNING id',
    [validate(id, req.params.id)]);
  if (!deleted.length) throw new HttpError(404, 'Doctor not found');
  res.json({ ok: true });
});

// ===== ADD A NEW SPECIALTY HERE =====
router.post('/admin/specialties', admin, async (req, res) => {
  const { name } = validate(z.object({ name: z.string().trim().min(3).max(40) }), req.body);
  const [specialty] = await query('INSERT INTO specialties (name) VALUES ($1) RETURNING *', [name]);
  res.status(201).json(specialty);
});

// ===== DOCTOR ADDS A NEW TIME HERE =====
router.post('/slots', requireRole('doctor'), async (req, res) => {
  const { startsAt } = validate(z.object({ startsAt: z.string().datetime() }), req.body);
  if (new Date(startsAt) <= new Date()) throw new HttpError(400, 'Time must be in the future');
  // Friday is the weekly day off (checked in Cairo time)
  if (new Date(startsAt).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Cairo' }) === 'Friday') {
    throw new HttpError(400, 'Friday is a day off');
  }
  const [slot] = await query(
    'INSERT INTO slots (doctor_id,starts_at) VALUES ((SELECT id FROM doctors WHERE user_id = $1), $2) RETURNING id, starts_at',
    [req.user.id, startsAt]);
  res.status(201).json(slot);
});

router.get('/slots', requireRole('doctor'), async (req, res) => {
  res.json(await query(
    `SELECT s.id, s.starts_at, s.is_booked FROM slots s JOIN doctors d ON d.id = s.doctor_id
     WHERE d.user_id = $1 AND s.starts_at > now() ORDER BY s.starts_at`, [req.user.id]));
});

// Delete a time only if it was never booked (keeps history)
router.delete('/slots/:id', requireRole('doctor'), async (req, res) => {
  const deleted = await query(
    `DELETE FROM slots s USING doctors d WHERE s.doctor_id = d.id AND d.user_id = $1 AND s.id = $2
     AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = s.id) RETURNING s.id`,
    [req.user.id, validate(id, req.params.id)]);
  if (!deleted.length) throw new HttpError(409, 'This time has booking history and cannot be deleted');
  res.json({ ok: true });
});

export default router;
