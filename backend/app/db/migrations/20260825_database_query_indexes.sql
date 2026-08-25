CREATE INDEX IF NOT EXISTS ix_reservation_org_status_booked_at
  ON reservation (organization_id, status, booked_at DESC);

CREATE INDEX IF NOT EXISTS ix_reservation_consumer_booked_at
  ON reservation (consumer_user_id, booked_at DESC)
  WHERE consumer_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_room_schedule_block_org_room_status_range
  ON room_schedule_block (organization_id, room_id, status, start_at, end_at);

CREATE INDEX IF NOT EXISTS ix_listing_review_org_room_type_status_submitted_at
  ON listing_review (organization_id, room_type_id, status, submitted_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_rate_calendar_day_rate_plan_date'
  ) THEN
    ALTER TABLE rate_calendar_day
      ADD CONSTRAINT uq_rate_calendar_day_rate_plan_date
      UNIQUE (rate_plan_id, date);
  END IF;
END $$;
