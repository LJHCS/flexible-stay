BEGIN;

CREATE TABLE IF NOT EXISTS operation_record (
    id UUID PRIMARY KEY,
    building_id UUID NOT NULL REFERENCES building(id),
    kind VARCHAR(20) NOT NULL,
    payload JSON NOT NULL,
    version INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_operation_record_building_id
    ON operation_record (building_id);

COMMIT;
