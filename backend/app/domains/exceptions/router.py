from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import WorkspaceOperationAccessDep
from app.domains.exceptions.repository import ExceptionRepository
from app.domains.exceptions.schemas import (
    ExceptionTaskRead,
    RefreshExceptionResponse,
    ResolveExceptionRequest,
)
from app.domains.exceptions.service import ExceptionQueueService

router = APIRouter(tags=["exceptions"])
DbSession = Annotated[Session, Depends(get_db)]


def get_exception_queue_service(db: DbSession) -> ExceptionQueueService:
    return ExceptionQueueService(ExceptionRepository(db))


ExceptionQueueServiceDep = Annotated[
    ExceptionQueueService,
    Depends(get_exception_queue_service),
]


@router.get(
    "/admin/organizations/{organization_id}/exceptions",
    response_model=list[ExceptionTaskRead],
)
def list_exceptions(
    exception_service: ExceptionQueueServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
    refresh: bool = Query(default=True),
):
    return exception_service.list_open(
        workspace_access.organization_id,
        refresh=refresh,
    )


@router.post(
    "/admin/organizations/{organization_id}/exceptions/refresh",
    response_model=RefreshExceptionResponse,
)
def refresh_exceptions(
    exception_service: ExceptionQueueServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
):
    return RefreshExceptionResponse(
        created_or_updated=exception_service.refresh(
            workspace_access.organization_id
        ),
    )


@router.post(
    "/admin/organizations/{organization_id}/exceptions/{exception_id}/resolve",
    response_model=ExceptionTaskRead,
)
def resolve_exception(
    exception_id: str,
    payload: ResolveExceptionRequest,
    exception_service: ExceptionQueueServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
):
    return exception_service.resolve(
        organization_id=workspace_access.organization_id,
        exception_id=exception_id,
        actor_user_id=workspace_access.user.id,
        resolution_note=payload.resolution_note,
    )
