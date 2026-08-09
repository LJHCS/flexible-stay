from datetime import datetime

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
