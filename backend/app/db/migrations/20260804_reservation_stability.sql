CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE reservation
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS ux_reservation_org_idempotency_key
  ON reservation (organization_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS exception_task (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  building_id uuid NULL,
  reservation_id uuid NULL,
  target_type varchar(100) NOT NULL,
  target_id uuid NOT NULL,
  exception_type varchar(120) NOT NULL,
  severity varchar(20) NOT NULL DEFAULT 'P2',
  status varchar(40) NOT NULL DEFAULT 'OPEN',
  title varchar(240) NOT NULL,
  description text NULL,
  sla_due_at timestamptz NULL,
  automated_actions jsonb NULL,
  action_payload jsonb NULL,
  resolved_at timestamptz NULL,
  resolved_by uuid NULL,
  resolution_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_exception_task_queue
  ON exception_task (organization_id, status, severity, sla_due_at);

CREATE UNIQUE INDEX IF NOT EXISTS ux_exception_task_open_target
  ON exception_task (organization_id, exception_type, target_type, target_id)
  WHERE status = 'OPEN';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'ex_room_schedule_block_no_active_overlap'
  ) THEN
    ALTER TABLE room_schedule_block
      ADD CONSTRAINT ex_room_schedule_block_no_active_overlap
      EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(start_at, end_at, '[)') WITH &&
      )
      WHERE (status IN ('ACTIVE', 'HELD', 'CONFIRMED'));
  END IF;
END
$$;
