ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS business_number varchar(80) NULL,
  ADD COLUMN IF NOT EXISTS contact_name varchar(200) NULL,
  ADD COLUMN IF NOT EXISTS contact_phone varchar(80) NULL,
  ADD COLUMN IF NOT EXISTS contact_email varchar(320) NULL,
  ADD COLUMN IF NOT EXISTS notification_preferences jsonb NULL;
