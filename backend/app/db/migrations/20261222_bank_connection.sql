CREATE TABLE IF NOT EXISTS bank_preference (
    building_id UUID REFERENCES building(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    alias VARCHAR(48) NOT NULL,
    days INTEGER NOT NULL,
    PRIMARY KEY (building_id, user_id)
);

CREATE TABLE IF NOT EXISTS bank_approval (
    id VARCHAR(64) NOT NULL,
    building_id UUID NOT NULL,
    user_id UUID NOT NULL,
    alias VARCHAR(48) NOT NULL,
    days INTEGER NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    sealed TEXT,
    PRIMARY KEY (id),
    FOREIGN KEY(building_id) REFERENCES building (id),
    FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE INDEX IF NOT EXISTS ix_bank_approval_expires_at ON bank_approval (expires_at);

CREATE TABLE IF NOT EXISTS bank_connection (
    id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    building_id UUID NOT NULL,
    user_id UUID NOT NULL,
    fingerprint VARCHAR(64) NOT NULL,
    alias VARCHAR(48) NOT NULL,
    alias_key VARCHAR(96) NOT NULL,
    label VARCHAR(120) NOT NULL,
    sealed TEXT,
    balance BIGINT,
    start_date DATE NOT NULL,
    synced_at TIMESTAMP WITH TIME ZONE,
    next_sync TIMESTAMP WITH TIME ZONE,
    problem VARCHAR(32),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (id),
    UNIQUE (workspace_id, alias_key),
    FOREIGN KEY(workspace_id) REFERENCES workspaces (id),
    FOREIGN KEY(building_id) REFERENCES building (id),
    FOREIGN KEY(user_id) REFERENCES users (id),
    UNIQUE (fingerprint)
);

CREATE INDEX IF NOT EXISTS ix_bank_connection_next_sync ON bank_connection (next_sync);
