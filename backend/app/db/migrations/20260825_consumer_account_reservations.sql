ALTER TABLE reservation
  ADD COLUMN IF NOT EXISTS consumer_user_id uuid NULL,
  ADD COLUMN IF NOT EXISTS guest_count integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS ix_reservation_consumer_user_id
  ON reservation (consumer_user_id);
