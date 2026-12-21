from collections.abc import Generator
from datetime import timedelta
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.base import utcnow
from app.db.models import ListingReview, Reservation, RoomScheduleBlock
from app.db.session import get_db
from app.domains.auth.dependencies import require_workspace_access
from app.main import app


engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


def override_get_db() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def override_workspace_access(organization_id: str):
    return SimpleNamespace(
        organization_id=organization_id,
        user=SimpleNamespace(id="00000000-0000-0000-0000-000000000099"),
        membership=SimpleNamespace(role="OWNER"),
    )


app.dependency_overrides[get_db] = override_get_db
app.dependency_overrides[require_workspace_access] = override_workspace_access
client = TestClient(app)


def setup_function() -> None:
    client.cookies.clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def csrf_token() -> str:
    response = client.get("/api/v1/auth/csrf")
    assert response.status_code == 200
    return response.json()["csrfToken"]


def signup_consumer(email: str = "guest@example.com") -> str:
    token = csrf_token()
    response = client.post(
        "/api/v1/auth/signup",
        json={
            "name": "Guest User",
            "email": email,
            "password": "valid-password-123",
            "portal": "consumer",
            "termsAccepted": True,
            "privacyAccepted": True,
        },
        headers={"X-CSRF-Token": token},
    )
    assert response.status_code == 201
    return response.json()["accessToken"]


def create_catalog() -> tuple[str, str, str]:
    organization_id = str(uuid4())
    building_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings",
        json={
            "name": "Jinsung Building",
            "address": "Seoul",
            "timezone": "Asia/Seoul",
            "status": "ACTIVE",
        },
    )
    assert building_response.status_code == 201
    building_id = building_response.json()["id"]

    room_type_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
        json={
            "name": "Studio A",
            "capacity": 2,
            "area": "23.5",
            "rate_plan": {
                "name": "Default",
                "base_daily_rent": "100000",
                "default_deposit": "500000",
                "default_cleaning_fee": "70000",
                "status": "ACTIVE",
                "stay_rules": [
                    {
                        "name": "30 nights",
                        "min_stay_days": 30,
                        "discount_rate": "10",
                    }
                ],
            },
        },
    )
    assert room_type_response.status_code == 201
    room_type_id = room_type_response.json()["id"]

    room_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
        json={
            "room_type_id": room_type_id,
            "room_number": "401",
            "floor": "4",
            "status": "AVAILABLE",
            "is_published": True,
        },
    )
    assert room_response.status_code == 201
    approve_listing(organization_id, building_id, room_type_id)
    return organization_id, building_id, room_type_id


def approve_listing(organization_id: str, building_id: str, room_type_id: str) -> None:
    db = TestingSessionLocal()
    try:
        db.add(
            ListingReview(
                organization_id=organization_id,
                building_id=building_id,
                room_type_id=room_type_id,
                status="APPROVED",
                risk_level="LOW",
                checks=[
                    {"id": "basics", "label": "기본 정보", "passed": True},
                    {"id": "pricing", "label": "가격과 정책", "passed": True},
                    {"id": "rooms", "label": "판매 가능 객실", "passed": True},
                    {"id": "content", "label": "공개 콘텐츠", "passed": True},
                ],
            )
        )
        db.commit()
    finally:
        db.close()


def test_admin_can_create_initial_catalog_with_room_numbers() -> None:
    organization_id = str(uuid4())
    response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/catalog/initial-setup",
        json={
            "building": {
                "name": "Jinsung Building",
                "region": "Seoul Seongsu",
                "address": "Seoul, Seongdong-gu",
                "timezone": "Asia/Seoul",
            },
            "room_types": [
                {
                    "name": "Studio A",
                    "capacity": 2,
                    "area": "23.5",
                    "rate_plan": {
                        "name": "Default",
                        "base_daily_rent": "100000",
                        "default_deposit": "500000",
                        "default_cleaning_fee": "70000",
                        "status": "ACTIVE",
                    },
                    "rooms": [
                        {"room_number": "401", "floor": "4"},
                        {"room_number": "402", "floor": "4"},
                    ],
                }
            ],
        },
    )

    assert response.status_code == 201
    catalog = response.json()
    assert catalog["building"]["neighborhood"] == "Seoul Seongsu"
    assert catalog["room_types"][0]["name"] == "Studio A"
    assert catalog["room_count"] == 2
    assert {room["room_number"] for room in catalog["rooms"]} == {"401", "402"}
    approve_listing(
        organization_id,
        catalog["building"]["id"],
        catalog["room_types"][0]["id"],
    )

    availability_response = client.get(
        "/api/v1/public/availability",
        params={
            "organization_id": organization_id,
            "room_type_id": catalog["room_types"][0]["id"],
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
        },
    )
    assert availability_response.status_code == 200
    assert availability_response.json()["results"][0]["available_room_count"] == 2


