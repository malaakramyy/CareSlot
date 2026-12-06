// The notifications list of the logged-in user
import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireRole } from '../auth.js';

const router = Router();

// The last 20 notifications, newest first (requireRole() with no roles = any logged-in user)
router.get('/notifications', requireRole(), async (req, res) => {
  res.json(await query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 20', [req.user.id]));
});

// Mark all of them as read
router.post('/notifications/read', requireRole(), async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});

export default router;
