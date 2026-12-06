// Tests: the doctor's times, and the admin actions and dashboard
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, stopServer, call, login } from './helpers.js';

let doctor, admin; // Login cookies

before(async () => {
  await startServer();
  doctor = await login('malak@careslot.com');
  admin = await login('admin@careslot.com');
});
after(stopServer);

test('doctor adds and deletes a slot; past time rejected', async () => {
  const add = (startsAt) => call('/api/v1/slots', { method: 'POST', cookie: doctor, body: { startsAt } });
  assert.equal((await add('2000-01-01T10:00:00.000Z')).status, 400); // A time in the past
  // Find a day 40 days from now that is not a Friday (Fridays are days off)
  const day = new Date(Date.now() + 40 * 86400000);
  if (day.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Cairo' }) === 'Friday') {
    day.setDate(day.getDate() + 1);
  }
  const future = day.toISOString();
  assert.equal((await add('2027-01-01T10:00:00.000Z')).status, 400); // 1 Jan 2027 is a Friday
  const created = await add(future);
  assert.equal(created.status, 201);
  assert.equal((await add(future)).status, 409); // The same time twice is refused
  const remove = await call(`/api/v1/slots/${created.data.id}`, { method: 'DELETE', cookie: doctor });
  assert.equal(remove.status, 200);
});

test('admin adds a specialty and a doctor', async () => {
  const specialty = await call('/api/v1/admin/specialties', { method: 'POST', cookie: admin, body: { name: 'Urology' } });
  assert.equal(specialty.status, 201);
  const newDoctor = await call('/api/v1/admin/doctors', {
    method: 'POST', cookie: admin,
    body: {
      name: 'Dr. Test', email: 't@x.com', password: 'Password123', city: 'Cairo', fee: 100,
      specialtyIds: [specialty.data.id],
    },
  });
  assert.equal(newDoctor.status, 201);
  const remove = await call(`/api/v1/admin/doctors/${newDoctor.data.id}`, { method: 'DELETE', cookie: admin });
  assert.equal(remove.status, 200);
});

test('dashboard filters by date and lists appointments for admin only', async () => {
  // A date range with no visits gives zero appointments
  const empty = await call('/api/v1/admin/stats?from=1990-01-01&to=1990-01-02', { cookie: admin });
  assert.equal(empty.data.totals.appointments, 0);
  // The list behind the "completed" bar has the demo data
  const list = await call('/api/v1/admin/appointments?status=completed', { cookie: admin });
  assert.equal(list.status, 200);
  assert.ok(list.data.total >= 1);
  assert.equal(list.data.items[0].reason, undefined); // The admin must not see medical details
  // A doctor is not allowed to open the admin list
  assert.equal((await call('/api/v1/admin/appointments?status=completed', { cookie: doctor })).status, 403);
});
