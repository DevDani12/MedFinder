-- MedFinder: reservation & payment feature (non-destructive migration)
BEGIN;

-- inventory: track reserved quantity (available = stock_quantity - reserved_quantity)
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER NOT NULL DEFAULT 0;

-- reservations: new fields
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS reservation_code TEXT;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS unit_price DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS total_amount DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'PAY_AT_PHARMACY';
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS reservation_status TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP(3) NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + INTERVAL '2 hours');
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- backfill unique reservation codes for existing rows
UPDATE reservations SET reservation_code = 'MED-' || to_char(created_at, 'YYYY') || '-' || upper(substr(md5(id::text || created_at::text), 1, 6)) WHERE reservation_code IS NULL OR reservation_code = '';

ALTER TABLE reservations ALTER COLUMN reservation_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reservations_reservation_code_key ON reservations(reservation_code);

-- indexes
CREATE INDEX IF NOT EXISTS reservations_patient_phone_idx ON reservations(patient_phone);
CREATE INDEX IF NOT EXISTS reservations_pharmacy_status_idx ON reservations(pharmacy_id, reservation_status);
CREATE INDEX IF NOT EXISTS reservations_expires_at_idx ON reservations(expires_at);

-- payments table
CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    reservation_id INTEGER NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE RESTRICT,
    patient_phone TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL,
    method TEXT NOT NULL,
    provider TEXT,
    provider_reference TEXT,
    provider_status TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS payments_status_idx ON payments(status);

COMMIT;
