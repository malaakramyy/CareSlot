// Real-time notifications using WebSocket
// (a WebSocket is a connection that stays open, so the server can send messages at any time)
import { WebSocketServer } from 'ws';
import { findUser } from './auth.js';
import { query } from './db/pool.js';

// Who is online now? userId => the set of open connections (a user can have many tabs)
const online = new Map();

export function startRealtime(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', async (socket, req) => {
    // Only logged-in users can connect (the login cookie is checked)
    const user = await findUser(req).catch(() => null);
    if (!user) return socket.close();
    // Remember this connection under the user's id
    if (!online.has(user.id)) online.set(user.id, new Set());
    online.get(user.id).add(socket);
    // When the tab is closed, forget the connection
    socket.on('close', () => online.get(user.id)?.delete(socket));
  });
}

// Save the notification in the database, and push it now if the user is online
export async function notify(userId, message) {
  await query('INSERT INTO notifications (user_id,message) VALUES ($1,$2)', [userId, message]);
  for (const socket of online.get(userId) || []) socket.send(JSON.stringify({ message }));
}
