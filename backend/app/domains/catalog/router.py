from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.catalog.repository import CatalogRepository
from app.domains.catalog.schemas import (
    BuildingCreate,
    BuildingRead,
    InitialCatalogCreate,
    InitialCatalogRead,
    RatePlanCreate,
    RatePlanRead,
    RoomCreate,
    RoomRead,
    RoomTypeCreate,
    RoomTypeRead,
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
    organization_id: str,
    payload: BuildingCreate,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.create_building(organization_id, payload)


@router.get(
    "/admin/organizations/{organization_id}/buildings",
    response_model=list[BuildingRead],
)
def list_buildings(organization_id: str, catalog_service: CatalogServiceDep):
    return catalog_service.list_buildings(organization_id)


@router.post(
    "/admin/organizations/{organization_id}/catalog/initial-setup",
    response_model=InitialCatalogRead,
    status_code=status.HTTP_201_CREATED,
)
def create_initial_catalog(
    organization_id: str,
    payload: InitialCatalogCreate,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.create_initial_catalog(organization_id, payload)


@router.post(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
    response_model=RoomTypeRead,
    status_code=status.HTTP_201_CREATED,
)
def create_room_type(
    organization_id: str,
    building_id: str,
    payload: RoomTypeCreate,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.create_room_type(organization_id, building_id, payload)


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
    response_model=list[RoomTypeRead],
)
def list_room_types(
    organization_id: str,
    building_id: str,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.list_room_types(organization_id, building_id)


@router.post(
    "/admin/organizations/{organization_id}/room-types/{room_type_id}/rate-plans",
    response_model=RatePlanRead,
    status_code=status.HTTP_201_CREATED,
)
def create_rate_plan(
    organization_id: str,
    room_type_id: str,
    payload: RatePlanCreate,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.create_rate_plan(organization_id, room_type_id, payload)


@router.post(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
)
def create_room(
    organization_id: str,
    building_id: str,
    payload: RoomCreate,
    catalog_service: CatalogServiceDep,
):
    return catalog_service.create_room(organization_id, building_id, payload)


@router.get(
    "/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
    response_model=list[RoomRead],
)
def list_rooms(organization_id: str, building_id: str, catalog_service: CatalogServiceDep):
    return catalog_service.list_rooms(organization_id, building_id)
