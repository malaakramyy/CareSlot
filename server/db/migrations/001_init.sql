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
