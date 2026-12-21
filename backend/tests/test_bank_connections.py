from datetime import timedelta
from types import SimpleNamespace
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.db.base import Base, utcnow
from app.db.models import BankConnection, Building, User, Workspace, WorkspaceMembership
from app.db.session import get_db
from app.domains.auth.dependencies import require_workspace_access
from app.domains.operations import bank_sync, openbank
from app.main import create_app


@pytest.fixture
def bank_app(monkeypatch):
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine)
    org, branch, user = [str(uuid4()) for _ in range(3)]
    with factory() as db:
        db.add_all(
            [
                Workspace(id=org, name="Site", slug="site", status="ACTIVE"),
                Building(id=branch, organization_id=org, name="Seoul", address="Seoul"),
                User(
                    id=user,
                    name="Owner",
                    email="owner@example.test",
                    email_normalized="owner@example.test",
                ),
                WorkspaceMembership(workspace_id=org, user_id=user, role="OWNER"),
            ]
        )
        db.commit()

    def session():
        with factory() as db:
            yield db

    actor = SimpleNamespace(id=user)

    def access(organization_id: str):
        return SimpleNamespace(
            organization_id=organization_id,
            user=actor,
            membership=SimpleNamespace(role="OWNER"),
        )

    app = create_app()
    app.dependency_overrides[get_db] = session
    app.dependency_overrides[require_workspace_access] = access
    monkeypatch.setattr(settings, "openbank_client_id", "")
    with TestClient(app) as client:
        yield (
            client,
            f"/api/v1/admin/organizations/{org}/operations/bank",
            branch,
            actor,
            factory,
        )
    engine.dispose()


def setup(monkeypatch):
    from pydantic import SecretStr

    origin = "https://example.test"
    monkeypatch.setattr(settings, "cors_origins", [origin])
    monkeypatch.setattr(
        settings, "openbank_redirect_uri", origin + "/app/bank/callback"
    )
    monkeypatch.setattr(settings, "openbank_client_id", "app")
    monkeypatch.setattr(settings, "openbank_client_secret", SecretStr("secret"))
    monkeypatch.setattr(
        settings, "openbank_token_key", SecretStr(Fernet.generate_key().decode())
    )
    monkeypatch.setattr(settings, "openbank_institution_code", "F123456789")


def test_no_credentials_and_private_validation(bank_app):
    client, url, branch, _, _ = bank_app
    url += "/connections"
    assert client.get(url).json()["configured"] is False
    assert (
        client.post(
            url + "/authorize", json={"alias": "A", "days": 1, "buildingId": branch}
        ).status_code
        == 503
    )
    response = client.post(
        url + "/exchange", json={"state": "bad", "code": "hidden-code"}
    )
    assert response.status_code == 422 and "hidden-code" not in response.text


def test_settings_are_private_and_do_not_start_sync(bank_app):
    client, base, branch, actor, _ = bank_app
    url = base + "/connections"
    body = {"alias": "Center", "days": 7, "buildingId": branch}
    assert client.post(url + "/preferences", json=body).json() == body
    body["days"] = 30
    assert client.post(url + "/preferences", json=body).json() == body
    assert client.get(url).json()["preferences"] == [body]
    assert client.get(url).json()["connections"] == []
    actor.id = str(uuid4())
    assert client.get(url).json()["preferences"] == []
    assert (
        client.post(
            url + "/preferences", json={**body, "buildingId": str(uuid4())}
        ).status_code
        == 404
    )


def test_self_service_sync_and_disconnect(bank_app, monkeypatch):
    client, base, branch, actor, factory = bank_app
    setup(monkeypatch)
    url = base + "/connections"
    params = {"alias": "내집", "days": 7, "buildingId": branch}
    assert (
        client.post(
            url + "/authorize", json={**params, "buildingId": str(uuid4())}
        ).status_code
        == 404
    )
    assert (
        client.post(url + "/authorize", json={**params, "alias": "1234567"}).status_code
        == 422
    )
    prep = client.post(url + "/authorize", json=params).json()
    assert parse_qs(urlsplit(prep["url"]).query)["scope"] == ["login inquiry"]
    payload = {"state": prep["state"], "code": "example"}
    owner = actor.id
    actor.id = str(uuid4())
    assert client.post(url + "/exchange", json=payload).status_code == 400
    actor.id = owner
    number = "1" * 24
    calls = []
    incomplete = False

    def request(path, data, token=None):
        calls.append(path)
        if path.endswith("/token"):
            return {
                "access_token": "private-access",
                "expires_in": 3600,
                "user_seq_no": "usr",
                "refresh_token": "private-refresh",
            }
        if path.endswith("/me"):
            return {
                "res_list": [
                    {
                        "fintech_use_num": number,
                        "inquiry_agree_yn": "Y",
                        "bank_name": "예시은행",
                        "account_num_masked": "567890123",
                    }
                ]
            }
        common = {"bank_rsp_code": "000", "fintech_use_num": number}
        if "balance" in path:
            return {**common, "balance_amt": "7000"}
        second = bool(data.get("befor_inquiry_trace_info"))
        row = {
            "tran_date": data["to_date"],
            "tran_time": "090000",
            "inout_type": "출금" if second else "입금",
            "tran_amt": "100",
            "after_balance_amt": "5000",
            "print_content": "Kim",
        }
        return {
            **common,
            "next_page_yn": "N" if second and not incomplete else "Y",
            "befor_inquiry_trace_info": "cursor",
            "page_record_cnt": "1",
            "res_list": [row],
        }

    monkeypatch.setattr(openbank, "request", request)
    result = client.post(url + "/exchange", json=payload)
    assert (
        result.status_code == 200
        and number not in result.text
        and "private-" not in result.text
    )
    assert "567890123" not in result.text
    assert client.post(url + "/exchange", json=payload).status_code == 400
    choice = result.json()["choices"][0]["id"]
    activation = {"state": prep["state"], "choice": choice}
    key = client.post(url + "/activate", json=activation).json()["id"]
    assert client.post(url + "/activate", json=activation).status_code == 400
    with factory() as db:
        link = db.get(BankConnection, key)
        assert "private-" not in link.sealed and number not in link.sealed
    bank_sync.sweep(factory)
    link = client.get(url).json()["connections"][0]
    assert link["balance"] == 7000 and "sealed" not in link
    assert client.get(url + "?buildingId=" + str(uuid4())).json()["connections"] == []
    rows = client.get(base).json()
    assert sorted(r["amount"] for r in rows) == [-100, 100]
    deposit = next(r for r in rows if r["amount"] > 0)
    client.post(base + "/" + deposit["id"] + "/review")

    def due():
        with factory() as db:
            db.get(BankConnection, key).next_sync = utcnow() - timedelta(minutes=1)
            db.commit()

    due()
    bank_sync.sweep(factory)
    rows = client.get(base).json()
    assert len(rows) == 2 and next(r for r in rows if r["amount"] > 0)["reviewed"]
    incomplete = True
    due()
    bank_sync.sweep(factory)
    link = client.get(url).json()["connections"][0]
    assert link["problem"] == "incomplete" and link["balance"] == 7000
    assert client.post(url + "/" + key + "/disconnect").status_code == 200
    assert client.post(url + "/" + key + "/sync").status_code == 409
    with factory() as db:
        assert db.get(BankConnection, key).sealed is None
    assert len(client.get(base).json()) == 2
