from datetime import datetime

from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from app.db.models import (
    Building,
    Guest,
    Reservation,
    Room,
    RoomScheduleBlock,
    RoomType,
)


class RoomOperationsRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_buildings(
        self,
        organization_id: str,
        building_id: str | None = None,
    ) -> list[Building]:
        statement = select(Building).where(Building.organization_id == organization_id)
        if building_id:
            statement = statement.where(Building.id == building_id)
        return list(
            self.db.scalars(
                statement.order_by(Building.created_at.asc(), Building.id.asc())
            )
        )

    def list_room_rows(
        self,
        organization_id: str,
        building_ids: list[str],
    ) -> list[tuple[Room, RoomType, Building]]:
        if not building_ids:
            return []
        statement = (
            select(Room, RoomType, Building)
            .join(Building, Building.id == Room.building_id)
            .join(
                RoomType,
                and_(
                    RoomType.id == Room.room_type_id,
                    RoomType.building_id == Building.id,
                ),
            )
            .where(
                Building.organization_id == organization_id,
                Building.id.in_(building_ids),
            )
            .order_by(
                Building.created_at.asc(),
                Building.id.asc(),
                Room.room_number.asc(),
                Room.id.asc(),
            )
        )
        return list(self.db.execute(statement).all())

    def list_schedule_rows(
        self,
        organization_id: str,
        building_id: str,
        window_start: datetime,
        window_end: datetime,
    ) -> list[tuple[RoomScheduleBlock, Reservation | None, Guest | None]]:
        statement = (
            select(RoomScheduleBlock, Reservation, Guest)
            .join(Room, Room.id == RoomScheduleBlock.room_id)
            .join(Building, Building.id == Room.building_id)
            .join(
                RoomType,
                and_(
                    RoomType.id == Room.room_type_id,
                    RoomType.building_id == Building.id,
                ),
            )
            .outerjoin(
                Reservation,
                and_(
                    Reservation.room_schedule_block_id == RoomScheduleBlock.id,
                    Reservation.room_id == Room.id,
                    Reservation.organization_id == organization_id,
                ),
            )
            .outerjoin(
                Guest,
                and_(
                    Guest.id == Reservation.guest_id,
                    Guest.organization_id == organization_id,
                ),
            )
            .where(
                Building.organization_id == organization_id,
                Building.id == building_id,
                RoomScheduleBlock.organization_id == organization_id,
                RoomScheduleBlock.start_at < window_end,
                RoomScheduleBlock.end_at > window_start,
            )
            .order_by(
                RoomScheduleBlock.room_id.asc(),
                RoomScheduleBlock.start_at.asc(),
                RoomScheduleBlock.id.asc(),
                Reservation.id.asc(),
            )
        )
        return [
            (row[0], row[1], row[2])
            for row in self.db.execute(statement).all()
        ]
