from datetime import date

from fastapi import HTTPException, status

from app.db.models import Building, RateCalendarDay, RatePlan, Room, RoomType
from app.domains.catalog.repository import CatalogRepository
from app.domains.catalog.schemas import (
    BuildingCreate,
    BuildingUpdate,
    CatalogInventoryCreate,
    InitialCatalogCreate,
    InitialCatalogRead,
    RateCalendarDayUpsert,
    RatePlanCreate,
    RatePlanRead,
    RoomCreate,
    RoomTypeDetailRead,
    RoomTypeCreate,
    RoomTypeRead,
    RoomTypeUpdate,
    RoomUpdate,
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

    def update_building(
        self,
        organization_id: str,
        building_id: str,
        payload: BuildingUpdate,
    ) -> Building:
        building = self.get_building(organization_id, building_id)
        self._apply_updates(building, payload.model_dump(exclude_unset=True))
        self.repository.commit()
        self.repository.refresh(building)
        return building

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

    def get_room_type_detail(
        self,
        organization_id: str,
        building_id: str,
        room_type_id: str,
    ) -> RoomTypeDetailRead:
        room_type = self.get_room_type_in_building(
            organization_id,
            building_id,
            room_type_id,
        )
        return self._room_type_detail(room_type)

    def update_room_type(
        self,
        organization_id: str,
        building_id: str,
        room_type_id: str,
        payload: RoomTypeUpdate,
    ) -> RoomTypeDetailRead:
        room_type = self.get_room_type_in_building(
            organization_id,
            building_id,
            room_type_id,
        )
        self._apply_updates(room_type, payload.model_dump(exclude_unset=True))
        self.repository.commit()
        self.repository.refresh(room_type)
        return self._room_type_detail(room_type)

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

    def upsert_rate_calendar_day(
        self,
        organization_id: str,
        rate_plan_id: str,
        target_date: date,
        payload: RateCalendarDayUpsert,
    ) -> RateCalendarDay:
        rate_plan = self.repository.get_rate_plan(organization_id, rate_plan_id)
        if not rate_plan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rate plan not found")

        calendar_day = self.repository.get_rate_calendar_day(rate_plan.id, target_date)
        if calendar_day:
            self._apply_updates(calendar_day, payload.model_dump())
        else:
            calendar_day = self.repository.add_rate_calendar_day(
                rate_plan.id,
                target_date,
                payload,
            )
        self.repository.commit()
        self.repository.refresh(calendar_day)
        return calendar_day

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

    def get_room(self, organization_id: str, building_id: str, room_id: str) -> Room:
        self.get_building(organization_id, building_id)
        room = self.repository.get_room(organization_id, building_id, room_id)
        if not room:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
        return room

    def update_room(
        self,
        organization_id: str,
        building_id: str,
        room_id: str,
        payload: RoomUpdate,
    ) -> Room:
        room = self.get_room(organization_id, building_id, room_id)
        updates = payload.model_dump(exclude_unset=True)

        room_type_id = updates.get("room_type_id")
        if room_type_id is not None:
            room_type = self.get_room_type(organization_id, room_type_id)
            if room_type.building_id != building_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Room type does not belong to this building",
                )

        self._apply_updates(room, updates)
        self.repository.commit()
        self.repository.refresh(room)
        return room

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

        return self._save_inventory(organization_id, building_payload, payload)

    def append_inventory(
        self, organization_id: str, building_id: str, payload: CatalogInventoryCreate
    ) -> InitialCatalogRead:
        building = self.repository.lock_building(organization_id, building_id)
        if building is None:
            raise HTTPException(status_code=404, detail="Building not found")
        if sum(len(group.rooms) for group in payload.room_types) > 1000:
            raise HTTPException(status_code=422, detail="Maximum 1000 rooms per batch")
        seen = {
            r.room_number.strip().casefold() for r in self.repository.list_rooms(building_id)
        }
        for group in payload.room_types:
            if not group.rate_plan:
                raise HTTPException(status_code=422, detail="Rate plan is required")
            for room in group.rooms:
                number = room.room_number.strip().casefold()
                if not number or len(room.room_number.strip()) > 80:
                    raise HTTPException(status_code=422, detail="Invalid room number")
                if number in seen:
                    raise HTTPException(status_code=409, detail="Duplicate room number")
                seen.add(number)
                if room.is_published and (
                    room.status != "AVAILABLE" or group.rate_plan.status not in {"ACTIVE", "PUBLISHED"}
                ):
                    raise HTTPException(status_code=422, detail="Room cannot be published")
        return self._save_inventory(organization_id, building, payload)

    def _save_inventory(
        self,
        organization_id: str,
        target: BuildingCreate | Building,
        payload: CatalogInventoryCreate,
    ) -> InitialCatalogRead:
        try:
            if isinstance(target, BuildingCreate):
                building = self.repository.add_building(organization_id, target)
                self.repository.flush()
            else:
                building = target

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

    def get_room_type_in_building(
        self,
        organization_id: str,
        building_id: str,
        room_type_id: str,
    ) -> RoomType:
        self.get_building(organization_id, building_id)
        room_type = self.get_room_type(organization_id, room_type_id)
        if room_type.building_id != building_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
        return room_type

    def _room_type_detail(self, room_type: RoomType) -> RoomTypeDetailRead:
        room_type_data = RoomTypeRead.model_validate(room_type).model_dump()
        rate_plans = [
            RatePlanRead.model_validate(rate_plan)
            for rate_plan in self.repository.list_rate_plans(room_type.id)
        ]
        return RoomTypeDetailRead(**room_type_data, rate_plans=rate_plans)

    @staticmethod
    def _apply_updates(entity: object, updates: dict) -> None:
        for field_name, value in updates.items():
            setattr(entity, field_name, value)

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
