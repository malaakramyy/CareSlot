// Admin dashboard: totals, chart numbers, and the list behind a chart bar
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { validate } from '../errors.js';

const router = Router();
const admin = requireRole('admin'); // Only admins may open these routes
const id = z.coerce.number().int().positive();

// A date written like 2027-03-25 (optional)
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

// SQL condition: the visit date is between $1 (from) and $2 (to), in Cairo time.
// If $1 or $2 is empty (NULL) that side has no limit
const IN_RANGE = `($1::date IS NULL OR (sl.starts_at AT TIME ZONE 'Africa/Cairo')::date >= $1::date)
  AND ($2::date IS NULL OR (sl.starts_at AT TIME ZONE 'Africa/Cairo')::date <= $2::date)`;

// THE NUMBERS OF THE DASHBOARD: three totals + the data of two charts
router.get('/admin/stats', admin, async (req, res) => {
  const { from = null, to = null } = validate(z.object({ from: day, to: day }), req.query);

  // Totals: number of doctors, patients, and appointments in the date range
  const [totals] = await query(`SELECT
    (SELECT count(*)::int FROM doctors) AS doctors,
    (SELECT count(*)::int FROM users WHERE role = 'patient') AS patients,
    (SELECT count(*)::int FROM appointments a JOIN slots sl ON sl.id = a.slot_id WHERE ${IN_RANGE}) AS appointments`,
  [from, to]);

  // Chart 1: how many appointments have each status
  const byStatus = await query(
    `SELECT a.status AS label, count(*)::int AS value FROM appointments a JOIN slots sl ON sl.id = a.slot_id
     WHERE ${IN_RANGE} GROUP BY a.status ORDER BY a.status`, [from, to]);

  // Chart 2: how many appointments each specialty has (a specialty with none shows 0)
  const bySpecialty = await query(
    `SELECT s.name AS label, count(a.id)::int AS value FROM specialties s
     LEFT JOIN doctor_specialties ds ON ds.specialty_id = s.id
     LEFT JOIN slots sl ON sl.doctor_id = ds.doctor_id AND ${IN_RANGE}
     LEFT JOIN appointments a ON a.slot_id = sl.id
     GROUP BY s.id, s.name ORDER BY value DESC, s.name`, [from, to]);
  res.json({ totals, byStatus, bySpecialty });
});

// THE LIST BEHIND A CHART BAR (5 per page). No medical details: the admin does not need them
router.get('/admin/appointments', admin, async (req, res) => {
  const { status, page, from = null, to = null } = validate(z.object({
    status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']),
    page: id.default(1), from: day, to: day,
  }), req.query);

  // The shared part of the two queries below (the table joins and the filters)
  const FROM = `FROM appointments a JOIN slots sl ON sl.id = a.slot_id JOIN doctors d ON d.id = sl.doctor_id
    JOIN users du ON du.id = d.user_id JOIN users p ON p.id = a.patient_id
    WHERE ${IN_RANGE} AND a.status = $3`;
  const [{ total }] = await query(`SELECT count(*)::int AS total ${FROM}`, [from, to, status]);
  const items = await query(
    `SELECT a.id, sl.starts_at, p.name AS patient, du.name AS doctor ${FROM}
     ORDER BY sl.starts_at, a.id LIMIT 5 OFFSET $4`, [from, to, status, (page - 1) * 5]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 5)) });
});

export default router;