def test_public_availability_and_booking_require_approved_listing() -> None:
    organization_id = str(uuid4())
    building_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings",
        json={
            "name": "Hidden Building",
            "address": "Seoul",
            "timezone": "Asia/Seoul",
            "status": "ACTIVE",
        },
    )
    assert building_response.status_code == 201
    building_id = building_response.json()["id"]
    room_type_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}/room-types",
        json={
            "name": "Hidden Studio",
            "capacity": 2,
            "rate_plan": {
                "name": "Default",
                "base_daily_rent": "100000",
                "status": "ACTIVE",
            },
        },
    )
    assert room_type_response.status_code == 201
    room_type_id = room_type_response.json()["id"]
    room_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/buildings/{building_id}/rooms",
        json={
            "room_type_id": room_type_id,
            "room_number": "501",
            "status": "AVAILABLE",
            "is_published": True,
        },
    )
    assert room_response.status_code == 201

    availability_response = client.get(
        "/api/v1/public/availability",
        params={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
        },
    )
    assert availability_response.status_code == 200
    assert availability_response.json()["results"] == []

    request_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert request_response.status_code == 404


def test_append_inventory_to_existing_building_without_overwriting_rooms() -> None:
    org = str(uuid4())
    base = f"/api/v1/admin/organizations/{org}/buildings"
    building = client.post(base, json={"name": "Seoul", "address": "Center"}).json()
    path = f"{base}/{building['id']}"

    def group(name, number):
        return {
            "name": name, "capacity": 2,
            "rate_plan": {"name": "Daily", "base_daily_rent": "90000"},
            "rooms": [{"room_number": number, "floor": "3"}],
        }

    payload = {"room_types": [group("A", "301"), group("B", "302")]}
    assert client.post(path + "/inventory", json=payload).status_code == 201
    rejected = {"room_types": [group("C", "303"), group("D", " 301 ")]}
    assert client.post(path + "/inventory", json=rejected).status_code == 409
    assert client.post(path.replace(org, str(uuid4())) + "/inventory", json=payload).status_code == 404
    assert len(client.get(path + "/rooms").json()) == 2
    assert len(client.get(path + "/room-types").json()) == 2
    more = client.post(path + "/inventory", json={"room_types": [group("E", "304")]})
    assert more.status_code == 201
    assert more.json()["building"]["id"] == building["id"]
    assert more.json()["room_count"] == 1
    assert {r["room_number"] for r in client.get(path + "/rooms").json()} == {"301", "302", "304"}
    assert len(client.get(base).json()) == 1


def test_initial_catalog_rejects_duplicate_room_numbers() -> None:
    organization_id = str(uuid4())
    response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/catalog/initial-setup",
        json={
            "building": {
                "name": "Jinsung Building",
                "region": "Seoul Seongsu",
                "address": "Seoul, Seongdong-gu",
            },
            "room_types": [
                {
                    "name": "Studio A",
                    "capacity": 2,
                    "rooms": [
                        {"room_number": "401", "floor": "4"},
                        {"room_number": "401", "floor": "4"},
                    ],
                }
            ],
        },
    )

    assert response.status_code == 400
    assert "Duplicate room numbers" in response.json()["detail"]


def test_guest_can_request_available_room_and_operator_can_approve() -> None:
    organization_id, _building_id, room_type_id = create_catalog()

    available_response = client.get(
        "/api/v1/public/availability",
        params={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
        },
    )
    assert available_response.status_code == 200
    assert available_response.json()["results"][0]["available_room_count"] == 1

    request_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {
                "name": "Guest One",
                "email": "guest@example.com",
                "phone": "010-0000-0000",
            },
        },
    )
    assert request_response.status_code == 201
    reservation = request_response.json()
    assert reservation["status"] == "REQUESTED"
    assert reservation["total_charge_amount"] == "1470000.00"

    blocked_response = client.get(
        "/api/v1/public/availability",
        params={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
        },
    )
    assert blocked_response.status_code == 200
    assert blocked_response.json()["results"] == []

    approve_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation['id']}/approve",
        json={"reason": "dates rechecked"},
    )
    assert approve_response.status_code == 200
    assert approve_response.json()["status"] == "CONFIRMED"
    ops = f"/api/v1/admin/organizations/{organization_id}/operations"
    bill = client.get(ops).json()["charges"][0]
    assert bill["reservationId"] == reservation["id"]
    assert bill["amount"] == 1470000
    assert bill["deposit"] > 0
    path = f"{ops}/charges/{bill['id']}/payments"
    assert client.post(path, json={"amount": 50000}).status_code == 200
    assert client.post(path, json={"amount": 1470000}).status_code == 422
    assert client.get(ops).json()["charges"][0]["payments"][0]["amount"] == 50000


