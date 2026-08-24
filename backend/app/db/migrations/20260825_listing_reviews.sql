CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS listing_review (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  building_id uuid NOT NULL REFERENCES building(id),
  room_type_id uuid NOT NULL REFERENCES room_types(id),
  status varchar(40) NOT NULL DEFAULT 'PENDING',
  risk_level varchar(20) NOT NULL DEFAULT 'LOW',
  submitted_by_user_id uuid NULL,
  reviewed_by_user_id uuid NULL,
  reviewer_note text NULL,
  checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_listing_review_status CHECK (
    status IN ('PENDING', 'IN_REVIEW', 'APPROVED', 'CHANGES_REQUESTED')
  ),
  CONSTRAINT ck_listing_review_risk_level CHECK (
    risk_level IN ('LOW', 'MEDIUM', 'HIGH')
  )
);

CREATE INDEX IF NOT EXISTS ix_listing_review_organization_id
  ON listing_review (organization_id);
CREATE INDEX IF NOT EXISTS ix_listing_review_building_id
  ON listing_review (building_id);
CREATE INDEX IF NOT EXISTS ix_listing_review_room_type_id
  ON listing_review (room_type_id);
CREATE INDEX IF NOT EXISTS ix_listing_review_status
  ON listing_review (status);
CREATE INDEX IF NOT EXISTS ix_listing_review_submitted_by_user_id
  ON listing_review (submitted_by_user_id);
CREATE INDEX IF NOT EXISTS ix_listing_review_reviewed_by_user_id
  ON listing_review (reviewed_by_user_id);
