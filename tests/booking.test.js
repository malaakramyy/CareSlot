// Tests: the life of one appointment (book, confirm, file, reminder, rating, cancel)
// The tests run in order, and each one uses the result of the one before it
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, stopServer, call, login, book, freeSlot } from './helpers.js';
import { sendReminders } from '../server/jobs.js';
import { query } from '../server/db/pool.js';

let patient, doctor; // Login cookies
let slotId, appointmentId; // The booking that the tests share

before(async () => {
  await startServer();
  patient = await login('patient1@careslot.com');
  doctor = await login('malak@careslot.com'); // Doctor 1
});
after(stopServer);

// Change the status of the shared appointment
const setStatus = (cookie, status) =>
  call(`/api/v1/appointments/${appointmentId}`, { method: 'PATCH', cookie, body: { status } });

test('two bookings for the same slot: only one succeeds', async () => {
  slotId = (await freeSlot(1)).id;
  // Send both requests at the same moment
  const results = await Promise.all([book(patient, slotId), book(patient, slotId)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]); // One created, one conflict
  appointmentId = results.find((r) => r.status === 201).data.id;
});

test('patient cannot accept, doctor can', async () => {
  assert.equal((await setStatus(patient, 'confirmed')).status, 403); // Wrong role
  assert.equal((await setStatus(doctor, 'confirmed')).status, 200);
  assert.equal((await setStatus(doctor, 'rejected')).status, 409); // A confirmed visit cannot be rejected
});

test('file upload checks content and ownership', async () => {
  const url = `/api/v1/appointments/${appointmentId}/files`;
  const upload = (text) => call(url, {
    method: 'POST', cookie: patient,
    body: { name: 'a.pdf', mime: 'application/pdf', data: Buffer.from(text).toString('base64') },
  });
  // A text file that pretends to be a PDF is rejected. A real PDF starts with %PDF
  assert.equal((await upload('not a pdf')).status, 400);
  const good = await upload('%PDF-1.4 demo');
  assert.equal(good.status, 201);

  // A stranger (a new patient) cannot download it, but the doctor of the booking can
  const stranger = (await call('/api/v1/auth/register', {
    method: 'POST', body: { name: 'Stranger', email: 'stranger@x.com', password: 'Password123' },
  })).cookie;
  assert.equal((await call(`/api/v1/files/${good.data.id}`, { cookie: stranger })).status, 404);
  assert.equal((await call(`/api/v1/files/${good.data.id}`, { cookie: doctor })).status, 200);
});

test('reminder job notifies once', async () => {
  await sendReminders(); // Clear reminders created by the seed data
  // Move our visit to 2 hours from now, so it needs a reminder
  await query("UPDATE slots SET starts_at = now() + interval '2 hours' WHERE id = $1", [slotId]);
  assert.equal(await sendReminders(), 1); // One reminder sent
  assert.equal(await sendReminders(), 0); // The same reminder is not sent twice
});

test('rating is allowed only after completion', async () => {
  const rate = () => call(`/api/v1/appointments/${appointmentId}/rating`, {
    method: 'POST', cookie: patient, body: { rating: 4 },
  });
  assert.equal((await rate()).status, 409); // Not completed yet
  await setStatus(doctor, 'completed');
  assert.equal((await rate()).status, 200);
});

test('cancelling frees the slot', async () => {
  // The last time of doctor 2 does not clash with the other bookings of this patient
  const id = (await call('/api/v1/doctors/2')).data.slots.findLast((x) => !x.is_booked).id;
  appointmentId = (await book(patient, id)).data.id;
  assert.equal((await setStatus(patient, 'cancelled')).status, 200);
  // The time is free again on the doctor page
  assert.ok((await call('/api/v1/doctors/2')).data.slots.some((x) => x.id === id && !x.is_booked));
});
