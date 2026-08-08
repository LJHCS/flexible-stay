from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import WorkspaceAccessDep
from app.domains.dashboard.repository import DashboardRepository
from app.domains.dashboard.schemas import DashboardOverview
from app.domains.dashboard.service import DashboardService


router = APIRouter(tags=["dashboard"])
DbSession = Annotated[Session, Depends(get_db)]


def get_dashboard_service(db: DbSession) -> DashboardService:
    return DashboardService(DashboardRepository(db))


DashboardServiceDep = Annotated[DashboardService, Depends(get_dashboard_service)]


@router.get(
    "/admin/organizations/{organization_id}/dashboard/overview",
    response_model=DashboardOverview,
)
def get_dashboard_overview(
    dashboard_service: DashboardServiceDep,
    workspace_access: WorkspaceAccessDep,
    building_id: UUID | None = Query(default=None),
    as_of: date | None = Query(default=None),
) -> DashboardOverview:
    return dashboard_service.overview(
        workspace_access.organization_id,
        building_id=str(building_id) if building_id is not None else None,
        as_of=as_of,
    )
