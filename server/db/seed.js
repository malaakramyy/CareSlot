// Demo data (fake). WARNING: this deletes the old data!
import bcrypt from 'bcryptjs';
import { pool, query } from './pool.js';

// Safety: do not erase a real (production) database by mistake
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'yes') {
  throw new Error('Set ALLOW_SEED=yes to seed a production database (it deletes all data)');
}

// Delete the old data and restart the id numbers from 1
await query('TRUNCATE users, specialties RESTART IDENTITY CASCADE');
// All demo accounts use the same password
const hash = await bcrypt.hash('Password123', 10);

// Add one user and return the new id
async function addUser(name, email, role) {
  const [u] = await query(
    'INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id',
    [name, email, hash, role]);
  return u.id;
}

// The demo accounts: one admin and two patients (the doctors come below)
await addUser('Site Admin', 'admin@careslot.com', 'admin');
const patientId = await addUser('Patient 1', 'patient1@careslot.com', 'patient');
await addUser('Patient 2', 'patient2@careslot.com', 'patient');

// ADD A NEW SPECIALTY HERE (the first one gets id 1, the second id 2 ...)
const specialties = ['Cardiology', 'Dermatology', 'Pediatrics', 'Neurology'];
for (const name of specialties) await query('INSERT INTO specialties (name) VALUES ($1)', [name]);

// ADD A NEW DEMO DOCTOR HERE: [name, city, fee, years of experience, specialty ids]
const doctors = [
  ['Malak Ramy', 'Cairo', 400, 12, [1]], ['Rana Tamer', 'Giza', 300, 8, [2]],
  ['Rawan Mohamed', 'Cairo', 350, 6, [2]], ['Youssef Osama', 'Alexandria', 450, 10, [1]],
  ['Retaj Mahmoud', 'Giza', 250, 5, [3]], ['Steven Rafik', 'Cairo', 300, 7, [4]],
];

for (let i = 0; i < doctors.length; i++) {
  const [name, city, fee, experience, specialtyIds] = doctors[i];
  // The login email is the first name + @careslot.com, for example malak@careslot.com
  const email = `${name.split(' ')[0].toLowerCase()}@careslot.com`;
  const userId = await addUser(`Dr. ${name}`, email, 'doctor');
  const [d] = await query(
    'INSERT INTO doctors (user_id,city,fee,bio,experience) VALUES ($1,$2,$3,$4,$5) RETURNING id',
    [userId, city, fee, 'Specialist who takes time to listen to every patient. (Demo profile)', experience]);
  for (const s of specialtyIds) await query('INSERT INTO doctor_specialties VALUES ($1,$2)', [d.id, s]);

  // Free times for the next 14 days (hours are UTC = 09:00 to 15:00 in Cairo)
  for (let day = 1; day <= 14; day++) {
    for (const hour of [7, 8, 10, 12]) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + day);
      if (date.getUTCDay() === 5) continue; // Friday is a day off
      date.setUTCHours(hour, 0, 0, 0);
      await query('INSERT INTO slots (doctor_id,starts_at) VALUES ($1,$2)', [d.id, date.toISOString()]);
    }
  }
}

// A few bookings of the first doctor, so the dashboard has data
const statuses = ['pending', 'confirmed', 'completed', 'completed', 'cancelled'];
const slots = await query('SELECT id FROM slots WHERE doctor_id = 1 ORDER BY starts_at LIMIT 5');
for (let i = 0; i < slots.length; i++) {
  // Completed and cancelled visits belong to the past (we move them back 4 weeks, so the weekday stays the same)
  if (statuses[i] === 'completed' || statuses[i] === 'cancelled') {
    await query("UPDATE slots SET starts_at = starts_at - interval '28 days' WHERE id = $1", [slots[i].id]);
  }
  await query(
    'INSERT INTO appointments (slot_id,patient_id,reason,urgency,status,rating,payment_method) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [slots[i].id, patientId, 'Routine check-up (demo)', ['low', 'medium', 'high'][i % 3], statuses[i],
      statuses[i] === 'completed' ? 5 : null, ['cash', 'card', 'wallet'][i % 3]]);
  // A cancelled visit leaves its time free; all other visits keep it booked
  if (statuses[i] !== 'cancelled') await query('UPDATE slots SET is_booked = TRUE WHERE id = $1', [slots[i].id]);
}

console.log('Seed done. Password for all demo accounts: Password123');
await pool.end();