def test_operator_can_check_in_check_out_and_cancel_reservations() -> None:
    organization_id, _building_id, room_type_id = create_catalog()

    policy = f"/api/v1/admin/organizations/{organization_id}/workspace/policy"
    assert client.get(policy).json()["cleaningTaskAutomation"] is False
    assert client.patch(policy, json={"cleaningTaskAutomation": True}).status_code == 200
    request_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert request_response.status_code == 201
    reservation_id = request_response.json()["id"]

    approve_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/approve",
        json={"reason": "ready"},
    )
    assert approve_response.status_code == 200
    assert approve_response.json()["status"] == "CONFIRMED"

    check_in_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/check-in",
        json={"reason": "arrived"},
    )
    assert check_in_response.status_code == 200
    assert check_in_response.json()["status"] == "CHECKED_IN"
    assert check_in_response.json()["checked_in_at"] is not None

    check_out_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/check-out",
        json={"reason": "departed"},
    )
    assert check_out_response.status_code == 200
    assert check_out_response.json()["status"] == "CHECKED_OUT"
    assert check_out_response.json()["checked_out_at"] is not None
    tasks = client.get(f"/api/v1/admin/organizations/{organization_id}/operations").json()["tasks"]
    assert len(tasks) == 1 and tasks[0]["category"] == "청소"
    assert tasks[0]["status"] == "open"


    with TestingSessionLocal() as db:
        reservation = db.scalar(select(Reservation).where(Reservation.id == reservation_id))
        assert reservation is not None
        block = db.scalar(
            select(RoomScheduleBlock).where(
                RoomScheduleBlock.id == reservation.room_schedule_block_id
            )
        )
        assert block is not None
        assert block.status == "COMPLETED"

    late_cancel = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/cancel",
        json={"reason": "too late"},
    )
    assert late_cancel.status_code == 409

    cancelable_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-12",
            "check_out_date": "2026-09-14",
            "guests": 1,
            "guest": {"name": "Guest Two"},
        },
    )
    assert cancelable_response.status_code == 201
    cancelable_id = cancelable_response.json()["id"]

    cancel_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{cancelable_id}/cancel",
        json={"reason": "operator cancelled"},
    )
    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "CANCELLED"
    assert cancel_response.json()["cancellation_reason"] == "operator cancelled"


def test_guest_cannot_request_overlapping_hold() -> None:
    organization_id, _building_id, room_type_id = create_catalog()

    first_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert first_response.status_code == 201

    second_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-05",
            "check_out_date": "2026-09-12",
            "guests": 1,
            "guest": {"name": "Guest Two"},
        },
    )
    assert second_response.status_code == 409


def test_approval_conflict_creates_schedule_conflict_exception() -> None:
    organization_id, _building_id, room_type_id = create_catalog()
    request_response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert request_response.status_code == 201
    reservation_id = request_response.json()["id"]

    db = TestingSessionLocal()
    try:
        reservation = db.scalar(select(Reservation).where(Reservation.id == reservation_id))
        assert reservation is not None
        hold = db.scalar(
            select(RoomScheduleBlock).where(
                RoomScheduleBlock.id == reservation.room_schedule_block_id
            )
        )
        assert hold is not None
        db.add(
            RoomScheduleBlock(
                organization_id=organization_id,
                room_id=reservation.room_id,
                block_type="OWNER_BLOCK",
                start_at=hold.start_at,
                end_at=hold.end_at,
                status="ACTIVE",
                reason="manual conflict",
            )
        )
        db.commit()
    finally:
        db.close()

    approve_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/approve",
        json={"reason": "dates rechecked"},
    )
    assert approve_response.status_code == 409

    exceptions_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/exceptions"
    )
    assert exceptions_response.status_code == 200
    types = {item["exception_type"] for item in exceptions_response.json()}
    assert "SCHEDULE_CONFLICT" in types


