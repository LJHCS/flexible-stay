from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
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
    organization_id: str,
    exception_service: ExceptionQueueServiceDep,
    refresh: bool = Query(default=True),
):
    return exception_service.list_open(organization_id, refresh=refresh)


@router.post(
    "/admin/organizations/{organization_id}/exceptions/refresh",
    response_model=RefreshExceptionResponse,
)
def refresh_exceptions(
    organization_id: str,
    exception_service: ExceptionQueueServiceDep,
):
    return RefreshExceptionResponse(
        created_or_updated=exception_service.refresh(organization_id),
    )


@router.post(
    "/admin/organizations/{organization_id}/exceptions/{exception_id}/resolve",
    response_model=ExceptionTaskRead,
)
def resolve_exception(
    organization_id: str,
    exception_id: str,
    payload: ResolveExceptionRequest,
    exception_service: ExceptionQueueServiceDep,
):
    return exception_service.resolve(
        organization_id=organization_id,
        exception_id=exception_id,
        actor_user_id=payload.actor_user_id,
        resolution_note=payload.resolution_note,
    )
