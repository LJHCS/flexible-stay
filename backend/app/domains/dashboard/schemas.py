from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field


class DashboardDrilldown(BaseModel):
    path: str = ""
    query: dict[str, str] = Field(default_factory=dict)


class DashboardMetric(BaseModel):
    key: Literal[
        "current_occupancy",
        "available_rooms",
        "today_moves",
        "average_otb_occupancy",
    ]
    label: str
    value: float
    unit: Literal["count", "percent", "room_night"]
    suffix: str | None = None
    numerator: int | None = None
    denominator: int | None = None
    detail: str
    as_of: date
    drilldown: DashboardDrilldown


class DashboardConfirmedInventoryPoint(BaseModel):
    date: date
    sale_restricted: int
    confirmed_occupied: int
    active_holds: int
    available: int
    conflict_count: int
    total_inventory_rooms: int


class DashboardActivityPoint(BaseModel):
    date: date
    move_ins: int
    move_outs: int


class DashboardActionItem(BaseModel):
    id: str
    kind: Literal["conflict", "arrival", "departure", "block_start", "block_end"]
    label: str
    detail: str
    count: int
    severity: Literal["info", "warning", "critical"]
    due_at: date | None = None
    drilldown: DashboardDrilldown


class DashboardRoomState(BaseModel):
    key: str
    label: str
    count: int
    tone: Literal["available", "hold", "occupied", "arrival", "departure", "restricted"]
    drilldown: DashboardDrilldown


class DashboardActionSection(BaseModel):
    status: Literal["ok"] = "ok"
    data: list[DashboardActionItem]


class DashboardMetricSection(BaseModel):
    status: Literal["ok"] = "ok"
    data: list[DashboardMetric]


class DashboardInventorySection(BaseModel):
    status: Literal["ok"] = "ok"
    data: list[DashboardConfirmedInventoryPoint]


class DashboardActivitySection(BaseModel):
    status: Literal["ok"] = "ok"
    data: list[DashboardActivityPoint]


class DashboardRoomStateSection(BaseModel):
    status: Literal["ok"] = "ok"
    data: list[DashboardRoomState]


class DashboardSections(BaseModel):
    alerts: DashboardActionSection
    today_tasks: DashboardActionSection
    metrics: DashboardMetricSection
    confirmed_inventory: DashboardInventorySection
    activity: DashboardActivitySection
    room_state_summary: DashboardRoomStateSection


class DashboardOverview(BaseModel):
    building_id: str | None
    as_of: date
    timezone: str
    snapshot_at: datetime
    generated_at: datetime
    data_version: str
    sections: DashboardSections
