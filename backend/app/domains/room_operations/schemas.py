from datetime import date, datetime

from pydantic import BaseModel, Field


class RoomOperationReservation(BaseModel):
    id: str
    guest_name: str
    status: str
    start_at: datetime
    end_at: datetime


class RoomOperationBlock(BaseModel):
    id: str
    block_type: str
    status: str
    start_at: datetime
    end_at: datetime
    expires_at: datetime | None
    reason: str | None
    reservation_id: str | None


class RoomScheduleBlockCreate(BaseModel):
    room_id: str
    start_date: date
    end_date: date
    block_type: str = "OWNER_BLOCK"
    reason: str | None = None


class RoomScheduleBlockCancelRequest(BaseModel):
    reason: str = "Cancelled by operator"


class RoomOperationRoom(BaseModel):
    id: str
    building_id: str
    building_name: str
    room_type_id: str
    room_number: str
    floor: str | None
    asset_status: str
    sales_enabled: bool
    room_type_name: str
    timezone: str
    reservations: list[RoomOperationReservation] = Field(default_factory=list)
    blocks: list[RoomOperationBlock] = Field(default_factory=list)


class RoomOperationsResponse(BaseModel):
    rooms: list[RoomOperationRoom] = Field(default_factory=list)
