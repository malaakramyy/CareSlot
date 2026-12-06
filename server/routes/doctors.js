// Doctor search and free times (public: no login needed)
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { HttpError, validate } from '../errors.js';
import { findUser } from '../auth.js';

const router = Router();
const id = z.coerce.number().int().positive();

// The SELECT that gives a doctor's data + specialties + average rating + next free time.
// The small SELECTs inside the brackets are "subqueries": each one calculates one value
const DOCTOR_SELECT = `
  SELECT d.id, u.name, d.city, d.fee, d.bio, d.experience,
    (SELECT string_agg(s.name, ', ' ORDER BY s.name) FROM doctor_specialties ds
       JOIN specialties s ON s.id = ds.specialty_id WHERE ds.doctor_id = d.id) AS specialties,
    (SELECT round(avg(a.rating), 1)::float FROM appointments a
       JOIN slots sl ON sl.id = a.slot_id WHERE sl.doctor_id = d.id) AS rating,
    (SELECT min(starts_at) FROM slots
       WHERE doctor_id = d.id AND is_booked = FALSE AND starts_at > now()) AS next_slot
  FROM doctors d JOIN users u ON u.id = d.user_id`;

router.get('/specialties', async (req, res) => {
  res.json(await query('SELECT * FROM specialties ORDER BY name'));
});

// SEARCH DOCTORS: many optional filters + server-side pagination
router.get('/doctors', async (req, res) => {
  // Read the filters from the URL (?city=Cairo&maxFee=400&page=2) and check them
  const filters = validate(z.object({
    search: z.string().max(60).optional(),
    specialty: id.optional(),
    city: z.string().max(40).optional(),
    maxFee: z.coerce.number().int().min(0).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    page: id.default(1),
  }), req.query);

  const where = []; // The SQL conditions
  const params = []; // The values of the conditions ($1, $2 ...)
  // add() writes one condition. The "?" becomes the next $number
  const add = (condition, value) => {
    params.push(value);
    where.push(condition.replace('?', `$${params.length}`));
  };
  // ADD A NEW SEARCH FILTER HERE
  if (filters.search) add('u.name ILIKE ?', `%${filters.search}%`); // ILIKE = ignore upper/lower case
  if (filters.city) add('d.city = ?', filters.city);
  if (filters.maxFee !== undefined) add('d.fee <= ?', filters.maxFee);
  if (filters.specialty) {
    add('EXISTS (SELECT 1 FROM doctor_specialties x WHERE x.doctor_id = d.id AND x.specialty_id = ?)',
      filters.specialty);
  }
  if (filters.date) { // The doctor has a free time on this day (Cairo time)
    add(`EXISTS (SELECT 1 FROM slots y WHERE y.doctor_id = d.id AND y.is_booked = FALSE
         AND y.starts_at > now() AND (y.starts_at AT TIME ZONE 'Africa/Cairo')::date = ?::date)`, filters.date);
  }

  // Join all conditions with AND (no conditions = no WHERE at all)
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  // Total doctors found (to calculate the number of pages)
  const [{ total }] = await query(
    `SELECT count(*)::int AS total FROM doctors d JOIN users u ON u.id = d.user_id${clause}`, params);
  // Only 6 doctors per page. OFFSET skips the doctors of the earlier pages
  const pageSize = 6;
  const items = await query(
    `${DOCTOR_SELECT}${clause} ORDER BY d.id LIMIT ${pageSize} OFFSET $${params.length + 1}`,
    [...params, (filters.page - 1) * pageSize]);
  res.json({ items, total, page: filters.page, pages: Math.max(1, Math.ceil(total / pageSize)) });
});

// ONE DOCTOR: profile + all future times
router.get('/doctors/:id', async (req, res) => {
  const doctorId = validate(id, req.params.id);
  const [doctor] = await query(`${DOCTOR_SELECT} WHERE d.id = $1`, [doctorId]);
  if (!doctor) throw new HttpError(404, 'Doctor not found');

  // All future times (booked ones are shown crossed out)
  doctor.slots = await query(
    'SELECT id, starts_at, is_booked FROM slots WHERE doctor_id = $1 AND starts_at > now() ORDER BY starts_at',
    [doctorId]);

  // The times this patient already booked, so the page can block clashes.
  // A visitor, a doctor or an admin gets an empty list
  const user = await findUser(req);
  doctor.mine = user?.role !== 'patient' ? [] : (await query(
    `SELECT s.starts_at FROM appointments a JOIN slots s ON s.id = a.slot_id
     WHERE a.patient_id = $1 AND a.status IN ('pending','confirmed') AND s.starts_at > now()`,
    [user.id])).map((r) => r.starts_at);
  res.json(doctor);
});

export default router;
