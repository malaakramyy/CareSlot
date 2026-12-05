// Interface component tests
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const out = new URL('./.ui-bundle.mjs', import.meta.url);
let ui;
before(async () => {
  await build({
    stdin: { contents: "export * from './components.jsx'; export * from './App.jsx'; export * from './pages/Manage.jsx'; export * from './pages/Appointments.jsx';", resolveDir: 'client/src' },
    bundle: true, format: 'esm', jsx: 'automatic', packages: 'external', outfile: fileURLToPath(out),
  });
  ui = await import(out.href);
});
after(() => fs.rmSync(out, { force: true }));

const html = (component, props) => renderToStaticMarkup(createElement(component, props));

test('doctor card shows name, fee and booking link', () => {
  const out = html(ui.DoctorCard, { doctor: { id: 7, name: 'Dr. A', fee: 300, city: 'Cairo', specialties: 'Dentistry', experience: 9 } });
  assert.match(out, /Dr\. A/);
  assert.match(out, /300 EGP/);
  assert.match(out, /#\/doctor\/7/);
  assert.match(out, /9 years of experience/);
});

test('pager disables Previous on first page', () => {
  assert.match(html(ui.Pager, { page: 1, pages: 3 }), /disabled="">Previous/);
});

test('loading and error states are announced', () => {
  assert.match(html(ui.State, { loading: true }), /role="status"/);
  assert.match(html(ui.State, { error: 'Oops' }), /role="alert">Oops/);
});

test('protected pages respect roles', () => {
  assert.equal(ui.canOpen('admin', { role: 'patient' }), false);
  assert.equal(ui.canOpen('slots', { role: 'doctor' }), true);
  assert.equal(ui.canOpen('appointments', null), false);
  assert.equal(ui.canOpen('doctors', null), true);
});

test('form field is linked to its label', () => {
  const out = html(ui.Field, { label: 'Email', name: 'email', type: 'email' });
  const [, id] = out.match(/for="([^"]+)"/);
  assert.ok(out.includes(`id="${id}"`));
});

test('clickable chart marks the selected bar', () => {
  const out = html(ui.Chart, { title: 'T', rows: [{ label: 'a', value: 1 }], onSelect() {}, selected: 'a' });
  assert.match(out, /aria-pressed="true"/);
});

test('chart scales bars to the largest value', () => {
  const out = html(ui.Chart, { title: 'T', rows: [{ label: 'a', value: 4 }, { label: 'b', value: 2 }] });
  assert.match(out, /width:100%/);
  assert.match(out, /width:50%/);
});

const booking = { id: 12, status: 'pending', passed: false, doctor: 'Dr. A', specialties: 'Cardiology', fee: 300, payment_method: 'cash', starts_at: '2027-01-01T10:00:00Z' };

test('upcoming booking shows paid fee and a cancel button', () => {
  const out = html(ui.AppointmentRow, { a: booking, role: 'patient', reload() {} });
  assert.match(out, /Paid: <strong>300 EGP/);
  assert.match(out, /Upcoming/);
  assert.match(out, />Cancel</);
});

test('passed booking is grey and has no cancel button', () => {
  const out = html(ui.AppointmentRow, { a: { ...booking, status: 'completed', passed: true }, role: 'patient', reload() {} });
  assert.match(out, /appt passed/);
  assert.match(out, /View receipt/);
  assert.doesNotMatch(out, />Cancel</);
});
