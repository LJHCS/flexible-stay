from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class ExceptionTaskRead(BaseModel):
    id: str
    organization_id: str
    building_id: str | None
    reservation_id: str | None
    target_type: str
    target_id: str
    exception_type: str
    severity: str
    status: str
    title: str
    description: str | None
    sla_due_at: datetime | None
    automated_actions: list[dict[str, Any]] | None
    action_payload: dict[str, Any] | None
    resolved_at: datetime | None
    resolved_by: str | None
    resolution_note: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ResolveExceptionRequest(BaseModel):
    actor_user_id: str | None = None
    resolution_note: str | None = None


class RefreshExceptionResponse(BaseModel):
    created_or_updated: int
