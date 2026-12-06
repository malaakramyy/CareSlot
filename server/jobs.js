// Background job: remind patients of visits in the next 24 hours
import { query } from './db/pool.js';
import { notify } from './realtime.js';

export async function sendReminders() {
  // Find confirmed visits that start within 24 hours and were not reminded yet.
  // UPDATE ... RETURNING marks them as reminded in the same step,
  // so the same reminder is never sent twice
  const due = await query(
    `UPDATE appointments a SET reminded = TRUE FROM slots s
     WHERE s.id = a.slot_id AND a.status = 'confirmed' AND a.reminded = FALSE
       AND s.starts_at BETWEEN now() AND now() + interval '24 hours'
     RETURNING a.patient_id, s.starts_at`);
  // Send one notification per visit
  for (const row of due) {
    const when = new Date(row.starts_at).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' });
    await notify(row.patient_id, `Reminder: you have an appointment on ${when}`);
  }
  await query('DELETE FROM sessions WHERE expires_at < now()'); // Remove expired login sessions
  return due.length;
}

// Run the job now, and then again every 10 minutes
export function startJobs() {
  const run = () => sendReminders().catch((e) => console.error('Reminder job failed', e));
  run();
  setInterval(run, 10 * 60 * 1000);
}
