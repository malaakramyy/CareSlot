// Medical files (PDF or image) attached to an appointment
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireRole } from '../auth.js';
import { HttpError, validate } from '../errors.js';
import { uploadToCloud } from '../storage.js';
import { ownAppointment } from '../appointmentData.js';

const router = Router();
const id = z.coerce.number().int().positive();

// Every real file starts with a known "signature" (its first bytes, written in hex).
// We compare it with the type the user claims, so a fake file is rejected
const SIGNATURES = { 'application/pdf': '25504446', 'image/png': '89504e47', 'image/jpeg': 'ffd8ff' };

// UPLOAD (patients only). The browser sends the file as base64 text
router.post('/appointments/:id/files', requireRole('patient'), async (req, res) => {
  const body = validate(z.object({
    name: z.string().trim().min(1).max(100),
    mime: z.enum(Object.keys(SIGNATURES)),
    data: z.string().min(8).max(2_800_000), // About 2 MB
  }), req.body);
  const a = await ownAppointment(req.params.id, req.user);

  // Turn the text back into bytes and check that the first bytes match the claimed type
  const hex = Buffer.from(body.data, 'base64').toString('hex');
  if (!hex.startsWith(SIGNATURES[body.mime])) {
    throw new HttpError(400, 'File content does not match its type');
  }
  if (a.files >= 3) throw new HttpError(409, 'Maximum 3 files');

  // Try Cloudinary first. If it is not configured, "url" is null and
  // the file is saved inside the database instead
  const url = await uploadToCloud(body.data, body.mime);
  const [file] = await query(
    'INSERT INTO medical_files (appointment_id,name,mime,url,data) VALUES ($1,$2,$3,$4,$5) RETURNING id, name',
    [a.id, body.name, body.mime, url, url ? null : body.data]);
  res.status(201).json(file);
});

// LIST the files of one appointment (the patient or the doctor)
router.get('/appointments/:id/files', requireRole('patient', 'doctor'), async (req, res) => {
  const a = await ownAppointment(req.params.id, req.user);
  res.json(await query('SELECT id, name FROM medical_files WHERE appointment_id = $1 ORDER BY id', [a.id]));
});

// DOWNLOAD one file
router.get('/files/:id', requireRole('patient', 'doctor'), async (req, res) => {
  const [file] = await query('SELECT * FROM medical_files WHERE id = $1', [validate(id, req.params.id)]);
  if (!file) throw new HttpError(404, 'File not found');
  // Only the patient or the doctor of this booking may download it
  await ownAppointment(file.appointment_id, req.user);

  // Stored in the cloud: send the browser to that address
  if (file.url) return res.redirect(file.url);
  // Stored in the database: send the bytes as a download
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  res.send(Buffer.from(file.data, 'base64'));
});

export default router;
