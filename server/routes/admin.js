// Admin actions: add or delete a doctor, add a specialty
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, transaction } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';

const router = Router();
const admin = requireRole('admin'); // Only admins may open these routes
const id = z.coerce.number().int().positive();

// ===== ADD A NEW DOCTOR HERE =====
router.post('/admin/doctors', admin, async (req, res) => {
  // Check every field sent by the form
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
  // Never save the real password: save its hash (a scrambled version)
  const hash = await bcrypt.hash(body.password, 10);

  // 3 steps in one transaction: user account, doctor data, then specialties
  const doctorId = await transaction(async (run) => {
    const [user] = await run(
      "INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'doctor') RETURNING id",
      [body.name, body.email, hash]);
    const [doctor] = await run(
      'INSERT INTO doctors (user_id,city,fee,bio,experience) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [user.id, body.city, body.fee, body.bio, body.experience]);
    // "new Set" removes repeated ids, so a specialty is saved once
    for (const specialtyId of new Set(body.specialtyIds)) {
      await run('INSERT INTO doctor_specialties VALUES ($1,$2)', [doctor.id, specialtyId]);
    }
    return doctor.id;
  });
  res.status(201).json({ id: doctorId });
});

// Delete a doctor (deleting the user also removes all the related data)
router.delete('/admin/doctors/:id', admin, async (req, res) => {
  const deleted = await query(
    'DELETE FROM users WHERE id = (SELECT user_id FROM doctors WHERE id = $1) RETURNING id',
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

export default router;
