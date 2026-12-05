// Real-time notifications using WebSocket
import { WebSocketServer } from 'ws';
import { findUser } from './auth.js';
import { query } from './db/pool.js';

const online = new Map(); // userId => set of open connections

export function startRealtime(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', async (socket, req) => {
    const user = await findUser(req).catch(() => null);
    if (!user) return socket.close();
    if (!online.has(user.id)) online.set(user.id, new Set());
    online.get(user.id).add(socket);
    socket.on('close', () => online.get(user.id)?.delete(socket));
  });
}

// Save the notification and push it if the user is online
export async function notify(userId, message) {
  await query('INSERT INTO notifications (user_id,message) VALUES ($1,$2)', [userId, message]);
  for (const socket of online.get(userId) || []) socket.send(JSON.stringify({ message }));
}
