from fastapi import HTTPException, status

from app.db.models import Building, RatePlan, Room, RoomType
from app.domains.catalog.repository import CatalogRepository
from app.domains.catalog.schemas import (
    BuildingCreate,
    RatePlanCreate,
    RoomCreate,
    RoomTypeCreate,
)


class CatalogService:
    def __init__(self, repository: CatalogRepository) -> None:
        self.repository = repository

    def create_building(self, organization_id: str, payload: BuildingCreate) -> Building:
        building = self.repository.add_building(organization_id, payload)
        self.repository.commit()
        self.repository.refresh(building)
        return building

    def list_buildings(self, organization_id: str) -> list[Building]:
        return self.repository.list_buildings(organization_id)

    def create_room_type(
        self,
        organization_id: str,
        building_id: str,
        payload: RoomTypeCreate,
    ) -> RoomType:
        self.get_building(organization_id, building_id)
        room_type = self.repository.add_room_type(building_id, payload)
        self.repository.flush()

        if payload.rate_plan:
            self.repository.add_rate_plan(room_type.id, payload.rate_plan)

        self.repository.commit()
        self.repository.refresh(room_type)
        return room_type

    def list_room_types(self, organization_id: str, building_id: str) -> list[RoomType]:
        self.get_building(organization_id, building_id)
        return self.repository.list_room_types(building_id)

    def create_rate_plan(
        self,
        organization_id: str,
        room_type_id: str,
        payload: RatePlanCreate,
    ) -> RatePlan:
        room_type = self.get_room_type(organization_id, room_type_id)
        rate_plan = self.repository.add_rate_plan(room_type.id, payload)
        self.repository.commit()
        self.repository.refresh(rate_plan)
        return rate_plan

    def create_room(
        self,
        organization_id: str,
        building_id: str,
        payload: RoomCreate,
    ) -> Room:
        self.get_building(organization_id, building_id)
        room_type = self.get_room_type(organization_id, payload.room_type_id)
        if room_type.building_id != building_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Room type does not belong to this building",
            )

        room = self.repository.add_room(building_id, payload)
        self.repository.commit()
        self.repository.refresh(room)
        return room

    def list_rooms(self, organization_id: str, building_id: str) -> list[Room]:
        self.get_building(organization_id, building_id)
        return self.repository.list_rooms(building_id)

    def get_building(self, organization_id: str, building_id: str) -> Building:
        building = self.repository.get_building(organization_id, building_id)
        if not building:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Building not found")
        return building

    def get_room_type(self, organization_id: str, room_type_id: str) -> RoomType:
        room_type = self.repository.get_room_type(organization_id, room_type_id)
        if not room_type:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
        return room_type
