// API tests on a real database (use a test database: it is erased!)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { openapi } from '../server/docs.js';
import app from '../server/app.js';
import { pool, query } from '../server/db/pool.js';
import { sendReminders } from '../server/jobs.js';

let server, base, patient, doctor, admin, slotId, appointmentId;

before(async () => {
  assert.notEqual(process.env.NODE_ENV, 'production', 'Never run tests on the production database');
  execFileSync('node', ['server/db/migrate.js']);
  execFileSync('node', ['server/db/seed.js']);
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});
after(async () => { server.close(); await pool.end(); });

async function call(path, { method = 'GET', body, cookie, origin } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* Not a JSON response */ }
  return { status: res.status, data, cookie: res.headers.get('set-cookie')?.split(';')[0], headers: res.headers };
}
const login = async (email) => (await call('/api/v1/auth/login', { method: 'POST', body: { email, password: 'Password123' } })).cookie;
const book = (cookie, id) => call('/api/v1/appointments', { method: 'POST', cookie, body: { slotId: id, reason: 'Chest pain', urgency: 'high', payment: 'card' } });
// First free time of a doctor (all times are returned, booked ones are marked)
const freeSlot = async (doctorId) => (await call(`/api/v1/doctors/${doctorId}`)).data.slots.find((x) => !x.is_booked);
const setStatus = (cookie, status) => call(`/api/v1/appointments/${appointmentId}`, { method: 'PATCH', cookie, body: { status } });

