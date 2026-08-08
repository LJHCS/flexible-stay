from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException, status

from app.db.base import utcnow
from app.db.models import Building, Reservation, Room, RoomScheduleBlock
from app.domains.dashboard.repository import (
    ACTIVE_BLOCK_STATUSES,
    DashboardRepository,
)
from app.domains.dashboard.schemas import (
    DashboardActionItem,
    DashboardActionSection,
    DashboardActivityPoint,
    DashboardActivitySection,
    DashboardConfirmedInventoryPoint,
    DashboardDrilldown,
    DashboardInventorySection,
    DashboardMetric,
    DashboardMetricSection,
    DashboardOverview,
    DashboardRoomState,
    DashboardRoomStateSection,
    DashboardSections,
)


INVENTORY_WINDOW_DAYS = 30
ACTIVITY_WINDOW_DAYS = 7
DATA_VERSION = "dashboard-overview-v1"
DEFAULT_TIMEZONE = "Asia/Seoul"

INVENTORY_RESERVATION_STATUSES = frozenset({"CONFIRMED", "CHECKED_IN"})
ACTIVITY_RESERVATION_STATUSES = frozenset(
    {"CONFIRMED", "CHECKED_IN", "CHECKED_OUT"}
)
STATIC_RESTRICTION_STATUSES = frozenset(
    {"OUT_OF_SERVICE", "MAINTENANCE", "BLOCKED"}
)
RESERVATION_BLOCK_TYPES = frozenset(
    {"RESERVATION_CONFIRMED", "RESERVATION_HOLD"}
)


@dataclass(frozen=True)
class ScheduleEntry:
    block: RoomScheduleBlock
    reservation: Reservation | None
    building: Building
    start_date: date
    end_date: date

    @property
    def is_inventory_reservation(self) -> bool:
        return bool(
            self.reservation
            and self.reservation.status in INVENTORY_RESERVATION_STATUSES
            and self.block.block_type != "RESERVATION_HOLD"
            and self.block.status in ACTIVE_BLOCK_STATUSES
        )

    @property
    def is_activity_reservation(self) -> bool:
        return bool(
            self.reservation
            and self.reservation.status in ACTIVITY_RESERVATION_STATUSES
            and self.block.block_type != "RESERVATION_HOLD"
        )

    @property
    def is_active_hold(self) -> bool:
        return bool(
            self.reservation
            and self.reservation.status == "REQUESTED"
            and self.block.block_type == "RESERVATION_HOLD"
            and self.block.status in ACTIVE_BLOCK_STATUSES
        )

    @property
    def is_independent_restriction(self) -> bool:
        return bool(
            self.reservation is None
            and self.block.block_type not in RESERVATION_BLOCK_TYPES
            and self.block.status in ACTIVE_BLOCK_STATUSES
        )

    def is_active_on(self, value: date) -> bool:
        return self.start_date <= value < self.end_date


