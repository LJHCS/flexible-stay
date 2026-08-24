from __future__ import annotations

from collections.abc import Generator
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.models import (
    Building,
    Guest,
    RateCalendarDay,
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
workspace_access_state = {"role": "OWNER"}


def override_get_db() -> Generator[Session, None, None]:
    with TestingSessionLocal() as db:
        yield db


def override_workspace_access(organization_id: str):
    return SimpleNamespace(
        organization_id=organization_id,
        user=SimpleNamespace(id="00000000-0000-0000-0000-000000000099"),
        membership=SimpleNamespace(role=workspace_access_state["role"]),
    )


api_app = create_app()
api_app.dependency_overrides[get_db] = override_get_db
api_app.dependency_overrides[require_workspace_access] = override_workspace_access
client = TestClient(api_app)


def setup_function() -> None:
    workspace_access_state["role"] = "OWNER"
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def add_property(
    db: Session,
    organization_id: str,
    *,
    name: str,
    timezone_name: str = "Asia/Seoul",
    room_numbers: tuple[str, ...] = ("101",),
) -> tuple[Building, RoomType, RatePlan, list[Room]]:
    building = Building(
        organization_id=organization_id,
        name=name,
        address=f"{name} address",
        timezone=timezone_name,
        status="ACTIVE",
    )
    db.add(building)
    db.flush()

    room_type = RoomType(
        building_id=building.id,
        name=f"{name} Studio",
        capacity=2,
    )
    db.add(room_type)
    db.flush()

    rate_plan = RatePlan(
        room_type_id=room_type.id,
        name="Default",
        base_daily_rent=100000,
        default_deposit=500000,
        default_cleaning_fee=70000,
        status="ACTIVE",
    )
    db.add(rate_plan)

    rooms = [
        Room(
            building_id=building.id,
            room_type_id=room_type.id,
            room_number=room_number,
            floor=room_number[0],
            status="AVAILABLE",
            is_published=True,
        )
        for room_number in room_numbers
    ]
    db.add_all(rooms)
    db.flush()
    return building, room_type, rate_plan, rooms


def add_block(
    db: Session,
    *,
    organization_id: str,
    room: Room,
    start_at: datetime,
    end_at: datetime,
    block_type: str = "OWNER_BLOCK",
    status: str = "ACTIVE",
    expires_at: datetime | None = None,
    reason: str | None = None,
) -> RoomScheduleBlock:
    block = RoomScheduleBlock(
        organization_id=organization_id,
        room_id=room.id,
        block_type=block_type,
        start_at=start_at,
        end_at=end_at,
        status=status,
        expires_at=expires_at,
        reason=reason,
    )
    db.add(block)
    db.flush()
    return block


def add_reservation(
    db: Session,
    *,
    organization_id: str,
    room: Room,
    rate_plan: RatePlan,
    block: RoomScheduleBlock,
    guest_name: str,
    reservation_status: str = "CONFIRMED",
) -> tuple[Guest, Reservation]:
    guest = Guest(organization_id=organization_id, name=guest_name)
    db.add(guest)
    db.flush()
    reservation = Reservation(
        organization_id=organization_id,
        room_id=room.id,
        guest_id=guest.id,
        rate_plan_id=rate_plan.id,
        room_schedule_block_id=block.id,
        status=reservation_status,
    )
    db.add(reservation)
    db.flush()
    return guest, reservation


def test_catalog_get_patch_rate_plans_and_read_vs_management_rbac() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        building, room_type, _rate_plan, rooms = add_property(
            db,
            organization_id,
            name="Jinsung",
        )
        second_rate_plan = RatePlan(
            room_type_id=room_type.id,
            name="Long Stay",
            base_daily_rent=85000,
            status="ACTIVE",
        )
        db.add(second_rate_plan)
        db.flush()
        building_id = building.id
        room_type_id = room_type.id
        room_id = rooms[0].id

    building_path = (
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}"
    )
    room_type_path = (
        f"{building_path}/room-types/{room_type_id}"
    )
    room_path = f"{building_path}/rooms/{room_id}"

    building_response = client.get(building_path)
    assert building_response.status_code == 200
    assert building_response.json()["name"] == "Jinsung"

    room_type_response = client.get(room_type_path)
    assert room_type_response.status_code == 200
    room_type_body = room_type_response.json()
    assert room_type_body["building_id"] == building_id
    assert {plan["name"] for plan in room_type_body["rate_plans"]} == {
        "Default",
        "Long Stay",
    }

    room_response = client.get(room_path)
    assert room_response.status_code == 200
    assert room_response.json()["room_type_id"] == room_type_id

    updated_building = client.patch(building_path, json={"name": "Jinsung House"})
    assert updated_building.status_code == 200
    assert updated_building.json()["name"] == "Jinsung House"

    updated_room_type = client.patch(
        room_type_path,
        json={"name": "Premium Studio", "capacity": 3},
    )
    assert updated_room_type.status_code == 200
    assert updated_room_type.json()["name"] == "Premium Studio"
    assert updated_room_type.json()["capacity"] == 3
    assert {plan["name"] for plan in updated_room_type.json()["rate_plans"]} == {
        "Default",
        "Long Stay",
    }

    updated_room = client.patch(
        room_path,
        json={"status": "MAINTENANCE", "is_published": False},
    )
    assert updated_room.status_code == 200
    assert updated_room.json()["status"] == "MAINTENANCE"
    assert updated_room.json()["is_published"] is False

    workspace_access_state["role"] = "VIEWER"
    assert client.get(building_path).status_code == 200
    assert client.get(room_type_path).status_code == 200
    assert client.get(room_path).status_code == 200
    assert client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={"from_date": "2026-08-08", "to_date": "2026-08-09"},
    ).status_code == 200

    assert client.patch(building_path, json={"name": "Forbidden"}).status_code == 403
    assert client.patch(room_type_path, json={"name": "Forbidden"}).status_code == 403
    assert client.patch(room_path, json={"status": "BLOCKED"}).status_code == 403


