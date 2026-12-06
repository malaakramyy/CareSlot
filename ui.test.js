// Interface tests: we draw a component to HTML text and check that text (no browser needed)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const bundleFile = new URL('./.ui-bundle.mjs', import.meta.url);
let ui; // All the components that we test

// The React files need a build step, so we bundle the ones we need into one temporary file
before(async () => {
  await build({
    stdin: {
      contents: "export * from './App.jsx'; export * from './Chart.jsx'; export * from './pages/AppointmentRow.jsx';",
      resolveDir: 'client/src',
    },
    bundle: true, format: 'esm', jsx: 'automatic', packages: 'external', outfile: fileURLToPath(bundleFile),
  });
  ui = await import(bundleFile.href);
});
after(() => fs.rmSync(bundleFile, { force: true })); // Delete the temporary file

// Draw a component with some props and return its HTML text
const html = (component, props) => renderToStaticMarkup(createElement(component, props));

test('protected pages respect roles', () => {
  assert.equal(ui.canOpen('admin', { role: 'patient' }), false); // A patient cannot open the dashboard
  assert.equal(ui.canOpen('slots', { role: 'doctor' }), true);
  assert.equal(ui.canOpen('appointments', null), false); // A visitor cannot open appointments
  assert.equal(ui.canOpen('doctors', null), true); // The doctors page is public
});

test('clickable chart marks the selected bar', () => {
  const out = html(ui.Chart, { title: 'T', rows: [{ label: 'a', value: 1 }], onSelect() {}, selected: 'a' });
  assert.match(out, /aria-pressed="true"/);
});

test('upcoming booking shows paid fee and a cancel button', () => {
  const booking = {
    id: 12, status: 'pending', passed: false, doctor: 'Dr. A', specialties: 'Cardiology',
    fee: 300, payment_method: 'cash', starts_at: '2027-01-01T10:00:00Z',
  };
  const out = html(ui.AppointmentRow, { a: booking, role: 'patient', reload() {} });
  assert.match(out, /Paid: <strong>300 EGP/);
  assert.match(out, /Upcoming/);
  assert.match(out, />Cancel</);
});
