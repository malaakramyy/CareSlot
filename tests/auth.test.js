// Tests: health check, register, login, search, roles, and blocking other websites
// They use a real database, so use a test database (it is erased!)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, stopServer, call, login } from './helpers.js';

let patient, admin; // Login cookies of two demo users

before(startServer);
after(stopServer);

test('health check returns ok', async () => {
  const res = await call('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
});

test('register creates a patient even if role is sent', async () => {
  // A hacker sends role: 'admin', but the server must ignore it
  const res = await call('/api/v1/auth/register', {
    method: 'POST', body: { name: 'New User', email: 'new@x.com', password: 'Password123', role: 'admin' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.role, 'patient');
});

test('login works and wrong password fails', async () => {
  patient = await login('patient1@careslot.com');
  admin = await login('admin@careslot.com');
  assert.ok(patient && admin); // A cookie came back for both
  const res = await call('/api/v1/auth/login', {
    method: 'POST', body: { email: 'patient1@careslot.com', password: 'nope' },
  });
  assert.equal(res.status, 401);
});

test('search supports filters and pagination', async () => {
  const all = await call('/api/v1/doctors');
  assert.equal(all.data.items.length, 5);
  assert.equal(all.data.total, 5);
  // Three filters together: only one doctor matches
  const filtered = await call('/api/v1/doctors?specialty=1&city=Cairo&maxFee=400');
  assert.equal(filtered.data.total, 1);
  // An SQL injection attempt (' OR 1=1--) is treated as normal text, so nothing is found
  assert.equal((await call('/api/v1/doctors?search=%27%20OR%201%3D1--')).data.total, 0);
});

test('roles are enforced by the server', async () => {
  assert.equal((await call('/api/v1/admin/stats')).status, 401); // Not logged in
  assert.equal((await call('/api/v1/admin/stats', { cookie: patient })).status, 403); // Wrong role
  assert.equal((await call('/api/v1/admin/stats', { cookie: admin })).status, 200); // Right role
});

test('requests from another origin are blocked', async () => {
  const res = await call('/api/v1/auth/logout', { method: 'POST', cookie: patient, origin: 'https://evil.example' });
  assert.equal(res.status, 403);
});
