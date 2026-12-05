// Booking, status changes, files, and ratings
import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';
import { notify } from '../realtime.js';
import { uploadToCloud } from '../storage.js';

const router = Router();
const id = z.coerce.number().int().positive();

const DETAILS = `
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

// Load an appointment and check that this user is part of it
async function ownAppointment(appointmentId, user) {
  const [a] = await query(`${DETAILS} WHERE a.id = $1`, [validate(id, appointmentId)]);
  if (!a || (a.patient_id !== user.id && a.doctor_user_id !== user.id)) {
    throw new HttpError(404, 'Appointment not found');
  }
  return a;
}

// BOOK AN APPOINTMENT (patients only)
router.post('/appointments', requireRole('patient'), async (req, res) => {
  const body = validate(z.object({
    slotId: id,
    reason: z.string().trim().min(5).max(500),
    urgency: z.enum(['low', 'medium', 'high']),
    payment: z.enum(['cash', 'card', 'wallet']), // Payment method is required
  }), req.body);

  const result = await transaction(async (run) => {
    // A patient cannot hold two visits within 30 minutes of each other
    const [clash] = await run(
      `SELECT 1 FROM appointments a JOIN slots s ON s.id = a.slot_id JOIN slots t ON t.id = $2
       WHERE a.patient_id = $1 AND a.status IN ('pending','confirmed')
         AND abs(extract(epoch FROM s.starts_at - t.starts_at)) < 1800`, [req.user.id, body.slotId]);
    if (clash) throw new HttpError(409, 'You already have a visit at this time');
    // If two people book at once, only one UPDATE returns a row
    const [slot] = await run(
      'UPDATE slots SET is_booked = TRUE WHERE id = $1 AND is_booked = FALSE AND starts_at > now() RETURNING doctor_id',
      [body.slotId]);
    if (!slot) throw new HttpError(409, 'This time is no longer available');
    const [appointment] = await run(
      'INSERT INTO appointments (slot_id,patient_id,reason,urgency,payment_method) VALUES ($1,$2,$3,$4,$5) RETURNING id, status',
      [body.slotId, req.user.id, body.reason, body.urgency, body.payment]);
    return { appointment, doctorId: slot.doctor_id };
  });

  const [doctor] = await query('SELECT user_id FROM doctors WHERE id = $1', [result.doctorId]);
  await notify(doctor.user_id, `New ${body.urgency}-urgency request from ${req.user.name}`);
  res.status(201).json(result.appointment);
});

// My appointments: upcoming first (soonest), then passed (most recent)
router.get('/appointments', requireRole('patient', 'doctor'), async (req, res) => {
  const { status, urgency, page } = validate(z.object({
    status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']).optional(),
    urgency: z.enum(['low', 'medium', 'high']).optional(),
    page: id.default(1),
  }), req.query);
  const params = [req.user.id];
  let where = req.user.role === 'patient' ? 'a.patient_id = $1' : 'd.user_id = $1';
  if (status) { params.push(status); where += ` AND a.status = $${params.length}`; }
  if (urgency) { params.push(urgency); where += ` AND a.urgency = $${params.length}`; }

  const [{ total }] = await query(
    `SELECT count(*)::int AS total FROM appointments a JOIN slots s ON s.id = a.slot_id
     JOIN doctors d ON d.id = s.doctor_id WHERE ${where}`, params);
  const items = await query(`${DETAILS} WHERE ${where} ORDER BY passed, abs(extract(epoch FROM s.starts_at - now())), a.id LIMIT 8 OFFSET $${params.length + 1}`,
    [...params, (page - 1) * 8]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 8)) });
});

// Who can change the status, from what, to what
// ADD A NEW APPOINTMENT STATUS HERE
const RULES = {
  confirmed: { role: 'doctor', from: ['pending'] },
  rejected: { role: 'doctor', from: ['pending'] },
  completed: { role: 'doctor', from: ['confirmed'] },
  cancelled: { role: 'patient', from: ['pending', 'confirmed'] },
};

router.patch('/appointments/:id', requireRole('patient', 'doctor'), async (req, res) => {
  const { status } = validate(z.object({ status: z.enum(Object.keys(RULES)) }), req.body);
  const a = await ownAppointment(req.params.id, req.user);
  const rule = RULES[status];
  if (req.user.role !== rule.role) throw new HttpError(403, 'Not allowed');

  await transaction(async (run) => {
    const [updated] = await run(
      'UPDATE appointments SET status = $1 WHERE id = $2 AND status = ANY($3::text[]) RETURNING slot_id',
      [status, a.id, `{${rule.from.join(',')}}`]);
    if (!updated) throw new HttpError(409, `Cannot change ${a.status} to ${status}`);
    // Rejected or cancelled: the time becomes free again
    if (status === 'rejected' || status === 'cancelled') {
      await run('UPDATE slots SET is_booked = FALSE WHERE id = $1', [updated.slot_id]);
    }
  });

  const otherUser = req.user.role === 'doctor' ? a.patient_id : a.doctor_user_id;
  await notify(otherUser, `Appointment with ${req.user.name} is now ${status}`);
  res.json({ id: a.id, status });
});

// Rate the doctor after the visit (extra feature)
router.post('/appointments/:id/rating', requireRole('patient'), async (req, res) => {
  const { rating } = validate(z.object({ rating: z.number().int().min(1).max(5) }), req.body);
  const a = await ownAppointment(req.params.id, req.user);
  if (a.status !== 'completed') throw new HttpError(409, 'You can rate only after the visit');
  await query('UPDATE appointments SET rating = $1 WHERE id = $2', [rating, a.id]);
  res.json({ ok: true });
});

// The first bytes of a file prove its real type
const SIGNATURES = { 'application/pdf': '25504446', 'image/png': '89504e47', 'image/jpeg': 'ffd8ff' };

router.post('/appointments/:id/files', requireRole('patient'), async (req, res) => {
  const body = validate(z.object({
    name: z.string().trim().min(1).max(100),
    mime: z.enum(Object.keys(SIGNATURES)),
    data: z.string().min(8).max(2_800_000), // About 2 MB
  }), req.body);
  const a = await ownAppointment(req.params.id, req.user);
  if (!Buffer.from(body.data, 'base64').toString('hex').startsWith(SIGNATURES[body.mime])) {
    throw new HttpError(400, 'File content does not match its type');
  }
  if (a.files >= 3) throw new HttpError(409, 'Maximum 3 files');
  const url = await uploadToCloud(body.data, body.mime);
  const [file] = await query(
    'INSERT INTO medical_files (appointment_id,name,mime,url,data) VALUES ($1,$2,$3,$4,$5) RETURNING id, name',
    [a.id, body.name, body.mime, url, url ? null : body.data]);
  res.status(201).json(file);
});

router.get('/appointments/:id/files', requireRole('patient', 'doctor'), async (req, res) => {
  const a = await ownAppointment(req.params.id, req.user);
  res.json(await query('SELECT id, name FROM medical_files WHERE appointment_id = $1 ORDER BY id', [a.id]));
});

router.get('/files/:id', requireRole('patient', 'doctor'), async (req, res) => {
  const [file] = await query('SELECT * FROM medical_files WHERE id = $1', [validate(id, req.params.id)]);
  if (!file) throw new HttpError(404, 'File not found');
  await ownAppointment(file.appointment_id, req.user); // Only the patient or the doctor of this booking
  if (file.url) return res.redirect(file.url);
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  res.send(Buffer.from(file.data, 'base64'));
});

router.get('/notifications', requireRole(), async (req, res) => {
  res.json(await query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 20', [req.user.id]));
});

router.post('/notifications/read', requireRole(), async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});

export default router;
