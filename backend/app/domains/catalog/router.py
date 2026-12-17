from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import (
    WorkspaceAccessDep,
    WorkspaceManagementAccessDep,
)
from app.domains.catalog.repository import CatalogRepository
from app.domains.catalog.schemas import (
    BuildingCreate,
    BuildingRead,
    BuildingUpdate,
    CatalogInventoryCreate,
    InitialCatalogCreate,
    InitialCatalogRead,
    RateCalendarDayRead,
    RateCalendarDayUpsert,
    RatePlanCreate,
    RatePlanRead,
    RoomCreate,
    RoomRead,
    RoomTypeDetailRead,
    RoomTypeCreate,
    RoomTypeRead,
    RoomTypeUpdate,
    RoomUpdate,
)
from app.domains.catalog.service import CatalogService

router = APIRouter(tags=["catalog"])
DbSession = Annotated[Session, Depends(get_db)]


def get_catalog_service(db: DbSession) -> CatalogService:
    return CatalogService(CatalogRepository(db))


CatalogServiceDep = Annotated[CatalogService, Depends(get_catalog_service)]


@router.post(
    "/admin/organizations/{organization_id}/buildings",
    response_model=BuildingRead,
    status_code=status.HTTP_201_CREATED,
)
def create_building(
    payload: BuildingCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.create_building(workspace_access.organization_id, payload)


@router.get(
    "/admin/organizations/{organization_id}/buildings",
    response_model=list[BuildingRead],
)
def list_buildings(
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.list_buildings(workspace_access.organization_id)


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}",
    response_model=BuildingRead,
)
def get_building(
    building_id: str,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.get_building(workspace_access.organization_id, building_id)


@router.patch(
    "/admin/organizations/{organization_id}/buildings/{building_id}",
    response_model=BuildingRead,
)
def update_building(
    building_id: str,
    payload: BuildingUpdate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.update_building(
        workspace_access.organization_id,
        building_id,
        payload,
    )


@router.post(
    "/admin/organizations/{organization_id}/catalog/initial-setup",
    response_model=InitialCatalogRead,
    status_code=status.HTTP_201_CREATED,
)
def create_initial_catalog(
    payload: InitialCatalogCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.create_initial_catalog(
        workspace_access.organization_id,
        payload,
    )


@router.post(
    "/admin/organizations/{organization_id}/buildings/{building_id}/inventory",
    response_model=InitialCatalogRead,
    status_code=status.HTTP_201_CREATED,
)
def append_inventory(
    building_id: str,
    payload: CatalogInventoryCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.append_inventory(
        workspace_access.organization_id, building_id, payload
    )


@router.post(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
    response_model=RoomTypeRead,
    status_code=status.HTTP_201_CREATED,
)
def create_room_type(
    building_id: str,
    payload: RoomTypeCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.create_room_type(
        workspace_access.organization_id,
        building_id,
        payload,
    )


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
    response_model=list[RoomTypeRead],
)
def list_room_types(
    building_id: str,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.list_room_types(
        workspace_access.organization_id,
        building_id,
    )


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types/{room_type_id}",
    response_model=RoomTypeDetailRead,
)
def get_room_type(
    building_id: str,
    room_type_id: str,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.get_room_type_detail(
        workspace_access.organization_id,
        building_id,
        room_type_id,
    )


@router.patch(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types/{room_type_id}",
    response_model=RoomTypeDetailRead,
)
def update_room_type(
    building_id: str,
    room_type_id: str,
    payload: RoomTypeUpdate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.update_room_type(
        workspace_access.organization_id,
        building_id,
        room_type_id,
        payload,
    )


@router.post(
    "/admin/organizations/{organization_id}/room-types/{room_type_id}/rate-plans",
    response_model=RatePlanRead,
    status_code=status.HTTP_201_CREATED,
)
def create_rate_plan(
    room_type_id: str,
    payload: RatePlanCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.create_rate_plan(
        workspace_access.organization_id,
        room_type_id,
        payload,
    )


@router.put(
    "/admin/organizations/{organization_id}/rate-plans/{rate_plan_id}/calendar-days/{target_date}",
    response_model=RateCalendarDayRead,
)
def upsert_rate_calendar_day(
    rate_plan_id: str,
    target_date: date,
    payload: RateCalendarDayUpsert,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.upsert_rate_calendar_day(
        workspace_access.organization_id,
        rate_plan_id,
        target_date,
        payload,
    )


@router.post(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
)
def create_room(
    building_id: str,
    payload: RoomCreate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.create_room(
        workspace_access.organization_id,
        building_id,
        payload,
    )


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
    response_model=list[RoomRead],
)
def list_rooms(
    building_id: str,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.list_rooms(
        workspace_access.organization_id,
        building_id,
    )


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms/{room_id}",
    response_model=RoomRead,
)
def get_room(
    building_id: str,
    room_id: str,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceAccessDep,
):
    return catalog_service.get_room(
        workspace_access.organization_id,
        building_id,
        room_id,
    )


@router.patch(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms/{room_id}",
    response_model=RoomRead,
)
def update_room(
    building_id: str,
    room_id: str,
    payload: RoomUpdate,
    catalog_service: CatalogServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
):
    return catalog_service.update_room(
        workspace_access.organization_id,
        building_id,
        room_id,
        payload,
    )
