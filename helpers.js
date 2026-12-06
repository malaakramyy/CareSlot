// Shared tools for the API tests (this file contains no tests)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import app from '../server/app.js';
import { pool } from '../server/db/pool.js';

let server; // The running test server
let base; // Its address, for example http://localhost:51234

// Start before the tests: build the tables, add the demo data, and start the server
export async function startServer() {
  assert.notEqual(process.env.NODE_ENV, 'production', 'Never run tests on the production database');
  execFileSync('node', ['server/db/migrate.js']);
  execFileSync('node', ['server/db/seed.js']); // WARNING: erases the data of the test database
  server = app.listen(0); // Port 0 = pick any free port
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
}

// Stop after the tests
export async function stopServer() {
  server.close();
  await pool.end();
}

// Send a request to our API and return { status, data, cookie, headers }
export async function call(path, { method = 'GET', body, cookie, origin } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie; // The cookie is what proves that we are logged in
  if (origin) headers.Origin = origin;
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* Not a JSON answer */ }
  return { status: res.status, data, cookie: res.headers.get('set-cookie')?.split(';')[0], headers: res.headers };
}

// Log in with a demo account (all demo accounts use the same password). Returns its cookie
export const login = async (email) =>
  (await call('/api/v1/auth/login', { method: 'POST', body: { email, password: 'Password123' } })).cookie;

// Book a time as a patient
export const book = (cookie, slotId) => call('/api/v1/appointments', {
  method: 'POST', cookie, body: { slotId, reason: 'Chest pain', urgency: 'high', payment: 'card' },
});

// The first free time of a doctor (the doctor page returns all times, booked ones are marked)
export const freeSlot = async (doctorId) =>
  (await call(`/api/v1/doctors/${doctorId}`)).data.slots.find((x) => !x.is_booked);
