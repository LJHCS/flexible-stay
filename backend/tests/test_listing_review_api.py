from __future__ import annotations

from collections.abc import Generator
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.models import Building, ListingReview, RatePlan, Room, RoomType, Workspace
from app.db.session import get_db
from app.domains.auth.dependencies import require_platform_access, require_workspace_access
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
workspace_access_state = {
    "role": "OWNER",
    "user_id": "00000000-0000-0000-0000-000000000099",
}
platform_access_state = {
    "user_id": "00000000-0000-0000-0000-000000000088",
}


def override_get_db() -> Generator[Session, None, None]:
    with TestingSessionLocal() as db:
        yield db


def override_workspace_access(organization_id: str):
    return SimpleNamespace(
        organization_id=organization_id,
        user=SimpleNamespace(id=workspace_access_state["user_id"]),
        membership=SimpleNamespace(role=workspace_access_state["role"]),
    )


def override_platform_access():
    return SimpleNamespace(
        user=SimpleNamespace(id=platform_access_state["user_id"]),
        staff_role=SimpleNamespace(role="REVIEWER"),
    )


api_app = create_app()
api_app.dependency_overrides[get_db] = override_get_db
api_app.dependency_overrides[require_workspace_access] = override_workspace_access
api_app.dependency_overrides[require_platform_access] = override_platform_access
client = TestClient(api_app)


def setup_function() -> None:
    workspace_access_state["role"] = "OWNER"
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def add_workspace_catalog(
    db: Session,
    *,
    organization_id: str,
    complete: bool = True,
) -> tuple[Building, RoomType]:
    workspace = Workspace(
        id=organization_id,
        slug=f"workspace-{organization_id[:8]}",
        name="Jinsung Stay",
        kind="BUSINESS",
        status="ACTIVE",
    )
    db.add(workspace)
    building = Building(
        organization_id=organization_id,
        name="Jinsung Building",
        address="Seoul",
        timezone="Asia/Seoul",
        overview="Public introduction",
        status="ACTIVE",
    )
    db.add(building)
    db.flush()
    room_type = RoomType(
        building_id=building.id,
        name="Studio A",
        capacity=2,
        facility=[{"name": "Private bath"}],
    )
    db.add(room_type)
    db.flush()
    if complete:
        db.add(
            RatePlan(
                room_type_id=room_type.id,
                name="Default",
                base_daily_rent=100000,
                default_deposit=500000,
                default_cleaning_fee=70000,
                status="ACTIVE",
            )
        )
        db.add(
            Room(
                building_id=building.id,
                room_type_id=room_type.id,
                room_number="401",
                floor="4",
                status="AVAILABLE",
                is_published=True,
            )
        )
    db.flush()
    return building, room_type


def test_operator_can_submit_ready_listing_and_see_review_status() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _building, room_type = add_workspace_catalog(
            db,
            organization_id=organization_id,
            complete=True,
        )
        room_type_id = room_type.id

    list_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews"
    )
    assert list_response.status_code == 200
    listing = list_response.json()[0]
    assert listing["id"] == room_type_id
    assert listing["status"] == "READY"
    assert listing["completeness"] == 100
    assert listing["review_id"] is None

    submit_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews",
        json={"room_type_id": room_type_id},
    )
    assert submit_response.status_code == 201
    submitted = submit_response.json()
    assert submitted["status"] == "IN_REVIEW"
    assert submitted["review_id"]
    assert all(check["passed"] for check in submitted["checks"])

    duplicate_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews",
        json={"room_type_id": room_type_id},
    )
    assert duplicate_response.status_code == 201
    assert duplicate_response.json()["review_id"] == submitted["review_id"]

    with TestingSessionLocal() as db:
        assert len(list(db.scalars(select(ListingReview)))) == 1


def test_incomplete_listing_cannot_be_submitted() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _building, room_type = add_workspace_catalog(
            db,
            organization_id=organization_id,
            complete=False,
        )
        room_type_id = room_type.id

    list_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews"
    )
    assert list_response.status_code == 200
    listing = list_response.json()[0]
    assert listing["status"] == "DRAFT"
    assert listing["completeness"] == 50
    failed_checks = {check["id"] for check in listing["checks"] if not check["passed"]}
    assert failed_checks == {"pricing", "rooms"}

    submit_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews",
        json={"room_type_id": room_type_id},
    )
    assert submit_response.status_code == 400


def test_ops_can_review_operator_submission_and_operator_status_updates() -> None:
    organization_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        _building, room_type = add_workspace_catalog(
            db,
            organization_id=organization_id,
            complete=True,
        )
        room_type_id = room_type.id

    submit_response = client.post(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews",
        json={"room_type_id": room_type_id},
    )
    review_id = submit_response.json()["review_id"]

    ops_list_response = client.get("/api/v1/ops/listing-reviews")
    assert ops_list_response.status_code == 200
    ops_review = ops_list_response.json()[0]
    assert ops_review["id"] == review_id
    assert ops_review["workspace_name"] == "Jinsung Stay"
    assert ops_review["listing_name"] == "Jinsung Building · Studio A"
    assert ops_review["status"] == "PENDING"

    decision_response = client.post(
        f"/api/v1/ops/listing-reviews/{review_id}/decision",
        json={"status": "APPROVED", "note": "공개 기준 확인 완료"},
    )
    assert decision_response.status_code == 200
    assert decision_response.json()["status"] == "APPROVED"
    assert decision_response.json()["reviewer_note"] == "공개 기준 확인 완료"

    operator_list_response = client.get(
        f"/api/v1/admin/organizations/{organization_id}/listing-reviews"
    )
    assert operator_list_response.status_code == 200
    listing = operator_list_response.json()[0]
    assert listing["status"] == "APPROVED"
    assert listing["review_note"] == "공개 기준 확인 완료"
