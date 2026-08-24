from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import WorkspaceAccessDep, WorkspaceOperationAccessDep
from app.domains.room_operations.repository import RoomOperationsRepository
from app.domains.room_operations.schemas import (
    RoomOperationBlock,
    RoomOperationsResponse,
    RoomScheduleBlockCancelRequest,
    RoomScheduleBlockCreate,
)
from app.domains.room_operations.service import RoomOperationsService


router = APIRouter(tags=["room-operations"])
DbSession = Annotated[Session, Depends(get_db)]


def get_room_operations_service(db: DbSession) -> RoomOperationsService:
    return RoomOperationsService(RoomOperationsRepository(db))


RoomOperationsServiceDep = Annotated[
    RoomOperationsService,
    Depends(get_room_operations_service),
]


@router.get(
    "/admin/organizations/{organization_id}/room-operations",
    response_model=RoomOperationsResponse,
)
def list_room_operations(
    from_date: date,
    to_date: date,
    room_operations_service: RoomOperationsServiceDep,
    workspace_access: WorkspaceAccessDep,
    building_id: UUID | None = Query(default=None),
) -> RoomOperationsResponse:
    return room_operations_service.list_rooms(
        workspace_access.organization_id,
        from_date=from_date,
        to_date=to_date,
        building_id=str(building_id) if building_id is not None else None,
    )


@router.post(
    "/admin/organizations/{organization_id}/room-operations/blocks",
    response_model=RoomOperationBlock,
    status_code=status.HTTP_201_CREATED,
)
def create_room_schedule_block(
    payload: RoomScheduleBlockCreate,
    room_operations_service: RoomOperationsServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
) -> RoomOperationBlock:
    return room_operations_service.create_block(
        workspace_access.organization_id,
        payload,
    )


@router.post(
    "/admin/organizations/{organization_id}/room-operations/blocks/{block_id}/cancel",
    response_model=RoomOperationBlock,
)
def cancel_room_schedule_block(
    block_id: str,
    payload: RoomScheduleBlockCancelRequest,
    room_operations_service: RoomOperationsServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
) -> RoomOperationBlock:
    return room_operations_service.cancel_block(
        workspace_access.organization_id,
        block_id,
        payload,
    )
