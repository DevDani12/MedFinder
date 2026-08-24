-- MedFinder: pharmacy message + admin payment approval (non-destructive migration)
BEGIN;

-- reservations: customer message for the pharmacy
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS customer_message TEXT;

-- payments: admin approval audit fields
ALTER TABLE payments ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS approved_by TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP(3);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS rejected_by TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP(3);

-- index for the admin payment review queue
CREATE INDEX IF NOT EXISTS payments_status_created_idx ON payments(status, created_at);

COMMIT;