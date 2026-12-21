from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class GuestCreate(BaseModel):
    name: str
    email: str | None = None
    phone: str | None = None
    nationality: str | None = None
    date_of_birth: date | None = None


class MoneyBreakdown(BaseModel):
    nights: int
    rent_amount: Decimal
    discount_amount: Decimal
    management_fee_amount: Decimal
    utility_amount: Decimal
    cleaning_fee_amount: Decimal
    additional_fee_amount: Decimal
    tax_amount: Decimal
    deposit_amount: Decimal
    accommodation_total_amount: Decimal
    total_charge_amount: Decimal
    currency: str = "KRW"


class AvailabilityRoom(BaseModel):
    room_id: str
    room_number: str
    floor: str | None


class AvailabilityItem(BaseModel):
    neighborhood: str | None = None
    overview: str | None = None
    overview_image: str | None = None
    area: float | None = None
    check_in_time: str | None = None
    check_out_time: str | None = None
    building_id: str
    building_name: str
    room_type_id: str
    room_type_name: str
    capacity: int
    available_room_count: int
    rooms: list[AvailabilityRoom]
    rate_plan_id: str | None
    quote: MoneyBreakdown | None


class AvailabilityResponse(BaseModel):
    organization_id: str
    check_in_date: date
    check_out_date: date
    guests: int
    results: list[AvailabilityItem]


class ReservationRequestCreate(BaseModel):
    organization_id: str
    room_type_id: str
    check_in_date: date
    check_out_date: date
    guests: int = Field(default=1, ge=1)
    guest: GuestCreate
    rate_plan_id: str | None = None
    source: str = "FLEXIBLE_STAY_MARKETPLACE"
    external_reservation_id: str | None = None
    idempotency_key: str | None = Field(default=None, max_length=160)
    message: str | None = None


class ReservationRead(BaseModel):
    id: str
    organization_id: str
    consumer_user_id: str | None
    room_id: str
    guest_id: str
    rate_plan_id: str
    room_schedule_block_id: str | None
    source: str
    external_reservation_id: str | None
    idempotency_key: str | None
    guest_count: int
    checked_in_at: datetime | None
    checked_out_at: datetime | None
    status: str
    rent_amount: Decimal
    discount_amount: Decimal
    management_fee_amount: Decimal
    utility_amount: Decimal
    cleaning_fee_amount: Decimal
    additional_fee_amount: Decimal
    tax_amount: Decimal
    deposit_amount: Decimal
    accommodation_total_amount: Decimal
    total_charge_amount: Decimal
    currency: str
    booked_at: datetime
    cancelled_at: datetime | None
    cancellation_reason: str | None

    model_config = ConfigDict(from_attributes=True)


class ReservationRequestRead(ReservationRead):
    guest_name: str
    room_number: str
    room_type_name: str
    check_in_date: date
    check_out_date: date


class ApproveReservationRequest(BaseModel):
    reason: str | None = None


class RejectReservationRequest(BaseModel):
    reason: str = "Rejected by operator"


class ReservationActionRequest(BaseModel):
    reason: str | None = None


class ConsumerReservationRead(BaseModel):
    id: str
    public_token: str
    building_id: str
    building_name: str
    room_type_id: str
    room_type_name: str
    district: str
    check_in_date: date
    check_out_date: date
    guests: int
    total_charge_amount: Decimal
    accommodation_total_amount: Decimal
    deposit_amount: Decimal
    currency: str
    status: str
    image: str | None = None
    booked_at: datetime
    cancelled_at: datetime | None
    cancellation_reason: str | None


class ConsumerReservationCancelRequest(BaseModel):
    reason: str = "Cancelled by consumer"