test('health check returns ok', async () => {
  const res = await call('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
});

test('register creates a patient even if role is sent', async () => {
  const res = await call('/api/v1/auth/register', { method: 'POST', body: { name: 'New User', email: 'new@x.com', password: 'Password123', role: 'admin' } });
  assert.equal(res.status, 201);
  assert.equal(res.data.role, 'patient');
});

test('register rejects bad input and duplicate email', async () => {
  const bad = await call('/api/v1/auth/register', { method: 'POST', body: { name: 'a', email: 'x', password: '1' } });
  assert.equal(bad.status, 400);
  const dup = await call('/api/v1/auth/register', { method: 'POST', body: { name: 'New User', email: 'new@x.com', password: 'Password123' } });
  assert.equal(dup.status, 409);
});

test('login works and wrong password fails', async () => {
  patient = await login('patient1@careslot.com');
  doctor = await login('malak@careslot.com');
  admin = await login('admin@careslot.com');
  assert.ok(patient && doctor && admin);
  const res = await call('/api/v1/auth/login', { method: 'POST', body: { email: 'patient1@careslot.com', password: 'nope' } });
  assert.equal(res.status, 401);
});

test('search supports filters and pagination', async () => {
  const all = await call('/api/v1/doctors');
  assert.equal(all.data.items.length, 5);
  assert.equal(all.data.total, 5);
  const filtered = await call('/api/v1/doctors?specialty=1&city=Cairo&maxFee=400');
  assert.equal(filtered.data.total, 1);
  assert.equal((await call('/api/v1/doctors?search=%27%20OR%201%3D1--')).data.total, 0);
});

test('roles are enforced by the server', async () => {
  assert.equal((await call('/api/v1/admin/stats')).status, 401);
  assert.equal((await call('/api/v1/admin/stats', { cookie: patient })).status, 403);
  assert.equal((await call('/api/v1/admin/stats', { cookie: admin })).status, 200);
});

test('requests from another origin are blocked', async () => {
  const res = await call('/api/v1/auth/logout', { method: 'POST', cookie: patient, origin: 'https://evil.example' });
  assert.equal(res.status, 403);
});

test('two bookings for the same slot: only one succeeds', async () => {
  slotId = (await freeSlot(1)).id;
  const results = await Promise.all([book(patient, slotId), book(patient, slotId)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  appointmentId = results.find((r) => r.status === 201).data.id;
});

test('patient cannot book two visits at the same time', async () => {
  const first = (await call('/api/v1/doctors/1')).data.slots.find((x) => x.id === slotId);
  const same = (await call('/api/v1/doctors/2')).data.slots.find((x) => x.starts_at === first.starts_at);
  assert.equal((await book(patient, same.id)).status, 409);
  // The doctor page receives the booked times so it can show the clash
  assert.ok((await call('/api/v1/doctors/2', { cookie: patient })).data.mine.includes(first.starts_at));
});

test('payment method is required and saved for the receipt', async () => {
  const id = (await freeSlot(3)).id;
  const noPayment = await call('/api/v1/appointments', { method: 'POST', cookie: patient, body: { slotId: id, reason: 'Skin rash', urgency: 'low' } });
  assert.equal(noPayment.status, 400);
  const list = await call('/api/v1/appointments', { cookie: patient });
  const mine = list.data.items.find((a) => a.id === appointmentId); // The booking from the test above
  assert.equal(mine.payment_method, 'card');
  assert.equal(mine.passed, false);
  assert.ok(mine.fee > 0);
});

test('doctor gets a notification for the booking', async () => {
  const res = await call('/api/v1/notifications', { cookie: doctor });
  assert.match(res.data[0].message, /high-urgency/);
});

test('patient cannot accept, doctor can', async () => {
  assert.equal((await setStatus(patient, 'confirmed')).status, 403);
  assert.equal((await setStatus(doctor, 'confirmed')).status, 200);
  assert.equal((await setStatus(doctor, 'rejected')).status, 409);
});

test('file upload checks content and ownership', async () => {
  const url = `/api/v1/appointments/${appointmentId}/files`;
  const fake = await call(url, { method: 'POST', cookie: patient, body: { name: 'a.pdf', mime: 'application/pdf', data: Buffer.from('not a pdf').toString('base64') } });
  assert.equal(fake.status, 400);
  const good = await call(url, { method: 'POST', cookie: patient, body: { name: 'a.pdf', mime: 'application/pdf', data: Buffer.from('%PDF-1.4 demo').toString('base64') } });
  assert.equal(good.status, 201);
  const stranger = await login('new@x.com');
  assert.equal((await call(`/api/v1/files/${good.data.id}`, { cookie: stranger })).status, 404);
  assert.equal((await call(`/api/v1/files/${good.data.id}`, { cookie: doctor })).status, 200);
});

test('reminder job notifies once', async () => {
  await sendReminders(); // Clear reminders created by the seed data
  await query("UPDATE slots SET starts_at = now() + interval '2 hours' WHERE id = $1", [slotId]);
  assert.equal(await sendReminders(), 1);
  assert.equal(await sendReminders(), 0);
});

test('rating is allowed only after completion', async () => {
  const rate = () => call(`/api/v1/appointments/${appointmentId}/rating`, { method: 'POST', cookie: patient, body: { rating: 4 } });
  assert.equal((await rate()).status, 409);
  await setStatus(doctor, 'completed');
  assert.equal((await rate()).status, 200);
});

test('doctor adds and deletes a slot; past time rejected', async () => {
  const add = (startsAt) => call('/api/v1/slots', { method: 'POST', cookie: doctor, body: { startsAt } });
  assert.equal((await add('2000-01-01T10:00:00.000Z')).status, 400);
  // A future day that is not a Friday (Fridays are days off)
  const day = new Date(Date.now() + 40 * 86400000);
  if (day.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Cairo' }) === 'Friday') day.setDate(day.getDate() + 1);
  const future = day.toISOString();
  assert.equal((await add('2027-01-01T10:00:00.000Z')).status, 400); // 1 Jan 2027 is a Friday
  const created = await add(future);
  assert.equal(created.status, 201);
  assert.equal((await add(future)).status, 409);
  assert.equal((await call(`/api/v1/slots/${created.data.id}`, { method: 'DELETE', cookie: doctor })).status, 200);
});

test('cancelling frees the slot', async () => {
  // The last time of doctor 2 does not clash with the other bookings of this patient
  const id = (await call('/api/v1/doctors/2')).data.slots.findLast((x) => !x.is_booked).id;
  appointmentId = (await book(patient, id)).data.id;
  assert.equal((await setStatus(patient, 'cancelled')).status, 200);
  assert.ok((await call('/api/v1/doctors/2')).data.slots.some((x) => x.id === id && !x.is_booked));
});

test('admin adds a specialty and a doctor', async () => {
  const s = await call('/api/v1/admin/specialties', { method: 'POST', cookie: admin, body: { name: 'Urology' } });
  assert.equal(s.status, 201);
  const d = await call('/api/v1/admin/doctors', { method: 'POST', cookie: admin, body: { name: 'Dr. Test', email: 't@x.com', password: 'Password123', city: 'Cairo', fee: 100, specialtyIds: [s.data.id] } });
  assert.equal(d.status, 201);
  assert.equal((await call(`/api/v1/admin/doctors/${d.data.id}`, { method: 'DELETE', cookie: admin })).status, 200);
});

test('dashboard filters by date and lists appointments for admin only', async () => {
  const empty = await call('/api/v1/admin/stats?from=1990-01-01&to=1990-01-02', { cookie: admin });
  assert.equal(empty.data.totals.appointments, 0);
  const list = await call('/api/v1/admin/appointments?status=completed', { cookie: admin });
  assert.equal(list.status, 200);
  assert.ok(list.data.total >= 1);
  assert.equal(list.data.items[0].reason, undefined);
  assert.equal((await call('/api/v1/admin/appointments?status=completed', { cookie: doctor })).status, 403);
});

test('responses carry security headers', async () => {
  const res = await call('/api/health');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
});

test('every API route is documented', () => {
  const documented = Object.entries(openapi.paths).flatMap(([path, methods]) => Object.keys(methods).map((m) => `${m} ${path}`));
  for (const [file, prefix] of [['auth', '/api/v1/auth'], ['doctors', '/api/v1'], ['appointments', '/api/v1'], ['manage', '/api/v1']]) {
    const code = fs.readFileSync(new URL(`../server/routes/${file}.js`, import.meta.url), 'utf8');
    for (const [, method, path] of code.matchAll(/router\.(get|post|patch|delete)\('([^']+)'/g)) {
      const full = `${method} ${prefix}${path.replace(':id', '{id}')}`;
      assert.ok(documented.includes(full), `Missing in docs: ${full}`);
    }
  }
});

test('logout ends the session', async () => {
  await call('/api/v1/auth/logout', { method: 'POST', cookie: admin });
  assert.equal((await call('/api/v1/auth/me', { cookie: admin })).data, null);
  assert.equal((await call('/api/v1/admin/stats', { cookie: admin })).status, 401);
});
