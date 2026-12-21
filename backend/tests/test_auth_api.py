from collections.abc import Generator
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, settings
from app.db.base import Base
from app.db.models import (
    AuthRefreshSession,
    LocalCredential,
    PlatformStaffRole,
    User,
    UserPolicyConsent,
    Workspace,
    WorkspaceMembership,
)
from app.db.session import get_db
from app.domains.auth.dependencies import (
    AuthenticatedPrincipal,
    require_workspace_access,
    require_workspace_management_access,
    require_workspace_operation_access,
)
from app.domains.auth.security import decode_access_token
from app.main import create_app
from app.scripts.bootstrap_admin_auth import (
    ADMIN_EMAIL,
    ADMIN_WORKSPACE_ID,
    bootstrap_admin_auth,
)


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
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


test_app = create_app()
test_app.dependency_overrides[get_db] = override_get_db
client = TestClient(test_app)


def setup_function() -> None:
    client.cookies.clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def csrf_token(test_client: TestClient = client) -> str:
    response = test_client.get("/api/v1/auth/csrf")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    return response.json()["csrfToken"]


def signup_payload(email: str = "guest@example.com") -> dict[str, object]:
    return {
        "name": "Guest User",
        "email": email,
        "password": "valid-password-123",
        "portal": "consumer",
        "termsAccepted": True,
        "privacyAccepted": True,
    }


def test_signup_uses_postgresql_ready_identity_models_and_camel_case_contract() -> None:
    without_csrf = client.post("/api/v1/auth/signup", json=signup_payload())
    assert without_csrf.status_code == 403

    token = csrf_token()
    response = client.post(
        "/api/v1/auth/signup",
        json=signup_payload("GUEST@Example.COM"),
        headers={"X-CSRF-Token": token},
    )
    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"accessToken", "tokenType", "expiresIn", "identity"}
    assert body["tokenType"] == "bearer"
    assert body["identity"]["email"] == "guest@example.com"
    assert body["identity"]["workspaceMemberships"] == []
    assert body["identity"]["opsAccess"] is None
    assert settings.auth_refresh_cookie_name not in body
    assert decode_access_token(body["accessToken"])["portal"] == "consumer"

    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['accessToken']}"},
    )
    assert me.status_code == 200
    assert me.json()["id"] == body["identity"]["id"]

    with TestingSessionLocal() as db:
        user = db.scalar(select(User))
        assert user is not None
        credential = db.get(LocalCredential, user.id)
        assert credential is not None
        assert credential.password_hash.startswith("$argon2id$")
        assert credential.password_hash != "valid-password-123"
        assert db.scalar(
            select(func.count()).select_from(UserPolicyConsent)
        ) == 2
        refresh_session = db.scalar(select(AuthRefreshSession))
        assert refresh_session is not None
        assert refresh_session.portal == "consumer"
        assert len(refresh_session.token_hash) == 64

    duplicate = client.post(
        "/api/v1/auth/signup",
        json=signup_payload("guest@example.com"),
        headers={"X-CSRF-Token": token},
    )
    assert duplicate.status_code == 409


