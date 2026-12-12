-- ============================================================
-- CareSlot database file (PostgreSQL)
-- Contains: all 9 tables + indexes + sample data (not hard-coded in the website,
-- the website reads everything from these tables).
-- How to load it:
--   createdb careslot
--   psql -d careslot -f database/careslot_database.sql
-- All demo accounts use the password: Password123
-- ============================================================

DROP SCHEMA public CASCADE;
CREATE SCHEMA public;

-- ---------------- TABLES AND INDEXES ----------------
-- All project tables (9 tables)

-- Users: admin, doctor, or patient
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','doctor','patient'))
);

-- Login sessions
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Extra doctor information (one-to-one with users)
CREATE TABLE doctors (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  fee INT NOT NULL CHECK (fee >= 0)
);

CREATE TABLE specialties (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

-- Many-to-many relation between doctors and specialties
CREATE TABLE doctor_specialties (
  doctor_id INT REFERENCES doctors(id) ON DELETE CASCADE,
  specialty_id INT REFERENCES specialties(id) ON DELETE CASCADE,
  PRIMARY KEY (doctor_id, specialty_id)
);

-- Available times of each doctor
CREATE TABLE slots (
  id SERIAL PRIMARY KEY,
  doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  is_booked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (doctor_id, starts_at)
);

-- Bookings
CREATE TABLE appointments (
  id SERIAL PRIMARY KEY,
  slot_id INT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
  patient_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('low','medium','high')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','rejected','cancelled','completed')),
  rating INT CHECK (rating BETWEEN 1 AND 5),
  reminded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Uploaded reports and test results
CREATE TABLE medical_files (
  id SERIAL PRIMARY KEY,
  appointment_id INT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  url TEXT,
  data TEXT
);

CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes on the columns we search often
CREATE INDEX idx_slots_doctor ON slots (doctor_id, starts_at);
CREATE INDEX idx_appt_patient ON appointments (patient_id);
CREATE INDEX idx_appt_status ON appointments (status);
CREATE INDEX idx_notif_user ON notifications (user_id, is_read);
-- One slot can have only one active booking
CREATE UNIQUE INDEX one_active_booking ON appointments (slot_id)
  WHERE status IN ('pending','confirmed','completed');

-- Doctor experience (years) and the payment method chosen for each booking
ALTER TABLE doctors ADD COLUMN experience INT NOT NULL DEFAULT 1 CHECK (experience >= 0);
ALTER TABLE appointments ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash'
  CHECK (payment_method IN ('cash','card','wallet'));


-- The app's migration list (so `npm run migrate` will not run these files again)
CREATE TABLE migrations (name TEXT PRIMARY KEY);
INSERT INTO migrations (name) VALUES ('001_init.sql'), ('002_payment_experience.sql');

-- ---------------- SAMPLE DATA ----------------
-- Users: 1 admin, 2 patients, 5 doctors (same password for all: Password123)
INSERT INTO users (name, email, password_hash, role) VALUES
 ('Site Admin',        'admin@careslot.com',    '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'admin'),
 ('Patient 1',         'patient1@careslot.com', '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'patient'),
 ('Patient 2',         'patient2@careslot.com', '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'patient'),
 ('Dr. Malak Ramy',    'malak@careslot.com',    '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'doctor'),
 ('Dr. Rana Tamer',    'rana@careslot.com',     '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'doctor'),
 ('Dr. Rawan Mohamed', 'rawan@careslot.com',    '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'doctor'),
 ('Dr. Youssef Osama', 'youssef@careslot.com',  '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'doctor'),
 ('Dr. Retaj Mahmoud', 'retaj@careslot.com',    '$2b$10$CareSlotDemoSaltABCDEuMCGkaLKcqehmqmtq.oDixsZ8s3fXAA6', 'doctor');

INSERT INTO specialties (name) VALUES ('Cardiology'), ('Dermatology'), ('Pediatrics');

-- Doctors: user_id 4..8
INSERT INTO doctors (user_id, city, fee, bio, experience) VALUES
 (4, 'Cairo',      400, 'Specialist who takes time to listen to every patient. (Demo profile)', 12),
 (5, 'Giza',       300, 'Specialist who takes time to listen to every patient. (Demo profile)', 8),
 (6, 'Cairo',      350, 'Specialist who takes time to listen to every patient. (Demo profile)', 6),
 (7, 'Alexandria', 450, 'Specialist who takes time to listen to every patient. (Demo profile)', 10),
 (8, 'Giza',       250, 'Specialist who takes time to listen to every patient. (Demo profile)', 5);

-- Many-to-many: Malak + Youssef = Cardiology, Rana + Rawan = Dermatology, Retaj = Pediatrics
INSERT INTO doctor_specialties (doctor_id, specialty_id) VALUES (1,1), (2,2), (3,2), (4,1), (5,3);

-- Free times for the next 14 days (09:00, 10:00, 12:00, 14:00 Cairo time); Friday is a day off
INSERT INTO slots (doctor_id, starts_at)
SELECT d.id, (date_trunc('day', now()) + (n || ' days')::interval + (h || ' hours')::interval)
FROM doctors d
CROSS JOIN generate_series(1, 14) AS n
CROSS JOIN (VALUES (7), (8), (10), (12)) AS t(h)
WHERE extract(dow FROM date_trunc('day', now()) + (n || ' days')::interval) <> 5;

-- A few bookings of the first doctor (Patient 1) so the admin dashboard has data
INSERT INTO appointments (slot_id, patient_id, reason, urgency, status, rating, payment_method)
SELECT s.id, 2, 'Routine check-up (demo)',
       (ARRAY['low','medium','high'])[((s.r - 1) % 3) + 1],
       (ARRAY['pending','confirmed','completed','completed','cancelled'])[s.r],
       CASE WHEN s.r IN (3, 4) THEN 5 END,
       (ARRAY['cash','card','wallet'])[((s.r - 1) % 3) + 1]
FROM (SELECT id, row_number() OVER (ORDER BY starts_at) AS r FROM slots WHERE doctor_id = 1) s
WHERE s.r <= 5;

-- Completed and cancelled visits belong to the past: move their times 4 weeks back
UPDATE slots SET starts_at = starts_at - interval '28 days'
WHERE id IN (SELECT slot_id FROM appointments WHERE status IN ('completed', 'cancelled'));

-- Booked slots stay booked, the cancelled one becomes free again
UPDATE slots SET is_booked = TRUE
WHERE id IN (SELECT slot_id FROM appointments WHERE status <> 'cancelled');
