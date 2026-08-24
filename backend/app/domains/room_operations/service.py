from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException, status

from app.db.models import Building, RoomScheduleBlock
from app.domains.room_operations.repository import RoomOperationsRepository
from app.domains.room_operations.schemas import (
    RoomOperationBlock,
    RoomOperationReservation,
    RoomOperationRoom,
    RoomOperationsResponse,
    RoomScheduleBlockCancelRequest,
    RoomScheduleBlockCreate,
)


DEFAULT_TIMEZONE = "Asia/Seoul"


class RoomOperationsService:
    def __init__(self, repository: RoomOperationsRepository) -> None:
        self.repository = repository

    def list_rooms(
        self,
        organization_id: str,
        *,
        from_date: date,
        to_date: date,
        building_id: str | None = None,
    ) -> RoomOperationsResponse:
        if from_date >= to_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="from_date must be before to_date",
            )

        normalized_building_id = building_id or None
        buildings = self.repository.list_buildings(
            organization_id,
            normalized_building_id,
        )
        if normalized_building_id and not buildings:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Building not found",
            )

        building_by_id = {building.id: building for building in buildings}
        room_rows = self.repository.list_room_rows(
            organization_id,
            list(building_by_id),
        )
        room_items: dict[str, RoomOperationRoom] = {}
        for room, room_type, building in room_rows:
            room_items[room.id] = RoomOperationRoom(
                id=room.id,
                building_id=room.building_id,
                building_name=building.name,
                room_type_id=room.room_type_id,
                room_number=room.room_number,
                floor=room.floor,
                asset_status=room.status,
                sales_enabled=room.is_published,
                room_type_name=room_type.name,
                timezone=_valid_timezone_name(building.timezone),
            )

        reservation_ids_by_room: dict[str, set[str]] = {
            room_id: set() for room_id in room_items
        }
        block_ids_by_room: dict[str, set[str]] = {
            room_id: set() for room_id in room_items
        }
        for building in buildings:
            window_start, window_end = _utc_date_bounds(
                from_date,
                to_date,
                building,
            )
            for block, reservation, guest in self.repository.list_schedule_rows(
                organization_id,
                building.id,
                window_start,
                window_end,
            ):
                room_item = room_items.get(block.room_id)
                if room_item is None:
                    continue

                reservation_id = reservation.id if reservation is not None else None
                if block.id not in block_ids_by_room[block.room_id]:
                    block_ids_by_room[block.room_id].add(block.id)
                    room_item.blocks.append(
                        RoomOperationBlock(
                            id=block.id,
                            block_type=block.block_type,
                            status=block.status,
                            start_at=_as_utc(block.start_at),
                            end_at=_as_utc(block.end_at),
                            expires_at=(
                                _as_utc(block.expires_at)
                                if block.expires_at is not None
                                else None
                            ),
                            reason=block.reason,
                            reservation_id=reservation_id,
                        )
                    )

                if (
                    reservation is not None
                    and reservation.id not in reservation_ids_by_room[block.room_id]
                ):
                    reservation_ids_by_room[block.room_id].add(reservation.id)
                    room_item.reservations.append(
                        RoomOperationReservation(
                            id=reservation.id,
                            guest_name=guest.name if guest is not None else "",
                            status=reservation.status,
                            start_at=_as_utc(block.start_at),
                            end_at=_as_utc(block.end_at),
                        )
                    )

        return RoomOperationsResponse(rooms=list(room_items.values()))

    def create_block(
        self,
        organization_id: str,
        payload: RoomScheduleBlockCreate,
    ) -> RoomOperationBlock:
        if payload.start_date >= payload.end_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="start_date must be before end_date",
            )
        row = self.repository.get_room_row(organization_id, payload.room_id)
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
        _room, _room_type, building = row
        start_at, end_at = _utc_date_bounds(payload.start_date, payload.end_date, building)
        if self.repository.has_overlapping_active_block(
            organization_id,
            payload.room_id,
            start_at,
            end_at,
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Room already has an active block in this date range",
            )
        block = RoomScheduleBlock(
            organization_id=organization_id,
            room_id=payload.room_id,
            block_type=payload.block_type.upper(),
            start_at=start_at,
            end_at=end_at,
            status="ACTIVE",
            reason=payload.reason,
        )
        self.repository.add(block)
        self.repository.commit()
        self.repository.refresh(block)
        return self._block_read(block, reservation_id=None)

    def cancel_block(
        self,
        organization_id: str,
        block_id: str,
        payload: RoomScheduleBlockCancelRequest,
    ) -> RoomOperationBlock:
        row = self.repository.get_block_row(organization_id, block_id)
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Block not found")
        block, reservation = row
        if reservation is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Reservation blocks must be changed from the reservation API",
            )
        if block.status not in {"ACTIVE", "HELD", "CONFIRMED"}:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Block status is {block.status}",
            )
        block.status = "CANCELLED"
        block.reason = payload.reason
        self.repository.commit()
        self.repository.refresh(block)
        return self._block_read(block, reservation_id=None)

    @staticmethod
    def _block_read(
        block: RoomScheduleBlock,
        reservation_id: str | None,
    ) -> RoomOperationBlock:
        return RoomOperationBlock(
            id=block.id,
            block_type=block.block_type,
            status=block.status,
            start_at=_as_utc(block.start_at),
            end_at=_as_utc(block.end_at),
            expires_at=_as_utc(block.expires_at) if block.expires_at is not None else None,
            reason=block.reason,
            reservation_id=reservation_id,
        )


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _valid_timezone_name(value: str) -> str:
    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError):
        return DEFAULT_TIMEZONE
    return value


def _utc_date_bounds(
    from_date: date,
    to_date: date,
    building: Building,
) -> tuple[datetime, datetime]:
    local_timezone = ZoneInfo(_valid_timezone_name(building.timezone))
    local_start = datetime.combine(from_date, time.min, tzinfo=local_timezone)
    local_end = datetime.combine(to_date, time.min, tzinfo=local_timezone)
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)
