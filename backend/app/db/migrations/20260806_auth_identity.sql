BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320) NOT NULL,
  email_normalized varchar(320) NOT NULL,
  name varchar(200) NOT NULL,
  status varchar(40) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_user_status CHECK (status IN ('ACTIVE', 'DISABLED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email_normalized
  ON users (email_normalized);
CREATE INDEX IF NOT EXISTS ix_users_status ON users (status);

CREATE TABLE IF NOT EXISTS local_credentials (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  password_hash varchar(512) NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz NULL,
  password_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_failed_attempts_nonnegative CHECK (failed_attempts >= 0)
);

CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug varchar(120) NOT NULL,
  name varchar(200) NOT NULL,
  kind varchar(40) NOT NULL DEFAULT 'BUSINESS',
  status varchar(40) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_workspace_kind CHECK (kind IN ('PERSONAL', 'BUSINESS')),
  CONSTRAINT ck_workspace_status CHECK (
    status IN ('ACTIVE', 'PAUSED', 'ONBOARDING')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_workspaces_slug ON workspaces (slug);
CREATE INDEX IF NOT EXISTS ix_workspaces_status ON workspaces (status);

CREATE TABLE IF NOT EXISTS workspace_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role varchar(40) NOT NULL DEFAULT 'VIEWER',
  status varchar(40) NOT NULL DEFAULT 'ACTIVE',
  joined_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_workspace_membership UNIQUE (workspace_id, user_id),
  CONSTRAINT ck_workspace_membership_role CHECK (
    role IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'VIEWER')
  ),
  CONSTRAINT ck_workspace_membership_status CHECK (
    status IN ('ACTIVE', 'INVITED', 'SUSPENDED')
  )
);

-- Keep the migration safe for databases that briefly ran the earlier auth
-- draft before membership lifecycle state was introduced.
ALTER TABLE workspace_memberships
  ADD COLUMN IF NOT EXISTS status varchar(40);
UPDATE workspace_memberships SET status = 'ACTIVE' WHERE status IS NULL;
ALTER TABLE workspace_memberships
  ALTER COLUMN status SET DEFAULT 'ACTIVE',
  ALTER COLUMN status SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ck_workspace_membership_status'
  ) THEN
    ALTER TABLE workspace_memberships
      ADD CONSTRAINT ck_workspace_membership_status
      CHECK (status IN ('ACTIVE', 'INVITED', 'SUSPENDED'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS ix_workspace_memberships_workspace_id
  ON workspace_memberships (workspace_id);
CREATE INDEX IF NOT EXISTS ix_workspace_memberships_user_id
  ON workspace_memberships (user_id);
CREATE INDEX IF NOT EXISTS ix_workspace_memberships_status
  ON workspace_memberships (status);

CREATE TABLE IF NOT EXISTS platform_staff_roles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  role varchar(40) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_platform_staff_role CHECK (
    role IN ('SUPER_ADMIN', 'OPERATIONS', 'SUPPORT', 'REVIEWER')
  )
);

-- Preserve platform grants if the unreleased auth draft was applied locally.
-- Dynamic SQL keeps this migration valid when the legacy table never existed.
DO $$
BEGIN
  IF to_regclass('public.ops_access') IS NOT NULL THEN
    EXECUTE $migration$
      INSERT INTO platform_staff_roles (
        user_id,
        active,
        role,
        created_at,
        updated_at
      )
      SELECT user_id, active, role, created_at, updated_at
      FROM ops_access
      ON CONFLICT (user_id) DO UPDATE SET
        active = EXCLUDED.active,
        role = EXCLUDED.role,
        updated_at = EXCLUDED.updated_at
    $migration$;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS auth_refresh_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  portal varchar(20) NOT NULL,
  token_hash varchar(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  replaced_by_id uuid NULL REFERENCES auth_refresh_sessions(id) ON DELETE SET NULL,
  user_agent varchar(512) NULL,
  last_used_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_auth_refresh_session_portal CHECK (
    portal IN ('consumer', 'operator', 'ops')
  )
);

-- Backfill sessions from the earlier single-realm draft as consumer sessions;
-- callers must log in again before crossing into operator or ops APIs.
ALTER TABLE auth_refresh_sessions
  ADD COLUMN IF NOT EXISTS portal varchar(20);
UPDATE auth_refresh_sessions SET portal = 'consumer' WHERE portal IS NULL;
ALTER TABLE auth_refresh_sessions ALTER COLUMN portal SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ck_auth_refresh_session_portal'
  ) THEN
    ALTER TABLE auth_refresh_sessions
      ADD CONSTRAINT ck_auth_refresh_session_portal
      CHECK (portal IN ('consumer', 'operator', 'ops'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS ix_auth_refresh_sessions_family_id
  ON auth_refresh_sessions (family_id);
CREATE INDEX IF NOT EXISTS ix_auth_refresh_sessions_user_id
  ON auth_refresh_sessions (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_auth_refresh_sessions_token_hash
  ON auth_refresh_sessions (token_hash);
CREATE INDEX IF NOT EXISTS ix_auth_refresh_sessions_expires_at
  ON auth_refresh_sessions (expires_at);

CREATE TABLE IF NOT EXISTS user_policy_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  policy_type varchar(40) NOT NULL,
  policy_version varchar(80) NOT NULL,
  accepted boolean NOT NULL DEFAULT true,
  consented_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz NULL,
  CONSTRAINT uq_user_policy_consent_version
    UNIQUE (user_id, policy_type, policy_version),
  CONSTRAINT ck_user_policy_consent_type CHECK (
    policy_type IN ('TERMS', 'PRIVACY', 'MARKETING')
  )
);

CREATE INDEX IF NOT EXISTS ix_user_policy_consents_user_id
  ON user_policy_consents (user_id);

COMMIT;
