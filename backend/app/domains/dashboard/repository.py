from __future__ import annotations

from datetime import datetime

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.db.models import Building, Reservation, Room, RoomScheduleBlock


ACTIVE_BLOCK_STATUSES = ("ACTIVE", "HELD", "CONFIRMED")
ACTIVITY_RESERVATION_STATUSES = ("CONFIRMED", "CHECKED_IN", "CHECKED_OUT")


class DashboardRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_buildings(
        self,
        organization_id: str,
        building_id: str | None = None,
    ) -> list[Building]:
        statement = select(Building).where(Building.organization_id == organization_id)
        if building_id is not None:
            statement = statement.where(Building.id == building_id)
        return list(
            self.db.scalars(
                statement.order_by(Building.created_at.asc(), Building.id.asc())
            )
        )

    def list_rooms(self, building_ids: list[str]) -> list[Room]:
        if not building_ids:
            return []
        return list(
            self.db.scalars(
                select(Room)
                .where(Room.building_id.in_(building_ids))
                .order_by(Room.building_id.asc(), Room.room_number.asc(), Room.id.asc())
            )
        )

    def list_schedule_rows(
        self,
        organization_id: str,
        building_ids: list[str],
        window_start: datetime,
        window_end: datetime,
    ) -> list[tuple[RoomScheduleBlock, Reservation | None]]:
        if not building_ids:
            return []

        # end_at == window_start is intentionally included so a departure or
        # block-end event on the first dashboard day is still visible. The
        # service applies strict [start, end) semantics to inventory itself.
        statement = (
            select(RoomScheduleBlock, Reservation)
            .join(Room, Room.id == RoomScheduleBlock.room_id)
            .outerjoin(
                Reservation,
                and_(
                    Reservation.room_schedule_block_id == RoomScheduleBlock.id,
                    Reservation.organization_id == organization_id,
                ),
            )
            .where(
                RoomScheduleBlock.organization_id == organization_id,
                Room.building_id.in_(building_ids),
                or_(
                    RoomScheduleBlock.status.in_(ACTIVE_BLOCK_STATUSES),
                    Reservation.status.in_(ACTIVITY_RESERVATION_STATUSES),
                ),
                RoomScheduleBlock.start_at < window_end,
                RoomScheduleBlock.end_at >= window_start,
            )
            .order_by(
                RoomScheduleBlock.room_id.asc(),
                RoomScheduleBlock.start_at.asc(),
                RoomScheduleBlock.id.asc(),
            )
        )
        return [(row[0], row[1]) for row in self.db.execute(statement).all()]

    def list_current_occupied_room_ids(
        self,
        organization_id: str,
        building_ids: list[str],
    ) -> set[str]:
        if not building_ids:
            return set()
        return set(
            self.db.scalars(
                select(Reservation.room_id)
                .join(Room, Room.id == Reservation.room_id)
                .where(
                    Reservation.organization_id == organization_id,
                    Room.building_id.in_(building_ids),
                    or_(
                        Reservation.status == "CHECKED_IN",
                        and_(
                            Reservation.checked_in_at.is_not(None),
                            Reservation.checked_out_at.is_(None),
                        ),
                    ),
                )
            )
        )
