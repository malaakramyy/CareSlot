// Login sessions and role permissions (RBAC)
import crypto from 'node:crypto';
import { query } from './db/pool.js';
import { HttpError } from './errors.js';

// We store a hash of the token, never the token itself.
// So even if the database leaks, nobody can use the saved values to log in
const sha = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Read the session token from the cookie that the browser sends ("sid=...")
export function readToken(req) {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)sid=([a-f0-9]+)/);
  return match ? match[1] : null;
}

// Build the text of the cookie header
function cookie(value, maxAge) {
  // Secure = the browser sends the cookie only over HTTPS (used in production)
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  // HttpOnly = JavaScript in the browser cannot read this cookie
  return `sid=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

// LOGIN: make a random token, save its hash, and give the token to the browser for 7 days
export async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await query("INSERT INTO sessions VALUES ($1,$2, now() + interval '7 days')", [sha(token), userId]);
  res.setHeader('Set-Cookie', cookie(token, 7 * 24 * 3600));
}

// LOGOUT: delete the session from the database and empty the cookie
export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]);
  res.setHeader('Set-Cookie', cookie('', 0));
}

// Who is making this request? Returns the user, or null for a visitor
export async function findUser(req) {
  const token = readToken(req);
  if (!token) return null;
  const [user] = await query(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha(token)]);
  return user || null;
}

// Put requireRole('admin') before any route you want to protect.
// No roles (requireRole()) means: any logged-in user
export function requireRole(...roles) {
  return async (req, res, next) => {
    req.user = await findUser(req);
    if (!req.user) throw new HttpError(401, 'Please log in'); // Not logged in
    if (roles.length && !roles.includes(req.user.role)) throw new HttpError(403, 'Not allowed'); // Wrong role
    next();
  };
}