def test_rate_calendar_day_upsert_is_tenant_scoped_and_requires_management() -> None:
    organization_id = str(uuid4())
    other_organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _building, _room_type, rate_plan, _rooms = add_property(
            db,
            organization_id,
            name="Rate House",
        )
        _other_building, _other_type, other_rate, _other_rooms = add_property(
            db,
            other_organization_id,
            name="Other Rate House",
        )
        rate_plan_id = rate_plan.id
        other_rate_plan_id = other_rate.id

    path = (
        f"/api/v1/admin/organizations/{organization_id}/rate-plans/"
        f"{rate_plan_id}/calendar-days/2026-09-01"
    )
    response = client.put(
        path,
        json={
            "daily_rent_override": "125000",
            "name": "High season",
            "status": "ACTIVE",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["rate_plan_id"] == rate_plan_id
    assert body["date"] == "2026-09-01"
    assert body["daily_rent_override"] == "125000.00"

    second_response = client.put(
        path,
        json={
            "daily_rent_override": "99000",
            "name": "Adjusted",
            "status": "ACTIVE",
        },
    )
    assert second_response.status_code == 200
    assert second_response.json()["id"] == body["id"]
    assert second_response.json()["daily_rent_override"] == "99000.00"

    with TestingSessionLocal() as db:
        rows = list(db.scalars(select(RateCalendarDay)))
        assert len(rows) == 1
        assert str(rows[0].daily_rent_override) == "99000.00"

    assert client.put(
        f"/api/v1/admin/organizations/{organization_id}/rate-plans/"
        f"{other_rate_plan_id}/calendar-days/2026-09-01",
        json={"daily_rent_override": "110000"},
    ).status_code == 404

    workspace_access_state["role"] = "VIEWER"
    assert client.put(
        path,
        json={"daily_rent_override": "88000"},
    ).status_code == 403


def test_catalog_enforces_tenant_and_room_type_building_invariants() -> None:
    organization_id = str(uuid4())
    other_organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        building_a, room_type_a, _rate_a, rooms_a = add_property(
            db,
            organization_id,
            name="Building A",
        )
        building_b, room_type_b, _rate_b, _rooms_b = add_property(
            db,
            organization_id,
            name="Building B",
            room_numbers=("201",),
        )
        other_building, other_room_type, _other_rate, other_rooms = add_property(
            db,
            other_organization_id,
            name="Other Tenant",
            room_numbers=("901",),
        )
        building_a_id = building_a.id
        building_b_id = building_b.id
        room_type_a_id = room_type_a.id
        room_type_b_id = room_type_b.id
        room_a_id = rooms_a[0].id
        other_building_id = other_building.id
        other_room_type_id = other_room_type.id
        other_room_id = other_rooms[0].id

    organization_root = f"/api/v1/admin/organizations/{organization_id}"
    room_a_path = f"{organization_root}/buildings/{building_a_id}/rooms/{room_a_id}"

    wrong_nested_type = client.get(
        f"{organization_root}/buildings/{building_a_id}/room-types/{room_type_b_id}"
    )
    assert wrong_nested_type.status_code == 404
    assert client.patch(
        f"{organization_root}/buildings/{building_a_id}/room-types/{room_type_b_id}",
        json={"name": "Must not move"},
    ).status_code == 404

    cross_building_patch = client.patch(
        room_a_path,
        json={"room_type_id": room_type_b_id},
    )
    assert cross_building_patch.status_code == 400
    assert cross_building_patch.json()["detail"] == (
        "Room type does not belong to this building"
    )
    assert client.post(
        f"{organization_root}/buildings/{building_a_id}/rooms",
        json={"room_type_id": room_type_b_id, "room_number": "102"},
    ).status_code == 400

    with TestingSessionLocal() as db:
        assert db.get(Room, room_a_id).room_type_id == room_type_a_id

    assert client.get(
        f"{organization_root}/buildings/{other_building_id}"
    ).status_code == 404
    assert client.get(
        f"{organization_root}/buildings/{other_building_id}/room-types/{other_room_type_id}"
    ).status_code == 404
    assert client.get(
        f"{organization_root}/buildings/{other_building_id}/rooms/{other_room_id}"
    ).status_code == 404
    assert client.get(
        f"{organization_root}/room-operations",
        params={
            "building_id": other_building_id,
            "from_date": "2026-08-08",
            "to_date": "2026-08-09",
        },
    ).status_code == 404

    assert building_a_id != building_b_id


def test_room_operations_is_tenant_scoped_uses_strict_overlap_and_keeps_empty_rooms() -> None:
    organization_id = str(uuid4())
    other_organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        building, _room_type, rate_plan, rooms = add_property(
            db,
            organization_id,
            name="Seoul House",
            timezone_name="Asia/Seoul",
            room_numbers=("101", "102"),
        )
        _other_building, _other_type, other_rate, other_rooms = add_property(
            db,
            other_organization_id,
            name="Other House",
            room_numbers=("901",),
        )
        room = rooms[0]

        ended_at_window_start = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 8, 7, 14, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 7, 15, 0, tzinfo=timezone.utc),
            reason="ends exactly at from_date local midnight",
        )
        started_at_window_end = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 8, 8, 15, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 16, 0, tzinfo=timezone.utc),
            reason="starts exactly at to_date local midnight",
        )
        left_edge_overlap = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 8, 7, 14, 59, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 7, 15, 1, tzinfo=timezone.utc),
            reason="overlaps the left edge",
        )
        reservation_block = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 8, 8, 14, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 16, 0, tzinfo=timezone.utc),
            block_type="RESERVATION_CONFIRMED",
            reason="overlaps the right edge",
        )
        _guest, reservation = add_reservation(
            db,
            organization_id=organization_id,
            room=room,
            rate_plan=rate_plan,
            block=reservation_block,
            guest_name="Visible Guest",
        )

        cross_tenant_block = add_block(
            db,
            organization_id=other_organization_id,
            room=room,
            start_at=datetime(2026, 8, 8, 0, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 1, 0, tzinfo=timezone.utc),
            reason="must not leak",
        )
        block_with_cross_tenant_reservation = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 8, 8, 2, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 3, 0, tzinfo=timezone.utc),
            reason="block is visible but foreign guest is not",
        )
        _secret_guest, secret_reservation = add_reservation(
            db,
            organization_id=other_organization_id,
            room=room,
            rate_plan=rate_plan,
            block=block_with_cross_tenant_reservation,
            guest_name="Secret Guest",
        )
        other_tenant_room_block = add_block(
            db,
            organization_id=other_organization_id,
            room=other_rooms[0],
            start_at=datetime(2026, 8, 8, 0, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 1, 0, tzinfo=timezone.utc),
        )
        building_id = building.id
        room_id = room.id
        empty_room_id = rooms[1].id

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={"from_date": "2026-08-08", "to_date": "2026-08-09"},
    )

    assert response.status_code == 200
    body = response.json()
    assert {item["id"] for item in body["rooms"]} == {room_id, empty_room_id}
    room_body = next(item for item in body["rooms"] if item["id"] == room_id)
    assert room_body["building_id"] == building_id
    assert room_body["building_name"] == "Seoul House"
    assert room_body["asset_status"] == "AVAILABLE"
    assert room_body["sales_enabled"] is True
    assert room_body["timezone"] == "Asia/Seoul"

    block_by_id = {item["id"]: item for item in room_body["blocks"]}
    assert set(block_by_id) == {
        left_edge_overlap.id,
        reservation_block.id,
        block_with_cross_tenant_reservation.id,
    }
    assert ended_at_window_start.id not in block_by_id
    assert started_at_window_end.id not in block_by_id
    assert cross_tenant_block.id not in block_by_id
    assert other_tenant_room_block.id not in block_by_id
    assert block_by_id[reservation_block.id]["reservation_id"] == reservation.id
    assert (
        block_by_id[block_with_cross_tenant_reservation.id]["reservation_id"]
        is None
    )

    assert room_body["reservations"] == [
        {
            "id": reservation.id,
            "guest_name": "Visible Guest",
            "status": "CONFIRMED",
            "start_at": room_body["reservations"][0]["start_at"],
            "end_at": room_body["reservations"][0]["end_at"],
        }
    ]
    assert "Secret Guest" not in response.text
    assert secret_reservation.id not in response.text

    empty_room = next(item for item in body["rooms"] if item["id"] == empty_room_id)
    assert empty_room["reservations"] == []
    assert empty_room["blocks"] == []