def test_password_change_checks_both_proofs_and_rotates_all_sessions() -> None:
    path = "/api/v1/auth/change-password"
    csrf = {"X-CSRF-Token": csrf_token()}
    signup = signup_payload()
    signup["portal"] = "operator"
    first = client.post("/api/v1/auth/signup", json=signup, headers=csrf).json()
    bearer = {"Authorization": f"Bearer {first['accessToken']}"}
    headers = {**csrf, **bearer}
    update = {"currentPassword": signup["password"], "newPassword": "new-test-secret!"}
    assert client.post(path, json=update, headers=bearer).status_code == 403
    assert client.post(path, json=update, headers=csrf).status_code == 401
    for invalid in ("short", "        ", signup["password"], "x" * 1025, None):
        body = {**update, "newPassword": invalid} if invalid else {"currentPassword": signup["password"]}
        response = client.post(path, json=body, headers=headers)
        assert response.status_code == 422
        assert signup["password"] not in response.text
    wrong = client.post(path, json={**update, "currentPassword": "wrong"}, headers=headers)
    assert wrong.status_code == 400
    with TestingSessionLocal() as db:
        assert db.scalar(select(LocalCredential.failed_attempts)) == 1

    other = TestClient(test_app)
    other_csrf = {"X-CSRF-Token": csrf_token(other)}
    login = {"identifier": signup["email"], "password": signup["password"], "portal": "consumer"}
    second = other.post("/api/v1/auth/login", json=login, headers=other_csrf).json()
    old_cookie = client.cookies[settings.auth_refresh_cookie_name]
    changed = client.post(path, json=update, headers=headers)
    assert changed.status_code == 200
    assert changed.headers["cache-control"] == "no-store"
    assert client.cookies[settings.auth_refresh_cookie_name] != old_cookie
    token = changed.json()["accessToken"]
    assert decode_access_token(token)["portal"] == "operator"
    for session in (first, second):
        old = {"Authorization": f"Bearer {session['accessToken']}"}
        assert client.get("/api/v1/auth/me", headers=old).status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert other.post("/api/v1/auth/refresh", headers=other_csrf).status_code == 401
    assert client.post("/api/v1/auth/refresh", headers=csrf).status_code == 200
    assert other.post("/api/v1/auth/login", json=login, headers=other_csrf).status_code == 401
    login["password"] = update["newPassword"]
    assert other.post("/api/v1/auth/login", json=login, headers=other_csrf).status_code == 200


def test_refresh_rotates_opaque_cookie_and_reuse_revokes_the_family() -> None:
    token = csrf_token()
    signup = client.post(
        "/api/v1/auth/signup",
        json=signup_payload(),
        headers={"X-CSRF-Token": token},
    )
    assert signup.status_code == 201
    original_refresh = client.cookies.get(settings.auth_refresh_cookie_name)
    assert original_refresh

    refreshed = client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": token},
    )
    assert refreshed.status_code == 200
    rotated_refresh = client.cookies.get(settings.auth_refresh_cookie_name)
    assert rotated_refresh and rotated_refresh != original_refresh

    replay_client = TestClient(test_app)
    replay_token = csrf_token(replay_client)
    replay_client.cookies.set(
        settings.auth_refresh_cookie_name,
        original_refresh,
        path=settings.auth_cookie_path,
    )
    replay = replay_client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": replay_token},
    )
    assert replay.status_code == 401

    family_is_revoked = client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": token},
    )
    assert family_is_revoked.status_code == 401


def test_admin_alias_is_development_only_and_platform_role_is_separate(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "allow_admin_auth_bootstrap", True)
    monkeypatch.setattr(settings, "admin_auth_email", ADMIN_EMAIL)

    with TestingSessionLocal.begin() as db:
        result = bootstrap_admin_auth(
            db,
            password="admin",
            environment="development",
            explicitly_allowed=True,
        )
    assert result.workspace_id == ADMIN_WORKSPACE_ID
    assert result.platform_roles_created == 0

    token = csrf_token()
    operator_login = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "admin",
            "password": "admin",
            "portal": "operator",
        },
        headers={"X-CSRF-Token": token},
    )
    assert operator_login.status_code == 200
    assert decode_access_token(operator_login.json()["accessToken"])["portal"] == "operator"
    assert operator_login.json()["identity"]["portal"] == "operator"
    membership = operator_login.json()["identity"]["workspaceMemberships"][0]
    assert membership["workspace"]["id"] == ADMIN_WORKSPACE_ID
    assert membership["role"] == "OWNER"
    assert operator_login.json()["identity"]["opsAccess"] is None

    ops_denied = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "admin",
            "password": "admin",
            "portal": "ops",
        },
        headers={"X-CSRF-Token": token},
    )
    assert ops_denied.status_code == 401

    with TestingSessionLocal.begin() as db:
        second = bootstrap_admin_auth(
            db,
            password="admin",
            environment="development",
            explicitly_allowed=True,
            include_platform_super_admin=True,
        )
    assert second.users_created == 0
    assert second.workspaces_created == 0
    assert second.platform_roles_created == 1

    ops_allowed = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "admin",
            "password": "admin",
            "portal": "ops",
        },
        headers={"X-CSRF-Token": token},
    )
    assert ops_allowed.status_code == 200
    assert ops_allowed.json()["identity"]["portal"] == "ops"
    assert ops_allowed.json()["identity"]["opsAccess"]["role"] == "SUPER_ADMIN"

    # Turning off the development switch also blocks the reserved account's
    # real email, so a dev database cannot carry admin/admin into production.
    monkeypatch.setattr(settings, "allow_admin_auth_bootstrap", False)
    disabled_admin = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": ADMIN_EMAIL,
            "password": "admin",
            "portal": "operator",
        },
        headers={"X-CSRF-Token": token},
    )
    assert disabled_admin.status_code == 401


