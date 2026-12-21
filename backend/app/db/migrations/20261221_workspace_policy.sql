CREATE TABLE IF NOT EXISTS workspace_policy (
    workspace_id UUID PRIMARY KEY REFERENCES workspaces(id),
    settings JSON NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
