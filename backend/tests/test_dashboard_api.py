from __future__ import annotations

from collections.abc import Generator
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.models import (
    Building,
    Guest,
    RatePlan,
    Reservation,
    Room,
    RoomScheduleBlock,
    RoomType,
)
from app.db.session import get_db
from app.domains.auth.dependencies import require_workspace_access
from app.main import create_app


engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


def override_get_db() -> Generator[Session, None, None]:
    with TestingSessionLocal() as db:
        yield db


def override_workspace_access(organization_id: str):
    return SimpleNamespace(
        organization_id=organization_id,
        user=SimpleNamespace(id=str(uuid4())),
        membership=SimpleNamespace(role="OWNER"),
    )


test_app = create_app()
test_app.dependency_overrides[get_db] = override_get_db
test_app.dependency_overrides[require_workspace_access] = override_workspace_access
client = TestClient(test_app)


def setup_function() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def local_datetime(
    value: date,
    timezone_name: str,
    *,
    hour: int = 0,
) -> datetime:
    return datetime(
        value.year,
        value.month,
        value.day,
        hour,
        tzinfo=ZoneInfo(timezone_name),
    ).astimezone(timezone.utc)


def add_building(
    db: Session,
    organization_id: str,
    *,
    name: str,
    timezone_name: str = "Asia/Seoul",
) -> Building:
    building = Building(
        organization_id=organization_id,
        name=name,
        address="Test address",
        timezone=timezone_name,
        status="ACTIVE",
    )
    db.add(building)
    db.flush()
    return building


def add_inventory(
    db: Session,
    building: Building,
    room_statuses: list[tuple[str, str, bool]],
) -> tuple[RatePlan, list[Room]]:
    room_type = RoomType(
        building_id=building.id,
        name="Studio",
        capacity=2,
    )
    db.add(room_type)
    db.flush()
    rate_plan = RatePlan(
        room_type_id=room_type.id,
        name="Default",
        base_daily_rent=100000,
        status="ACTIVE",
    )
    db.add(rate_plan)
    rooms = [
        Room(
            building_id=building.id,
            room_type_id=room_type.id,
            room_number=room_number,
            status=status,
            is_published=is_published,
        )
        for room_number, status, is_published in room_statuses
    ]
    db.add_all(rooms)
    db.flush()
    return rate_plan, rooms


def add_reservation_block(
    db: Session,
    *,
    organization_id: str,
    room: Room,
    rate_plan: RatePlan,
    start_at: datetime,
    end_at: datetime,
    reservation_status: str,
    block_type: str = "RESERVATION_CONFIRMED",
    expires_at: datetime | None = None,
    checked_in_at: datetime | None = None,
    checked_out_at: datetime | None = None,
) -> Reservation:
    guest = Guest(organization_id=organization_id, name=f"Guest {room.room_number}")
    db.add(guest)
    db.flush()
    block = RoomScheduleBlock(
        organization_id=organization_id,
        room_id=room.id,
        block_type=block_type,
        start_at=start_at,
        end_at=end_at,
        status="ACTIVE",
        expires_at=expires_at,
    )
    db.add(block)
    db.flush()
    reservation = Reservation(
        organization_id=organization_id,
        room_id=room.id,
        guest_id=guest.id,
        rate_plan_id=rate_plan.id,
        room_schedule_block_id=block.id,
        status=reservation_status,
        checked_in_at=checked_in_at,
        checked_out_at=checked_out_at,
    )
    db.add(reservation)
    db.flush()
    return reservation