def test_workspace_access_requires_operator_realm_and_active_membership(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "allow_admin_auth_bootstrap", True)
    with TestingSessionLocal.begin() as db:
        bootstrap_admin_auth(
            db,
            password="admin",
            environment="development",
            explicitly_allowed=True,
        )

    with TestingSessionLocal() as db:
        user = db.scalar(select(User))
        assert user is not None
        operator = AuthenticatedPrincipal(user=user, portal="operator", claims={})
        access = require_workspace_access(UUID(ADMIN_WORKSPACE_ID), operator, db)
        assert access.user.id == user.id
        assert access.membership.role == "OWNER"
        assert require_workspace_management_access(access) is access
        assert require_workspace_operation_access(access) is access

        access.membership.role = "STAFF"
        assert require_workspace_operation_access(access) is access
        with pytest.raises(HTTPException) as staff_cannot_manage_catalog:
            require_workspace_management_access(access)
        assert staff_cannot_manage_catalog.value.status_code == 403

        access.membership.role = "VIEWER"
        with pytest.raises(HTTPException) as viewer_cannot_operate:
            require_workspace_operation_access(access)
        assert viewer_cannot_operate.value.status_code == 403

        consumer = AuthenticatedPrincipal(user=user, portal="consumer", claims={})
        with pytest.raises(HTTPException) as wrong_realm:
            require_workspace_access(UUID(ADMIN_WORKSPACE_ID), consumer, db)
        assert wrong_realm.value.status_code == 403

        access.membership.status = "SUSPENDED"
        db.flush()
        with pytest.raises(HTTPException) as suspended:
            require_workspace_access(UUID(ADMIN_WORKSPACE_ID), operator, db)
        assert suspended.value.status_code == 403


def test_production_settings_reject_admin_admin_even_with_other_safety_flags() -> None:
    with pytest.raises(ValidationError, match="admin/admin"):
        Settings(
            _env_file=None,
            app_env="production",
            auth_jwt_secret="a-production-secret-with-more-than-32-characters",
            auth_cookie_secure=True,
            allow_admin_auth_bootstrap=False,
            admin_auth_password="admin",
        )


def test_operator_signup_can_authenticate_before_workspace_onboarding() -> None:
    token = csrf_token()
    payload = signup_payload("operator@example.com")
    payload["portal"] = "operator"
    response = client.post(
        "/api/v1/auth/signup",
        json=payload,
        headers={"X-CSRF-Token": token},
    )
    assert response.status_code == 201
    assert response.json()["identity"]["workspaceMemberships"] == []
    assert decode_access_token(response.json()["accessToken"])["portal"] == "operator"

    with TestingSessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Workspace)) == 0
        assert db.scalar(select(func.count()).select_from(WorkspaceMembership)) == 0
        assert db.scalar(select(func.count()).select_from(PlatformStaffRole)) == 0