def test_room_operations_can_create_and_cancel_manual_blocks() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        building, _room_type, _rate_plan, rooms = add_property(
            db,
            organization_id,
            name="Block House",
            timezone_name="Asia/Seoul",
        )
        room_id = rooms[0].id
        building_id = building.id

    create_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/room-operations/blocks",
        json={
            "room_id": room_id,
            "start_date": "2026-08-08",
            "end_date": "2026-08-10",
            "block_type": "OWNER_BLOCK",
            "reason": "Owner use",
        },
    )
    assert create_response.status_code == 201
    block = create_response.json()
    assert block["block_type"] == "OWNER_BLOCK"
    assert block["status"] == "ACTIVE"
    assert block["reservation_id"] is None

    overlap_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/room-operations/blocks",
        json={
            "room_id": room_id,
            "start_date": "2026-08-09",
            "end_date": "2026-08-11",
            "block_type": "OWNER_BLOCK",
        },
    )
    assert overlap_response.status_code == 409

    list_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={
            "building_id": building_id,
            "from_date": "2026-08-08",
            "to_date": "2026-08-11",
        },
    )
    assert list_response.status_code == 200
    room_body = list_response.json()["rooms"][0]
    assert [item["id"] for item in room_body["blocks"]] == [block["id"]]

    cancel_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/room-operations/blocks/{block['id']}/cancel",
        json={"reason": "Inventory reopened"},
    )
    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "CANCELLED"
    assert cancel_response.json()["reason"] == "Inventory reopened"

    replacement_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/room-operations/blocks",
        json={
            "room_id": room_id,
            "start_date": "2026-08-09",
            "end_date": "2026-08-11",
            "block_type": "MAINTENANCE",
            "reason": "Repair",
        },
    )
    assert replacement_response.status_code == 201

    workspace_access_state["role"] = "VIEWER"
    assert client.post(
        f"/api/v1/admin/organizations/{organization_id}/room-operations/blocks",
        json={
            "room_id": room_id,
            "start_date": "2026-08-12",
            "end_date": "2026-08-13",
        },
    ).status_code == 403