def test_idempotency_key_returns_existing_reservation() -> None:
    organization_id, _building_id, room_type_id = create_catalog()
    payload = {
        "organization_id": organization_id,
        "room_type_id": room_type_id,
        "check_in_date": "2026-09-01",
        "check_out_date": "2026-09-10",
        "guests": 1,
        "idempotency_key": "booking-form-submit-1",
        "guest": {"name": "Guest One"},
    }

    first_response = client.post("/api/v1/public/reservation-requests", json=payload)
    second_response = client.post("/api/v1/public/reservation-requests", json=payload)

    assert first_response.status_code == 201
    assert second_response.status_code == 201
    assert first_response.json()["id"] == second_response.json()["id"]


def test_expire_holds_marks_reservation_and_block_expired() -> None:
    organization_id, _building_id, room_type_id = create_catalog()
    response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert response.status_code == 201
    reservation_id = response.json()["id"]

    db = TestingSessionLocal()
    try:
        reservation = db.scalar(select(Reservation).where(Reservation.id == reservation_id))
        assert reservation is not None
        block = db.scalar(
            select(RoomScheduleBlock).where(
                RoomScheduleBlock.id == reservation.room_schedule_block_id
            )
        )
        assert block is not None
        block.expires_at = utcnow() - timedelta(minutes=1)
        db.commit()
    finally:
        db.close()

    expire_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/reservations/expire-holds"
    )
    assert expire_response.status_code == 200
    assert expire_response.json()["expired_count"] == 1

    db = TestingSessionLocal()
    try:
        reservation = db.scalar(select(Reservation).where(Reservation.id == reservation_id))
        assert reservation is not None
        assert reservation.status == "EXPIRED"
        block = db.scalar(
            select(RoomScheduleBlock).where(
                RoomScheduleBlock.id == reservation.room_schedule_block_id
            )
        )
        assert block is not None
        assert block.status == "EXPIRED"
    finally:
        db.close()


def test_exception_queue_includes_pending_reservation() -> None:
    organization_id, _building_id, room_type_id = create_catalog()
    response = client.post(
        "/api/v1/public/reservation-requests",
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 1,
            "guest": {"name": "Guest One"},
        },
    )
    assert response.status_code == 201

    exceptions_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/exceptions"
    )
    assert exceptions_response.status_code == 200
    types = {item["exception_type"] for item in exceptions_response.json()}
    assert "RESERVATION_APPROVAL_PENDING" in types


def test_consumer_can_list_view_and_cancel_own_booking() -> None:
    access_token = signup_consumer()
    organization_id, _building_id, room_type_id = create_catalog()
    headers = {"Authorization": f"Bearer {access_token}"}

    request_response = client.post(
        "/api/v1/public/reservation-requests",
        headers=headers,
        json={
            "organization_id": organization_id,
            "room_type_id": room_type_id,
            "check_in_date": "2026-09-01",
            "check_out_date": "2026-09-10",
            "guests": 2,
            "guest": {
                "name": "Guest User",
                "email": "guest@example.com",
                "phone": "010-0000-0000",
            },
        },
    )
    assert request_response.status_code == 201
    reservation_id = request_response.json()["id"]

    assert client.get("/api/v1/consumer/bookings").status_code == 401

    list_response = client.get("/api/v1/consumer/bookings", headers=headers)
    assert list_response.status_code == 200
    bookings = list_response.json()
    assert len(bookings) == 1
    assert bookings[0]["id"] == reservation_id
    assert bookings[0]["guests"] == 2
    assert bookings[0]["status"] == "REQUESTED"

    detail_response = client.get(
        f"/api/v1/consumer/bookings/{reservation_id}",
        headers=headers,
    )
    assert detail_response.status_code == 200
    assert detail_response.json()["room_type_name"] == "Studio A"

    cancel_response = client.post(
        f"/api/v1/consumer/bookings/{reservation_id}/cancel",
        headers=headers,
        json={"reason": "plans changed"},
    )
    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "CANCELLED"
    assert cancel_response.json()["cancellation_reason"] == "plans changed"

    second_cancel = client.post(
        f"/api/v1/consumer/bookings/{reservation_id}/cancel",
        headers=headers,
        json={"reason": "again"},
    )
    assert second_cancel.status_code == 409
