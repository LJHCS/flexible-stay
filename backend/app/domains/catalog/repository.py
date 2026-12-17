from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import (
    Building,
    RateCalendarDay,
    RatePlan,
    RatePlanStayRule,
    Room,
    RoomType,
)
from app.domains.catalog.schemas import (
    BuildingCreate,
    RatePlanCreate,
    RoomCreate,
    RoomTypeCreate,
)


class CatalogRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add_building(self, organization_id: str, payload: BuildingCreate) -> Building:
        building = Building(organization_id=organization_id, **payload.model_dump())
        self.db.add(building)
        return building

    def list_buildings(self, organization_id: str) -> list[Building]:
        return list(
            self.db.scalars(
                select(Building)
                .where(Building.organization_id == organization_id)
                .order_by(Building.created_at.desc())
            )
        )

    def get_building(self, organization_id: str, building_id: str) -> Building | None:
        return self.db.scalar(
            select(Building).where(
                Building.id == building_id,
                Building.organization_id == organization_id,
            )
        )

    def lock_building(self, organization_id: str, building_id: str) -> Building | None:
        return self.db.scalar(
            select(Building)
            .where(Building.id == building_id, Building.organization_id == organization_id)
            .with_for_update()
        )

    def add_room_type(self, building_id: str, payload: RoomTypeCreate) -> RoomType:
        room_type = RoomType(
            building_id=building_id,
            **payload.model_dump(exclude={"rate_plan"}),
        )
        self.db.add(room_type)
        return room_type

    def list_room_types(self, building_id: str) -> list[RoomType]:
        return list(
            self.db.scalars(
                select(RoomType)
                .where(RoomType.building_id == building_id)
                .order_by(RoomType.created_at.desc())
            )
        )

    def get_room_type(self, organization_id: str, room_type_id: str) -> RoomType | None:
        return self.db.scalar(
            select(RoomType)
            .join(Building, Building.id == RoomType.building_id)
            .where(RoomType.id == room_type_id, Building.organization_id == organization_id)
        )

    def list_rate_plans(self, room_type_id: str) -> list[RatePlan]:
        return list(
            self.db.scalars(
                select(RatePlan)
                .where(RatePlan.room_type_id == room_type_id)
                .order_by(RatePlan.created_at.desc(), RatePlan.id.asc())
            )
        )

    def get_rate_plan(self, organization_id: str, rate_plan_id: str) -> RatePlan | None:
        return self.db.scalar(
            select(RatePlan)
            .join(RoomType, RoomType.id == RatePlan.room_type_id)
            .join(Building, Building.id == RoomType.building_id)
            .where(
                RatePlan.id == rate_plan_id,
                Building.organization_id == organization_id,
            )
        )

    def get_rate_calendar_day(
        self,
        rate_plan_id: str,
        target_date,
    ) -> RateCalendarDay | None:
        return self.db.scalar(
            select(RateCalendarDay).where(
                RateCalendarDay.rate_plan_id == rate_plan_id,
                RateCalendarDay.date == target_date,
            )
        )

    def add_rate_calendar_day(
        self,
        rate_plan_id: str,
        target_date,
        payload,
    ) -> RateCalendarDay:
        calendar_day = RateCalendarDay(
            rate_plan_id=rate_plan_id,
            date=target_date,
            **payload.model_dump(),
        )
        self.db.add(calendar_day)
        return calendar_day

    def add_rate_plan(self, room_type_id: str, payload: RatePlanCreate) -> RatePlan:
        rate_plan = RatePlan(
            room_type_id=room_type_id,
            **payload.model_dump(exclude={"stay_rules"}),
        )
        self.db.add(rate_plan)
        self.db.flush()

        for rule_payload in payload.stay_rules:
            self.db.add(
                RatePlanStayRule(
                    rate_plan_id=rate_plan.id,
                    **rule_payload.model_dump(),
                )
            )
        return rate_plan

    def add_room(self, building_id: str, payload: RoomCreate) -> Room:
        room = Room(building_id=building_id, **payload.model_dump())
        self.db.add(room)
        return room

    def list_rooms(self, building_id: str) -> list[Room]:
        return list(
            self.db.scalars(
                select(Room)
                .where(Room.building_id == building_id)
                .order_by(Room.room_number.asc())
            )
        )

    def get_room(
        self,
        organization_id: str,
        building_id: str,
        room_id: str,
    ) -> Room | None:
        return self.db.scalar(
            select(Room)
            .join(Building, Building.id == Room.building_id)
            .where(
                Room.id == room_id,
                Room.building_id == building_id,
                Building.organization_id == organization_id,
            )
        )

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