def test_room_operations_applies_each_buildings_local_timezone_window() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _seoul, _seoul_type, _seoul_rate, seoul_rooms = add_property(
            db,
            organization_id,
            name="Seoul",
            timezone_name="Asia/Seoul",
            room_numbers=("101",),
        )
        _new_york, _ny_type, _ny_rate, new_york_rooms = add_property(
            db,
            organization_id,
            name="New York",
            timezone_name="America/New_York",
            room_numbers=("201",),
        )
        # For 2026-08-08, this UTC interval is outside Seoul's local day
        # (15:00Z end) but inside New York's local day (04:00Z to next 04:00Z).
        seoul_outside = add_block(
            db,
            organization_id=organization_id,
            room=seoul_rooms[0],
            start_at=datetime(2026, 8, 8, 20, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 21, 0, tzinfo=timezone.utc),
        )
        new_york_inside = add_block(
            db,
            organization_id=organization_id,
            room=new_york_rooms[0],
            start_at=datetime(2026, 8, 8, 20, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 8, 8, 21, 0, tzinfo=timezone.utc),
        )
        seoul_room_id = seoul_rooms[0].id
        new_york_room_id = new_york_rooms[0].id

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={"from_date": "2026-08-08", "to_date": "2026-08-09"},
    )

    assert response.status_code == 200
    rooms = {room["id"]: room for room in response.json()["rooms"]}
    assert rooms[seoul_room_id]["building_name"] == "Seoul"
    assert rooms[new_york_room_id]["building_name"] == "New York"
    assert rooms[seoul_room_id]["blocks"] == []
    assert [block["id"] for block in rooms[new_york_room_id]["blocks"]] == [
        new_york_inside.id
    ]
    assert seoul_outside.id not in response.text


