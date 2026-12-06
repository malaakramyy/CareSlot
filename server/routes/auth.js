// Register, login, and logout
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { startSession, endSession, findUser } from '../auth.js';
import { HttpError, validate } from '../errors.js';
import { rateLimit } from '../security.js';

const router = Router();
const limit = rateLimit(20); // Slows down password guessing (20 tries per 15 minutes)

// What a new account must look like
const registerSchema = z.object({
  name: z.string().trim().min(3).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

// Self registration always creates a patient (the role is never taken from the user)
router.post('/register', limit, async (req, res) => {
  const { name, email, password } = validate(registerSchema, req.body);
  // Save a hash of the password, not the password itself
  const hash = await bcrypt.hash(password, 10);
  const [user] = await query(
    "INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'patient') RETURNING id,name,email,role",
    [name, email, hash]);
  await startSession(res, user.id); // Log the new user in at once
  res.status(201).json(user);
});

router.post('/login', limit, async (req, res) => {
  const { email, password } = validate(
    z.object({ email: z.string().trim().toLowerCase(), password: z.string() }), req.body);
  const [user] = await query('SELECT * FROM users WHERE email = $1', [email]);
  // Same message for a wrong email and a wrong password, so nobody can find which emails exist
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Wrong email or password');
  }
  await startSession(res, user.id);
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

// Who am I? Visitors get null (not an error)
router.get('/me', async (req, res) => res.json(await findUser(req)));

export default router;
