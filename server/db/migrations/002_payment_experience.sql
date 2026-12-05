-- Doctor experience (years) and the payment method chosen for each booking
ALTER TABLE doctors ADD COLUMN experience INT NOT NULL DEFAULT 1 CHECK (experience >= 0);
ALTER TABLE appointments ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash'
  CHECK (payment_method IN ('cash','card','wallet'));