def test_room_operations_respects_dst_and_half_open_boundaries() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _building, _room_type, _rate, rooms = add_property(
            db,
            organization_id,
            name="New York DST",
            timezone_name="America/New_York",
        )
        room = rooms[0]
        ends_at_start = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 3, 8, 4, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 3, 8, 5, 0, tzinfo=timezone.utc),
        )
        inside_last_minute = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 3, 9, 3, 59, tzinfo=timezone.utc),
            end_at=datetime(2026, 3, 9, 4, 0, tzinfo=timezone.utc),
        )
        starts_at_end = add_block(
            db,
            organization_id=organization_id,
            room=room,
            start_at=datetime(2026, 3, 9, 4, 0, tzinfo=timezone.utc),
            end_at=datetime(2026, 3, 9, 5, 0, tzinfo=timezone.utc),
        )

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={"from_date": "2026-03-08", "to_date": "2026-03-09"},
    )

    assert response.status_code == 200
    block_ids = {
        block["id"]
        for room_body in response.json()["rooms"]
        for block in room_body["blocks"]
    }
    assert block_ids == {inside_last_minute.id}
    assert ends_at_start.id not in block_ids
    assert starts_at_end.id not in block_ids


@pytest.mark.parametrize(
    ("params", "expected_status"),
    [
        ({"from_date": "not-a-date", "to_date": "2026-08-09"}, 422),
        ({"from_date": "2026-08-08"}, 422),
        ({"from_date": "2026-08-08", "to_date": "2026-08-08"}, 400),
        ({"from_date": "2026-08-09", "to_date": "2026-08-08"}, 400),
        (
            {
                "building_id": "not-a-uuid",
                "from_date": "2026-08-08",
                "to_date": "2026-08-09",
            },
            422,
        ),
    ],
)
def test_room_operations_validates_date_window(
    params: dict[str, str],
    expected_status: int,
) -> None:
    organization_id = str(uuid4())
    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params=params,
    )
    assert response.status_code == expected_status


def test_room_operations_returns_empty_rooms_for_an_existing_empty_building() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        building, _room_type, _rate, _rooms = add_property(
            db,
            organization_id,
            name="Empty Building",
            room_numbers=(),
        )
        building_id = building.id

    response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={
            "building_id": building_id,
            "from_date": "2026-08-08",
            "to_date": "2026-08-09",
        },
    )
    assert response.status_code == 200
    assert response.json() == {"rooms": []}


def test_catalog_and_room_operations_still_require_authentication() -> None:
    organization_id = str(uuid4())
    building_id = str(uuid4())
    secured_app = create_app()
    secured_app.dependency_overrides[get_db] = override_get_db
    secured_client = TestClient(secured_app)

    assert secured_client.get(
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}"
    ).status_code == 401
    assert secured_client.get(
        f"/api/v1/admin/organizations/{organization_id}/room-operations",
        params={"from_date": "2026-08-08", "to_date": "2026-08-09"},
    ).status_code == 401
