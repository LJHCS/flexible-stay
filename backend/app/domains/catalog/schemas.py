from datetime import date
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StayRuleCreate(BaseModel):
    name: str = "Default"
    min_stay_days: int = Field(default=1, ge=1)
    discount_rate: Decimal = Decimal("0")
    deposit_override: Decimal | None = None
    cleaning_fee_override: Decimal | None = None
    check_in_time_override: str | None = None
    check_out_time_override: str | None = None
    status: str = "ACTIVE"


class RatePlanCreate(BaseModel):
    name: str = "Default"
    base_daily_rent: Decimal = Field(ge=0)
    default_deposit: Decimal = Field(default=Decimal("0"), ge=0)
    default_cleaning_fee: Decimal = Field(default=Decimal("0"), ge=0)
    default_check_in_time: str | None = "15:00"
    default_check_out_time: str | None = "11:00"
    status: str = "ACTIVE"
    valid_from: date | None = None
    valid_to: date | None = None
    stay_rules: list[StayRuleCreate] = Field(default_factory=list)


class BuildingCreate(BaseModel):
    name: str
    address: str
    timezone: str = "Asia/Seoul"
    overview: str | None = None
    overview_image: str | None = None
    neighborhood: str | None = None
    location: dict[str, Any] | None = None
    infra: list[dict[str, Any]] | None = None
    spots: list[dict[str, Any]] | None = None
    status: str = "DRAFT"
    accommodation_policy: dict[str, Any] | None = None
    precautions: str | None = None


class BuildingRead(BuildingCreate):
    id: str
    organization_id: str

    model_config = ConfigDict(from_attributes=True)


class BuildingUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1)
    address: str | None = Field(default=None, min_length=1)
    timezone: str | None = Field(default=None, min_length=1)
    overview: str | None = None
    overview_image: str | None = None
    neighborhood: str | None = None
    location: dict[str, Any] | None = None
    infra: list[dict[str, Any]] | None = None
    spots: list[dict[str, Any]] | None = None
    status: str | None = Field(default=None, min_length=1)
    accommodation_policy: dict[str, Any] | None = None
    precautions: str | None = None

    @model_validator(mode="after")
    def required_fields_cannot_be_null(self):
        for field_name in ("name", "address", "timezone", "status"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null")
        return self


class RoomTypeCreate(BaseModel):
    name: str
    capacity: int = Field(ge=1)
    parking: str | None = None
    direction: str | None = None
    area: Decimal | None = Field(default=None, ge=0)
    furniture: list[dict[str, Any]] | None = None
    facility: list[dict[str, Any]] | None = None
    floor_plan: dict[str, Any] | list[dict[str, Any]] | None = None
    room_info: dict[str, Any] | None = None
    rate_plan: RatePlanCreate | None = None


class RoomTypeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1)
    capacity: int | None = Field(default=None, ge=1)
    parking: str | None = None
    direction: str | None = None
    area: Decimal | None = Field(default=None, ge=0)
    furniture: list[dict[str, Any]] | None = None
    facility: list[dict[str, Any]] | None = None
    floor_plan: dict[str, Any] | list[dict[str, Any]] | None = None
    room_info: dict[str, Any] | None = None

    @model_validator(mode="after")
    def required_fields_cannot_be_null(self):
        for field_name in ("name", "capacity"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null")
        return self


class RoomTypeRead(BaseModel):
    id: str
    building_id: str
    name: str
    capacity: int
    parking: str | None
    direction: str | None
    area: Decimal | None
    furniture: list[dict[str, Any]] | None
    facility: list[dict[str, Any]] | None
    floor_plan: dict[str, Any] | list[dict[str, Any]] | None
    room_info: dict[str, Any] | None

    model_config = ConfigDict(from_attributes=True)


class RatePlanRead(BaseModel):
    id: str
    room_type_id: str
    name: str
    base_daily_rent: Decimal
    default_deposit: Decimal
    default_cleaning_fee: Decimal
    default_check_in_time: str | None
    default_check_out_time: str | None
    status: str
    valid_from: date | None
    valid_to: date | None

    model_config = ConfigDict(from_attributes=True)


class RateCalendarDayUpsert(BaseModel):
    daily_rent_override: Decimal | None = Field(default=None, ge=0)
    name: str | None = None
    status: str = "ACTIVE"


class RateCalendarDayRead(BaseModel):
    id: str
    rate_plan_id: str
    date: date
    daily_rent_override: Decimal | None
    name: str | None
    status: str

    model_config = ConfigDict(from_attributes=True)


class RoomTypeDetailRead(RoomTypeRead):
    rate_plans: list[RatePlanRead] = Field(default_factory=list)


class RoomCreate(BaseModel):
    room_type_id: str
    room_number: str
    floor: str | None = None
    status: str = "AVAILABLE"
    is_published: bool = True
    floor_information: dict[str, Any] | None = None


class RoomUpdate(BaseModel):
    room_type_id: str | None = Field(default=None, min_length=1)
    room_number: str | None = Field(default=None, min_length=1)
    floor: str | None = None
    status: str | None = Field(default=None, min_length=1)
    is_published: bool | None = None
    floor_information: dict[str, Any] | None = None

    @model_validator(mode="after")
    def required_fields_cannot_be_null(self):
        for field_name in ("room_type_id", "room_number", "status", "is_published"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null")
        return self


class RoomRead(BaseModel):
    id: str
    building_id: str
    room_type_id: str
    room_number: str
    floor: str | None
    status: str
    is_published: bool
    floor_information: dict[str, Any] | None

    model_config = ConfigDict(from_attributes=True)


class InitialCatalogBuildingCreate(BaseModel):
    name: str
    region: str
    address: str
    timezone: str = "Asia/Seoul"
    overview: str | None = None
    status: str = "ACTIVE"
    precautions: str | None = None


class InitialCatalogRoomCreate(BaseModel):
    room_number: str
    floor: str | None = None
    status: str = "AVAILABLE"
    is_published: bool = True
    floor_information: dict[str, Any] | None = None


class InitialCatalogRoomTypeCreate(RoomTypeCreate):
    rooms: list[InitialCatalogRoomCreate] = Field(min_length=1)


class CatalogInventoryCreate(BaseModel):
    room_types: list[InitialCatalogRoomTypeCreate] = Field(min_length=1)


class InitialCatalogCreate(CatalogInventoryCreate):
    building: InitialCatalogBuildingCreate


class InitialCatalogRead(BaseModel):
    building: BuildingRead
    room_types: list[RoomTypeRead]
    rooms: list[RoomRead]
    room_count: int

    model_config = ConfigDict(from_attributes=True)