class DashboardService:
    def __init__(self, repository: DashboardRepository) -> None:
        self.repository = repository

    def overview(
        self,
        organization_id: str,
        *,
        building_id: str | None = None,
        as_of: date | None = None,
    ) -> DashboardOverview:
        snapshot_at = _as_utc(utcnow())
        buildings = self.repository.list_buildings(organization_id, building_id)
        if building_id is not None and not buildings:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Building not found",
            )

        effective_as_of = as_of or self._default_as_of(buildings, snapshot_at)
        response_timezone = self._response_timezone(buildings)
        rooms = self.repository.list_rooms([building.id for building in buildings])
        managed_rooms = [room for room in rooms if room.status.upper() != "RETIRED"]

        schedule_entries = self._schedule_entries(
            organization_id,
            buildings,
            effective_as_of,
            snapshot_at,
        )
        entries_by_room: dict[str, list[ScheduleEntry]] = defaultdict(list)
        for entry in schedule_entries:
            entries_by_room[entry.block.room_id].append(entry)

        inventory = self._build_inventory(
            managed_rooms,
            entries_by_room,
            effective_as_of,
        )
        activity = self._build_activity(schedule_entries, effective_as_of)
        occupied_room_ids = self.repository.list_current_occupied_room_ids(
            organization_id,
            [building.id for building in buildings],
        )
        room_states = self._build_room_states(
            managed_rooms,
            entries_by_room,
            occupied_room_ids,
            effective_as_of,
        )

        return DashboardOverview(
            building_id=building_id,
            as_of=effective_as_of,
            timezone=response_timezone,
            snapshot_at=snapshot_at,
            generated_at=_as_utc(utcnow()),
            data_version=DATA_VERSION,
            sections=DashboardSections(
                alerts=DashboardActionSection(
                    data=self._build_alerts(inventory, effective_as_of)
                ),
                today_tasks=DashboardActionSection(
                    data=self._build_today_tasks(
                        schedule_entries,
                        activity,
                        effective_as_of,
                    )
                ),
                metrics=DashboardMetricSection(
                    data=self._build_metrics(
                        inventory,
                        activity,
                        occupied_room_ids,
                        {room.id for room in managed_rooms},
                        effective_as_of,
                    )
                ),
                confirmed_inventory=DashboardInventorySection(data=inventory),
                activity=DashboardActivitySection(data=activity),
                room_state_summary=DashboardRoomStateSection(data=room_states),
            ),
        )

    def _schedule_entries(
        self,
        organization_id: str,
        buildings: list[Building],
        as_of: date,
        snapshot_at: datetime,
    ) -> list[ScheduleEntry]:
        if not buildings:
            return []

        bounds = [
            _utc_date_bounds(as_of, building.timezone, INVENTORY_WINDOW_DAYS)
            for building in buildings
        ]
        window_start = min(bound[0] for bound in bounds)
        window_end = max(bound[1] for bound in bounds)
        building_by_id = {building.id: building for building in buildings}
        room_building = {
            room.id: room.building_id
            for room in self.repository.list_rooms(list(building_by_id))
        }

        entries: list[ScheduleEntry] = []
        for block, reservation in self.repository.list_schedule_rows(
            organization_id,
            list(building_by_id),
            window_start,
            window_end,
        ):
            building = building_by_id.get(room_building.get(block.room_id, ""))
            if building is None:
                continue
            if (
                block.block_type == "RESERVATION_HOLD"
                and block.expires_at is not None
                and _as_utc(block.expires_at) <= snapshot_at
            ):
                continue
            local_timezone = _zoneinfo(building.timezone)
            start_date = _as_utc(block.start_at).astimezone(local_timezone).date()
            end_date = _as_utc(block.end_at).astimezone(local_timezone).date()
            entries.append(
                ScheduleEntry(
                    block=block,
                    reservation=reservation,
                    building=building,
                    start_date=start_date,
                    end_date=end_date,
                )
            )
        return entries

    def _build_inventory(
        self,
        rooms: list[Room],
        entries_by_room: dict[str, list[ScheduleEntry]],
        as_of: date,
    ) -> list[DashboardConfirmedInventoryPoint]:
        points: list[DashboardConfirmedInventoryPoint] = []
        for offset in range(INVENTORY_WINDOW_DAYS):
            current_date = as_of + timedelta(days=offset)
            sale_restricted = confirmed_occupied = active_holds = available = conflicts = 0
            for room in rooms:
                active_entries = [
                    entry
                    for entry in entries_by_room.get(room.id, [])
                    if entry.is_active_on(current_date)
                ]
                static_restriction = _has_static_restriction(room)
                restrictions = [
                    entry for entry in active_entries if entry.is_independent_restriction
                ]
                reservations = [
                    entry for entry in active_entries if entry.is_inventory_reservation
                ]
                holds = [entry for entry in active_entries if entry.is_active_hold]

                restriction_count = len(restrictions) + int(static_restriction)
                active_category_count = sum(
                    (
                        bool(restriction_count),
                        bool(reservations),
                        bool(holds),
                    )
                )
                if (
                    len(reservations) > 1
                    or len(holds) > 1
                    or restriction_count > 1
                    or active_category_count > 1
                ):
                    conflicts += 1

                if restriction_count:
                    sale_restricted += 1
                elif reservations:
                    confirmed_occupied += 1
                elif holds:
                    active_holds += 1
                else:
                    available += 1

            points.append(
                DashboardConfirmedInventoryPoint(
                    date=current_date,
                    sale_restricted=sale_restricted,
                    confirmed_occupied=confirmed_occupied,
                    active_holds=active_holds,
                    available=available,
                    conflict_count=conflicts,
                    total_inventory_rooms=len(rooms),
                )
            )
        return points

    def _build_activity(
        self,
        entries: list[ScheduleEntry],
        as_of: date,
    ) -> list[DashboardActivityPoint]:
        reservations = [entry for entry in entries if entry.is_activity_reservation]
        return [
            DashboardActivityPoint(
                date=current_date,
                move_ins=sum(entry.start_date == current_date for entry in reservations),
                move_outs=sum(entry.end_date == current_date for entry in reservations),
            )
            for current_date in (
                as_of + timedelta(days=offset)
                for offset in range(ACTIVITY_WINDOW_DAYS)
            )
        ]

    def _build_metrics(
        self,
        inventory: list[DashboardConfirmedInventoryPoint],
        activity: list[DashboardActivityPoint],
        occupied_room_ids: set[str],
        managed_room_ids: set[str],
        as_of: date,
    ) -> list[DashboardMetric]:
        today_inventory = inventory[0]
        current_occupied = len(occupied_room_ids & managed_room_ids)
        operating_rooms = (
            today_inventory.total_inventory_rooms - today_inventory.sale_restricted
        )
        today_moves = activity[0].move_ins + activity[0].move_outs
        confirmed_room_nights = sum(point.confirmed_occupied for point in inventory)
        operating_room_nights = sum(
            point.total_inventory_rooms - point.sale_restricted
            for point in inventory
        )
        occupancy_rate = (
            current_occupied / operating_rooms * 100 if operating_rooms else 0
        )
        average_otb = (
            confirmed_room_nights / operating_room_nights * 100
            if operating_room_nights
            else 0
        )

        return [
            DashboardMetric(
                key="current_occupancy",
                label="현재 재실률",
                value=_round_one(occupancy_rate),
                unit="percent",
                numerator=current_occupied,
                denominator=operating_rooms,
                detail=f"체크인 완료 {current_occupied}실 / 운영 가능 {operating_rooms}실",
                as_of=as_of,
                drilldown=_drilldown(
                    view="status", date=as_of.isoformat(), status="move_out,occupied"
                ),
            ),
            DashboardMetric(
                key="available_rooms",
                label="오늘 판매 가능 객실",
                value=float(today_inventory.available),
                unit="count",
                suffix="실",
                detail="재실 및 판매 제한 재고를 제외한 객실",
                as_of=as_of,
                drilldown=_drilldown(
                    view="status", date=as_of.isoformat(), sellable="true"
                ),
            ),
            DashboardMetric(
                key="today_moves",
                label="오늘 이동 건수",
                value=float(today_moves),
                unit="count",
                suffix="건",
                detail=f"입주 {activity[0].move_ins}건 · 퇴실 {activity[0].move_outs}건",
                as_of=as_of,
                drilldown=_drilldown(activity_date=as_of.isoformat()),
            ),
            DashboardMetric(
                key="average_otb_occupancy",
                label="향후 30일 평균 확정 점유율",
                value=_round_one(average_otb),
                unit="percent",
                numerator=confirmed_room_nights,
                denominator=operating_room_nights,
                detail=(
                    f"확정 {confirmed_room_nights}객실박 / "
                    f"운영 가능 {operating_room_nights}객실박"
                ),
                as_of=as_of,
                drilldown=_drilldown(
                    view="calendar", date=as_of.isoformat(), range="month"
                ),
            ),
        ]

    def _build_alerts(
        self,
        inventory: list[DashboardConfirmedInventoryPoint],
        as_of: date,
    ) -> list[DashboardActionItem]:
        conflict_count = inventory[0].conflict_count
        if not conflict_count:
            return []
        return [
            DashboardActionItem(
                id="inventory-conflict",
                kind="conflict",
                label="재고 일정 충돌 확인",
                detail="동일한 객실의 예약·HOLD·판매 제한 일정이 겹쳐 있습니다.",
                count=conflict_count,
                severity="critical",
                drilldown=_drilldown(view="calendar", date=as_of.isoformat()),
            )
        ]

    def _build_today_tasks(
        self,
        entries: list[ScheduleEntry],
        activity: list[DashboardActivityPoint],
        as_of: date,
    ) -> list[DashboardActionItem]:
        restrictions = [entry for entry in entries if entry.is_independent_restriction]
        starts = sum(entry.start_date == as_of for entry in restrictions)
        ends = sum(entry.end_date == as_of for entry in restrictions)
        today = activity[0]
        return [
            DashboardActionItem(
                id="today-arrivals",
                kind="arrival",
                label="오늘 입주",
                detail="입주 준비를 확인해야 하는 예약",
                count=today.move_ins,
                severity="info",
                due_at=as_of,
                drilldown=_drilldown(arrival_date=as_of.isoformat()),
            ),
            DashboardActionItem(
                id="today-departures",
                kind="departure",
                label="오늘 퇴실",
                detail="퇴실 처리와 객실 확인이 필요한 예약",
                count=today.move_outs,
                severity="info",
                due_at=as_of,
                drilldown=_drilldown(departure_date=as_of.isoformat()),
            ),
            DashboardActionItem(
                id="today-block-starts",
                kind="block_start",
                label="오늘 시작하는 판매 제한",
                detail="정비·관리자 Block 시작 일정",
                count=starts,
                severity="warning" if starts else "info",
                due_at=as_of,
                drilldown=_drilldown(
                    view="calendar",
                    date=as_of.isoformat(),
                    status="blocked,maintenance",
                ),
            ),
            DashboardActionItem(
                id="today-block-ends",
                kind="block_end",
                label="오늘 종료하는 판매 제한",
                detail="판매 재개 확인이 필요한 일정",
                count=ends,
                severity="warning" if ends else "info",
                due_at=as_of,
                drilldown=_drilldown(view="calendar", date=as_of.isoformat()),
            ),
        ]

    def _build_room_states(
        self,
        rooms: list[Room],
        entries_by_room: dict[str, list[ScheduleEntry]],
        occupied_room_ids: set[str],
        as_of: date,
    ) -> list[DashboardRoomState]:
        counts = defaultdict(int)
        for room in rooms:
            status_value = room.status.upper()
            entries = entries_by_room.get(room.id, [])
            active_entries = [entry for entry in entries if entry.is_active_on(as_of)]
            if _has_static_restriction(room):
                state = "restricted"
            elif status_value in {"MAINTENANCE", "BLOCKED", "OUT_OF_SERVICE"}:
                state = "restricted"
            elif status_value == "MOVE_OUT":
                state = "departure"
            elif status_value in {"MOVE_IN", "RESERVED"}:
                state = "arrival"
            elif status_value == "ACTIVE_HOLD":
                state = "active_hold"
            elif status_value == "OCCUPIED":
                state = "occupied"
            elif room.id in occupied_room_ids:
                has_departure_today = any(
                    entry.is_activity_reservation and entry.end_date == as_of
                    for entry in entries
                )
                state = "departure" if has_departure_today else "occupied"
            elif any(entry.is_active_hold for entry in active_entries):
                state = "active_hold"
            elif any(
                entry.is_inventory_reservation and entry.start_date == as_of
                for entry in active_entries
            ):
                state = "arrival"
            elif any(entry.is_inventory_reservation for entry in active_entries):
                state = "arrival"
            elif any(entry.is_independent_restriction for entry in active_entries):
                state = "restricted"
            else:
                state = "available"
            counts[state] += 1

        definitions = [
            ("available", "판매 가능", "available", "available"),
            ("active_hold", "활성 HOLD", "hold", "active_hold"),
            ("occupied", "재실 중", "occupied", "occupied"),
            ("arrival", "예약·입주 예정", "arrival", "move_in,reserved"),
            ("departure", "퇴실 예정", "departure", "move_out"),
            (
                "restricted",
                "정비·판매 중지",
                "restricted",
                "blocked,maintenance",
            ),
        ]
        return [
            DashboardRoomState(
                key=key,
                label=label,
                count=counts[key],
                tone=tone,
                drilldown=_drilldown(
                    view="status",
                    date=as_of.isoformat(),
                    status=status_query,
                ),
            )
            for key, label, tone, status_query in definitions
        ]

    @staticmethod
    def _default_as_of(buildings: list[Building], snapshot_at: datetime) -> date:
        if not buildings:
            return snapshot_at.astimezone(_zoneinfo(DEFAULT_TIMEZONE)).date()
        timezones = {_valid_timezone_name(building.timezone) for building in buildings}
        timezone_name = next(iter(timezones)) if len(timezones) == 1 else "UTC"
        return snapshot_at.astimezone(_zoneinfo(timezone_name)).date()

    @staticmethod
    def _response_timezone(buildings: list[Building]) -> str:
        if not buildings:
            return DEFAULT_TIMEZONE
        timezones = {_valid_timezone_name(building.timezone) for building in buildings}
        return next(iter(timezones)) if len(timezones) == 1 else "mixed"


def _has_static_restriction(room: Room) -> bool:
    return not room.is_published or room.status.upper() in STATIC_RESTRICTION_STATUSES


def _drilldown(**query: str) -> DashboardDrilldown:
    return DashboardDrilldown(query=query)


def _round_one(value: float) -> float:
    return round(value + 1e-12, 1)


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


def _zoneinfo(value: str) -> ZoneInfo:
    return ZoneInfo(_valid_timezone_name(value))


def _utc_date_bounds(
    start_date: date,
    timezone_name: str,
    days: int,
) -> tuple[datetime, datetime]:
    local_timezone = _zoneinfo(timezone_name)
    local_start = datetime.combine(start_date, time.min, tzinfo=local_timezone)
    local_end = datetime.combine(
        start_date + timedelta(days=days),
        time.min,
        tzinfo=local_timezone,
    )
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)