def test_dashboard_reads_inventory_holds_activity_and_conflicts() -> None:
    organization_id = str(uuid4())
    as_of = date(2026, 8, 7)
    with TestingSessionLocal.begin() as db:
        building = add_building(db, organization_id, name="Seoul House")
        rate_plan, rooms = add_inventory(
            db,
            building,
            [
                ("101", "AVAILABLE", True),
                ("102", "AVAILABLE", True),
                ("103", "AVAILABLE", True),
                ("104", "MAINTENANCE", True),
                ("105", "AVAILABLE", True),
                ("999", "RETIRED", True),
            ],
        )
        add_reservation_block(
            db,
            organization_id=organization_id,
            room=rooms[1],
            rate_plan=rate_plan,
            start_at=local_datetime(as_of, building.timezone, hour=15),
            end_at=local_datetime(as_of + timedelta(days=2), building.timezone, hour=11),
            reservation_status="CONFIRMED",
            checked_in_at=local_datetime(as_of, building.timezone, hour=15),
        )
        add_reservation_block(
            db,
            organization_id=organization_id,
            room=rooms[2],
            rate_plan=rate_plan,
            start_at=local_datetime(as_of, building.timezone),
            end_at=local_datetime(as_of + timedelta(days=1), building.timezone),
            reservation_status="REQUESTED",
            block_type="RESERVATION_HOLD",
            expires_at=datetime(2099, 1, 1, tzinfo=timezone.utc),
        )
        db.add(
            RoomScheduleBlock(
                organization_id=organization_id,
                room_id=rooms[3].id,
                block_type="MAINTENANCE",
                start_at=local_datetime(as_of, building.timezone),
                end_at=local_datetime(as_of + timedelta(days=3), building.timezone),
                status="ACTIVE",
            )
        )
        # This reservation ends exactly at the beginning of the reporting day.
        # It is a departure event, but [start, end) keeps it out of inventory.
        add_reservation_block(
            db,
            organization_id=organization_id,
            room=rooms[4],
            rate_plan=rate_plan,
            start_at=local_datetime(as_of - timedelta(days=2), building.timezone),
            end_at=local_datetime(as_of, building.timezone),
            reservation_status="CHECKED_OUT",
            checked_in_at=local_datetime(as_of - timedelta(days=2), building.timezone),
            checked_out_at=local_datetime(as_of, building.timezone),
        )
        building_id = building.id

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/dashboard/overview",
        params={"building_id": building_id, "as_of": as_of.isoformat()},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["building_id"] == building_id
    assert body["as_of"] == "2026-08-07"
    assert body["timezone"] == "Asia/Seoul"
    assert body["data_version"] == "dashboard-overview-v1"

    inventory = body["sections"]["confirmed_inventory"]["data"]
    assert len(inventory) == 30
    assert inventory[0] == {
        "date": "2026-08-07",
        "sale_restricted": 1,
        "confirmed_occupied": 1,
        "active_holds": 1,
        "available": 2,
        "conflict_count": 1,
        "total_inventory_rooms": 5,
    }
    activity = body["sections"]["activity"]["data"]
    assert len(activity) == 7
    assert activity[0] == {
        "date": "2026-08-07",
        "move_ins": 1,
        "move_outs": 1,
    }
    metrics = {item["key"]: item for item in body["sections"]["metrics"]["data"]}
    assert metrics["current_occupancy"]["value"] == 25.0
    assert metrics["current_occupancy"]["numerator"] == 1
    assert metrics["current_occupancy"]["denominator"] == 4
    assert metrics["available_rooms"]["value"] == 2.0
    assert metrics["today_moves"]["value"] == 2.0
    assert body["sections"]["alerts"]["data"][0]["count"] == 1
    states = {
        item["key"]: item["count"]
        for item in body["sections"]["room_state_summary"]["data"]
    }
    assert states == {
        "available": 2,
        "active_hold": 1,
        "occupied": 1,
        "arrival": 0,
        "departure": 0,
        "restricted": 1,
    }


def test_dashboard_aggregate_is_tenant_scoped_and_signals_mixed_timezones() -> None:
    organization_id = str(uuid4())
    other_organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        seoul = add_building(db, organization_id, name="A Seoul")
        new_york = add_building(
            db,
            organization_id,
            name="B New York",
            timezone_name="America/New_York",
        )
        outsider = add_building(db, other_organization_id, name="Other")
        add_inventory(db, seoul, [("101", "AVAILABLE", True)])
        add_inventory(db, new_york, [("201", "AVAILABLE", False)])
        add_inventory(db, outsider, [("999", "AVAILABLE", True)])

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/dashboard/overview",
        params={"as_of": "2026-08-07"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["building_id"] is None
    assert body["timezone"] == "mixed"
    today = body["sections"]["confirmed_inventory"]["data"][0]
    assert today["total_inventory_rooms"] == 2
    assert today["sale_restricted"] == 1
    assert today["available"] == 1


def test_dashboard_ignores_expired_reservation_hold() -> None:
    organization_id = str(uuid4())
    as_of = date(2026, 8, 7)
    with TestingSessionLocal.begin() as db:
        building = add_building(db, organization_id, name="Seoul House")
        rate_plan, rooms = add_inventory(
            db,
            building,
            [("101", "AVAILABLE", True)],
        )
        add_reservation_block(
            db,
            organization_id=organization_id,
            room=rooms[0],
            rate_plan=rate_plan,
            start_at=local_datetime(as_of, building.timezone),
            end_at=local_datetime(as_of + timedelta(days=1), building.timezone),
            reservation_status="REQUESTED",
            block_type="RESERVATION_HOLD",
            expires_at=datetime(2020, 1, 1, tzinfo=timezone.utc),
        )

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/dashboard/overview",
        params={"as_of": as_of.isoformat()},
    )

    assert response.status_code == 200
    today = response.json()["sections"]["confirmed_inventory"]["data"][0]
    assert today["active_holds"] == 0
    assert today["available"] == 1


def test_dashboard_empty_workspace_returns_zero_sections() -> None:
    organization_id = str(uuid4())
    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/dashboard/overview",
        params={"as_of": "2026-08-07"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["building_id"] is None
    assert body["timezone"] == "Asia/Seoul"
    assert len(body["sections"]["confirmed_inventory"]["data"]) == 30
    assert len(body["sections"]["activity"]["data"]) == 7
    assert body["sections"]["alerts"]["data"] == []
    assert all(
        point["total_inventory_rooms"] == 0
        for point in body["sections"]["confirmed_inventory"]["data"]
    )
    assert all(
        metric["value"] == 0
        for metric in body["sections"]["metrics"]["data"]
    )


def test_dashboard_rejects_unknown_or_cross_tenant_building() -> None:
    organization_id = str(uuid4())
    other_organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        other = add_building(db, other_organization_id, name="Other")
        other_building_id = other.id

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/dashboard/overview",
        params={"building_id": other_building_id, "as_of": "2026-08-07"},
    )
    assert response.status_code == 404


def test_dashboard_endpoint_still_requires_operator_authentication() -> None:
    secured_app = create_app()
    secured_app.dependency_overrides[get_db] = override_get_db
    secured_client = TestClient(secured_app)

    response = secured_client.get(
        f"/api/v1/admin/organizations/{uuid4()}/dashboard/overview",
        params={"as_of": "2026-08-07"},
    )
    assert response.status_code == 401
