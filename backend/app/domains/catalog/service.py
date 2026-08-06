from fastapi import HTTPException, status

from app.db.models import Building, RatePlan, Room, RoomType
from app.domains.catalog.repository import CatalogRepository
from app.domains.catalog.schemas import (
    BuildingCreate,
    InitialCatalogCreate,
    InitialCatalogRead,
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

    def create_initial_catalog(
        self,
        organization_id: str,
        payload: InitialCatalogCreate,
    ) -> InitialCatalogRead:
        self._validate_initial_catalog_room_numbers(payload)
        building_payload = BuildingCreate(
            name=payload.building.name,
            address=payload.building.address,
            timezone=payload.building.timezone,
            overview=payload.building.overview,
            neighborhood=payload.building.region,
            location={"region": payload.building.region},
            status=payload.building.status,
            precautions=payload.building.precautions,
        )

        try:
            building = self.repository.add_building(organization_id, building_payload)
            self.repository.flush()

            room_types: list[RoomType] = []
            rooms: list[Room] = []
            for room_type_payload in payload.room_types:
                room_type = self.repository.add_room_type(
                    building.id,
                    RoomTypeCreate(
                        **room_type_payload.model_dump(exclude={"rooms"}),
                    ),
                )
                self.repository.flush()
                room_types.append(room_type)

                if room_type_payload.rate_plan:
                    self.repository.add_rate_plan(room_type.id, room_type_payload.rate_plan)

                for room_payload in room_type_payload.rooms:
                    room = self.repository.add_room(
                        building.id,
                        RoomCreate(
                            room_type_id=room_type.id,
                            room_number=room_payload.room_number.strip(),
                            floor=room_payload.floor.strip() if room_payload.floor else None,
                            status=room_payload.status,
                            is_published=room_payload.is_published,
                            floor_information=room_payload.floor_information,
                        ),
                    )
                    rooms.append(room)

            self.repository.commit()
        except Exception:
            self.repository.rollback()
            raise

        self.repository.refresh(building)
        for room_type in room_types:
            self.repository.refresh(room_type)
        for room in rooms:
            self.repository.refresh(room)

        return InitialCatalogRead(
            building=building,
            room_types=room_types,
            rooms=rooms,
            room_count=len(rooms),
        )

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

    def _validate_initial_catalog_room_numbers(self, payload: InitialCatalogCreate) -> None:
        seen: set[str] = set()
        duplicates: set[str] = set()

        for room_type in payload.room_types:
            for room in room_type.rooms:
                normalized_number = room.room_number.strip()
                if not normalized_number:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Room number is required",
                    )
                room_key = f"{room.floor or ''}:{normalized_number}"
                if room_key in seen:
                    duplicates.add(normalized_number)
                seen.add(room_key)

        if duplicates:
            duplicate_list = ", ".join(sorted(duplicates))
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Duplicate room numbers in initial catalog: {duplicate_list}",
            )
