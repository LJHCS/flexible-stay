from __future__ import annotations

from collections.abc import Generator
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.models import (
    Building,
    Room,
    RoomType,
    User,
    Workspace,
    WorkspaceMembership,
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
actor_user_id = "00000000-0000-0000-0000-000000000099"


def override_get_db() -> Generator[Session, None, None]:
    with TestingSessionLocal() as db:
        yield db


def override_workspace_access(organization_id: str):
    return SimpleNamespace(
        organization_id=organization_id,
        user=SimpleNamespace(id=actor_user_id),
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


def add_workspace(db: Session, workspace_id: str) -> tuple[Workspace, User]:
    workspace = Workspace(
        id=workspace_id,
        slug="jinsung-stay",
        name="진성 스테이",
        kind="BUSINESS",
        status="ACTIVE",
        business_number="123-45-67890",
        contact_name="김민준",
        contact_phone="010-1234-5678",
        contact_email="operator@example.com",
    )
    user = User(
        id=actor_user_id,
        email="owner@example.com",
        email_normalized="owner@example.com",
        name="Owner",
        status="ACTIVE",
    )
    db.add_all([workspace, user])
    db.flush()
    db.add(
        WorkspaceMembership(
            workspace_id=workspace.id,
            user_id=user.id,
            role="OWNER",
            status="ACTIVE",
        )
    )
    db.flush()
    return workspace, user


def add_rooms(db: Session, workspace_id: str) -> None:
    building = Building(
        organization_id=workspace_id,
        name="Billing House",
        address="Seoul",
        timezone="Asia/Seoul",
        status="ACTIVE",
    )
    db.add(building)
    db.flush()
    room_type = RoomType(
        building_id=building.id,
        name="Studio",
        capacity=2,
    )
    db.add(room_type)
    db.flush()
    db.add_all(
        [
            Room(
                building_id=building.id,
                room_type_id=room_type.id,
                room_number="101",
                status="AVAILABLE",
                is_published=True,
            ),
            Room(
                building_id=building.id,
                room_type_id=room_type.id,
                room_number="102",
                status="RETIRED",
                is_published=False,
            ),
        ]
    )
    db.flush()


def test_workspace_profile_can_be_read_and_updated_with_management_access() -> None:
    workspace_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        add_workspace(db, workspace_id)

    path = f"/api/v1/admin/organizations/{workspace_id}/workspace/profile"
    response = client.get(path)
    assert response.status_code == 200
    assert response.json()["name"] == "진성 스테이"
    assert response.json()["business_number"] == "123-45-67890"

    update_response = client.patch(
        path,
        json={
            "name": "진성 코리빙",
            "contact_name": "이지원",
            "contact_email": "support@example.com",
        },
    )
    assert update_response.status_code == 200
    assert update_response.json()["name"] == "진성 코리빙"
    assert update_response.json()["contact_name"] == "이지원"
    assert update_response.json()["contact_email"] == "support@example.com"

    workspace_access_state["role"] = "VIEWER"
    assert client.get(path).status_code == 200
    assert client.patch(path, json={"name": "Forbidden"}).status_code == 403


def test_workspace_members_list_and_invite_are_tenant_scoped() -> None:
    workspace_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        add_workspace(db, workspace_id)

    list_path = f"/api/v1/admin/organizations/{workspace_id}/workspace/members"
    list_response = client.get(list_path)
    assert list_response.status_code == 200
    assert [member["email"] for member in list_response.json()] == [
        "owner@example.com"
    ]

    invite_response = client.post(
        f"{list_path}/invitations",
        json={"email": "Staff@Example.com", "role": "STAFF"},
    )
    assert invite_response.status_code == 201
    body = invite_response.json()
    assert body["email"] == "staff@example.com"
    assert body["role"] == "STAFF"
    assert body["status"] == "INVITED"

    assert client.post(
        f"{list_path}/invitations",
        json={"email": "staff@example.com", "role": "VIEWER"},
    ).status_code == 409

    workspace_access_state["role"] = "VIEWER"
    assert client.get(list_path).status_code == 200
    assert client.post(
        f"{list_path}/invitations",
        json={"email": "viewer@example.com", "role": "VIEWER"},
    ).status_code == 403


def test_workspace_notification_preferences_are_persisted() -> None:
    workspace_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        add_workspace(db, workspace_id)

    path = f"/api/v1/admin/organizations/{workspace_id}/workspace/notifications"
    response = client.get(path)
    assert response.status_code == 200
    preferences = response.json()
    assert {preference["id"] for preference in preferences} == {
        "reservation",
        "move",
        "listing",
        "billing",
    }

    preferences[0]["email"] = False
    preferences[0]["sms"] = False
    update_response = client.patch(path, json={"preferences": preferences})
    assert update_response.status_code == 200
    assert update_response.json()[0]["email"] is False
    assert client.get(path).json()[0]["sms"] is False


def test_workspace_billing_derives_active_room_count() -> None:
    workspace_id = str(uuid4())
    with TestingSessionLocal.begin() as db:
        add_workspace(db, workspace_id)
        add_rooms(db, workspace_id)

    response = client.get(
        f"/api/v1/admin/organizations/{workspace_id}/workspace/billing"
    )
    assert response.status_code == 200
    body = response.json()
    assert body["subscription"]["plan_name"] == "Operator Growth"
    assert body["subscription"]["active_rooms"] == 1
    assert body["invoices"] == []