def test_admin_api_enforces_token_realm_workspace_and_write_role(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "allow_admin_auth_bootstrap", True)
    monkeypatch.setattr(settings, "admin_auth_email", ADMIN_EMAIL)
    with TestingSessionLocal.begin() as db:
        bootstrap_admin_auth(
            db,
            password="admin",
            environment="development",
            explicitly_allowed=True,
        )

    buildings_path = (
        f"/api/v1/admin/organizations/{ADMIN_WORKSPACE_ID}/buildings"
    )
    assert client.get(buildings_path).status_code == 401

    token = csrf_token()
    consumer_login = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "admin",
            "password": "admin",
            "portal": "consumer",
        },
        headers={"X-CSRF-Token": token},
    )
    assert consumer_login.status_code == 200
    consumer_headers = {
        "Authorization": f"Bearer {consumer_login.json()['accessToken']}"
    }
    assert client.get(buildings_path, headers=consumer_headers).status_code == 403

    operator_login = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "admin",
            "password": "admin",
            "portal": "operator",
        },
        headers={"X-CSRF-Token": token},
    )
    assert operator_login.status_code == 200
    operator_headers = {
        "Authorization": f"Bearer {operator_login.json()['accessToken']}"
    }

    invalid_uuid = client.get(
        "/api/v1/admin/organizations/not-a-uuid/buildings",
        headers=operator_headers,
    )
    assert invalid_uuid.status_code == 422
    other_workspace = client.get(
        f"/api/v1/admin/organizations/{uuid4()}/buildings",
        headers=operator_headers,
    )
    assert other_workspace.status_code == 403

    created = client.post(
        buildings_path,
        headers=operator_headers,
        json={
            "name": "Authenticated Building",
            "address": "Seoul",
            "timezone": "Asia/Seoul",
            "status": "ACTIVE",
        },
    )
    assert created.status_code == 201

    with TestingSessionLocal.begin() as db:
        membership = db.scalar(select(WorkspaceMembership))
        assert membership is not None
        membership.role = "VIEWER"

    assert client.get(buildings_path, headers=operator_headers).status_code == 200
    viewer_write = client.post(
        buildings_path,
        headers=operator_headers,
        json={
            "name": "Forbidden Building",
            "address": "Seoul",
            "timezone": "Asia/Seoul",
            "status": "ACTIVE",
        },
    )
    assert viewer_write.status_code == 403


def test_operator_can_create_first_workspace_and_only_staff_can_list_platform_data():
    csrf = {"X-CSRF-Token": csrf_token()}
    payload = {**signup_payload(), "portal": "operator"}
    first = client.post("/api/v1/auth/signup", json=payload, headers=csrf).json()
    operator = {"Authorization": f"Bearer {first['accessToken']}"}
    create = "/api/v1/admin/workspaces/first"
    body = {"kind": "BUSINESS", "name": "Test", "buildingName": "Branch", "address": "Seoul"}
    response = client.post(create, headers=operator, json=body)
    assert response.status_code == 201
    assert client.post(create, headers=operator, json=body).status_code == 409
    me = client.get("/api/v1/auth/me", headers=operator).json()
    membership, = me["workspaceMemberships"]
    assert membership["role"] == "OWNER"
    assert response.json()["slug"] == membership["workspace"]["slug"]
    policy = f"/api/v1/admin/organizations/{membership['workspace']['id']}/workspace/policy"
    assert client.patch(policy, headers=operator, json={"checkInTime": "42:00"}).status_code == 422
    assert client.patch(policy, headers=operator, json={"checkInTime": "16:30"}).status_code == 200
    assert client.get(policy, headers=operator).json()["checkInTime"] == "16:30"
    with TestingSessionLocal.begin() as db:
        db.add(PlatformStaffRole(user_id=me["id"], role="SUPER_ADMIN", active=True))
        db.scalar(select(WorkspaceMembership)).role = "VIEWER"
    assert client.patch(policy, headers=operator, json={"checkInTime": "11:30"}).status_code == 403
    assert client.get("/api/v1/ops/users", headers=operator).status_code == 403
    login = {"identifier": payload["email"], "password": payload["password"], "portal": "ops"}
    token = client.post("/api/v1/auth/login", json=login, headers=csrf).json()["accessToken"]
    ops = {"Authorization": f"Bearer {token}"}
    assert client.get("/api/v1/ops/summary", headers=ops).json()["active"] == 1
    assert client.get("/api/v1/ops/users", headers=ops).json()[0]["workspaceCount"] == 1
    assert client.get("/api/v1/ops/workspaces", headers=ops).json()[0]["listingCount"] == 1
    with TestingSessionLocal.begin() as db:
        db.scalar(select(PlatformStaffRole)).role = "REVIEWER"
    assert client.get("/api/v1/ops/users", headers=ops).status_code == 403
    assert client.get("/api/v1/ops/workspaces", headers=ops).status_code == 403
