from datetime import datetime

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.db.base import utcnow
from app.db.models import (
    Building,
    Guest,
    Reservation,
    Room,
    RoomScheduleBlock,
    RoomType,
)


ACTIVE_BLOCK_STATUSES = ("ACTIVE", "HELD", "CONFIRMED")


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

    def get_room_row(
        self,
        organization_id: str,
        room_id: str,
    ) -> tuple[Room, RoomType, Building] | None:
        row = self.db.execute(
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
                Room.id == room_id,
            )
        ).one_or_none()
        if row is None:
            return None
        return row[0], row[1], row[2]

    def get_block_row(
        self,
        organization_id: str,
        block_id: str,
    ) -> tuple[RoomScheduleBlock, Reservation | None] | None:
        row = self.db.execute(
            select(RoomScheduleBlock, Reservation)
            .outerjoin(
                Reservation,
                and_(
                    Reservation.room_schedule_block_id == RoomScheduleBlock.id,
                    Reservation.organization_id == organization_id,
                ),
            )
            .where(
                RoomScheduleBlock.id == block_id,
                RoomScheduleBlock.organization_id == organization_id,
            )
        ).one_or_none()
        if row is None:
            return None
        return row[0], row[1]

    def has_overlapping_active_block(
        self,
        organization_id: str,
        room_id: str,
        start_at: datetime,
        end_at: datetime,
        exclude_block_id: str | None = None,
    ) -> bool:
        statement = select(RoomScheduleBlock.id).where(
            RoomScheduleBlock.organization_id == organization_id,
            RoomScheduleBlock.room_id == room_id,
            RoomScheduleBlock.start_at < end_at,
            RoomScheduleBlock.end_at > start_at,
            RoomScheduleBlock.status.in_(ACTIVE_BLOCK_STATUSES),
            or_(
                RoomScheduleBlock.expires_at.is_(None),
                RoomScheduleBlock.expires_at > utcnow(),
            ),
        )
        if exclude_block_id:
            statement = statement.where(RoomScheduleBlock.id != exclude_block_id)
        return self.db.scalar(statement.limit(1)) is not None

    def add(self, entity: object) -> None:
        self.db.add(entity)

    def commit(self) -> None:
        self.db.commit()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
