import json
from datetime import timedelta
from types import SimpleNamespace
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.db.base import Base, utcnow
from app.db.models import BankConnection, Building, User, Workspace, WorkspaceMembership
from app.db.session import get_db
from app.domains.auth.dependencies import require_workspace_access
from app.domains.operations import bank_links, bank_sync
from app.domains.operations import h6s_bank as h6s
from app.domains.operations import popbill_bank as bank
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
    monkeypatch.setattr(settings, "popbill_link_id", "")
    with TestClient(app) as client:
        yield (
            client,
            f"/api/v1/admin/organizations/{org}/operations/bank",
            branch,
            actor,
            factory,
        )
    engine.dispose()


def setup(monkeypatch, base, actor):
    from pydantic import SecretStr

    org = base.split("/organizations/")[1].split("/")[0]
    monkeypatch.setattr(settings, "popbill_link_id", "EXAMPLE")
    monkeypatch.setattr(settings, "popbill_secret_key", SecretStr("not-a-key"))
    monkeypatch.setattr(
        settings, "popbill_vault_key", SecretStr(Fernet.generate_key().decode())
    )
    monkeypatch.setattr(
        settings,
        "popbill_members",
        SecretStr(
            json.dumps(
                {
                    org: {
                        "corpNum": "1234567890",
                        "userId": "member",
                        "operatorId": actor.id,
                    }
                }
            )
        ),
    )
    sdk = FakePopbill()
    monkeypatch.setattr(bank, "service", lambda: sdk)
    return sdk


class FakePopbill:
    popup_url = "https://www.popbill.com/App/API?example"
    enabled = True
    finished = True
    duplicate = False
    empty = False
    jobs = 0
    in_progress = "3"

    def getBankAccountMgtURL(self, corp, user):
        assert (corp, user) == ("1234567890", "member")
        return self.popup_url

    def listBankAccount(self, corp, user):
        assert (corp, user) == ("1234567890", "member")
        return [
            SimpleNamespace(
                bankCode="0004",
                accountNumber="123456781234",
                state=1,
                contractState=1,
                useRestrictYN=not self.enabled,
            )
        ]

    def requestJob(self, corp, code, num, start, end, user):
        assert (corp, code, num, user) == (
            "1234567890",
            "0004",
            "123456781234",
            "member",
        )
        self.start, self.end = start, end
        self.jobs += 1
        return str(self.jobs).zfill(18)

    def getJobState(self, corp, job, user):
        return SimpleNamespace(
            jobID=job,
            jobState=self.in_progress,
            errorCode=1 if self.finished else -1,
            startDate=self.start,
            endDate=self.end,
        )

    def search(self, corp, job, types, query, page, limit, order, user):
        assert not types and limit == 1000 and order == "A"
        if self.empty:
            return SimpleNamespace(
                code=1, total=0, pageCount=0, pageNum=1, balance="0", list=[]
            )
        row = SimpleNamespace(
            tid="deposit" if page == 1 or self.duplicate else "out",
            trdt=self.end + "010000",
            accIn="100" if page == 1 else "0",
            accOut="100" if page == 2 else "0",
            balance="5000",
            remark1="Kim",
        )
        return SimpleNamespace(
            code=1, total=2, pageCount=2, pageNum=page, balance="7000", list=[row]
        )


def test_no_credentials_and_private_validation(bank_app):
    client, url, branch, _, _ = bank_app
    url += "/connections"
    assert client.get(url).json()["configured"] is False
    for path in ("/popup", "/accounts"):
        assert client.post(url + path).status_code == 503
    response = client.post(
        url + "/activate", json={"buildingId": branch, "number": "hidden-value"}
    )
    assert response.status_code == 422 and "hidden-value" not in response.text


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


def test_popbill_popup_and_member_binding(bank_app, monkeypatch):
    client, base, branch, actor, _ = bank_app
    sdk = setup(monkeypatch, base, actor)
    url = base + "/connections"
    assert client.get(url).json()["configured"]
    response = client.post(url + "/popup")
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["url"] == sdk.popup_url
    sdk.popup_url = "https://www.popbill.com.example.org/App/API?secret"
    response = client.post(url + "/popup")
    assert response.status_code == 502 and "secret" not in response.text
    sdk.enabled = False
    choice = client.post(url + "/accounts").json()[0]
    assert not choice["enabled"]
    assert (
        client.post(
            url + "/activate",
            json={
                "choice": choice["id"],
                "confirm": True,
                "buildingId": branch,
                "days": 1,
                "alias": "Shop",
            },
        ).status_code
        == 409
    )
    actor.id = str(uuid4())
    assert client.get(url).json()["configured"] is False
    for path in ("/popup", "/accounts"):
        assert (
            client.post(url + path, json={"corpNum": "1234567890"}).status_code == 503
        )


def activate(client, url, branch):
    response = client.post(url + "/accounts")
    assert response.status_code == 200 and "12345678" not in response.text
    account = response.json()[0]
    assert account["label"] == "국민은행 •••• 1234" and not account["linked"]
    body = {
        "buildingId": branch,
        "alias": "내집",
        "days": 7,
        "choice": account["id"],
        "confirm": True,
    }
    assert (
        client.post(
            url + "/activate", json={**body, "buildingId": str(uuid4())}
        ).status_code
        == 404
    )
    assert (
        client.post(url + "/activate", json={**body, "alias": "1234567"}).status_code
        == 422
    )
    assert (
        client.post(url + "/activate", json={**body, "confirm": False}).status_code
        == 422
    )
    assert (
        client.post(
            url + "/activate", json={**body, "corpNum": "1234567890"}
        ).status_code
        == 422
    )
    key = client.post(url + "/activate", json=body).json()["id"]
    assert client.post(url + "/activate", json=body).status_code == 409
    return key


def due(factory, key):
    with factory() as db:
        db.get(BankConnection, key).next_sync = utcnow() - timedelta(seconds=1)
        db.commit()
    bank_sync.sweep(factory)


def test_popbill_collection_retry_and_disconnect(bank_app, monkeypatch):
    client, base, branch, actor, factory = bank_app
    sdk = setup(monkeypatch, base, actor)
    url = base + "/connections"
    key = activate(client, url, branch)
    bank_sync.sweep(factory)
    assert sdk.jobs == 1
    with factory() as db:
        link = db.get(BankConnection, key)
        assert "12345678" not in link.sealed
        assert link.problem == "collecting"
    sdk.in_progress = "2"
    due(factory, key)
    assert sdk.jobs == 1 and not client.get(base).json()
    sdk.in_progress = "3"
    due(factory, key)
    link = client.get(url).json()["connections"][0]
    assert link["balance"] == 7000 and not link["problem"] and "sealed" not in link
    assert client.get(url + "?buildingId=" + str(uuid4())).json()["connections"] == []
    rows = client.get(base).json()
    assert sorted(r["amount"] for r in rows) == [-100, 100]
    deposit = next(r for r in rows if r["amount"] > 0)
    client.post(base + "/" + deposit["id"] + "/review")
    due(factory, key)
    due(factory, key)
    rows = client.get(base).json()
    assert len(rows) == 2 and next(r for r in rows if r["amount"] > 0)["reviewed"]
    sdk.duplicate = True
    due(factory, key)
    due(factory, key)
    link = client.get(url).json()["connections"][0]
    assert link["problem"] == "incomplete" and link["balance"] == 7000
    assert client.post(url + "/" + key + "/disconnect").status_code == 200
    assert client.post(url + "/" + key + "/sync").status_code == 409
    with factory() as db:
        assert db.get(BankConnection, key).sealed is None
    assert len(client.get(base).json()) == 2


def test_zero_balance_and_lost_membership(bank_app, monkeypatch):
    client, base, branch, actor, factory = bank_app
    sdk = setup(monkeypatch, base, actor)
    sdk.empty = True
    url = base + "/connections"
    key = activate(client, url, branch)
    bank_sync.sweep(factory)
    due(factory, key)
    assert client.get(url).json()["connections"][0]["balance"] == 0
    with factory() as db:
        db.scalar(select(WorkspaceMembership)).role = "STAFF"
        db.commit()
    due(factory, key)
    assert not client.get(url).json()["connections"][0]["active"]
    assert sdk.jobs == 1


class FakeH6S:
    status = "PENDING"
    number = "123456789012"
    balance = "5000.00"
    mismatched = False
    empty = False
    jobs = 0

    def __call__(self, corp, path, body=None):
        assert corp == "1234567890"
        if path == "registration-sessions":
            assert body["originAllowlist"] == ["https://site.example"]
            assert body["registrationOptions"] == [{"kind": "CERTIFICATE"}]
            return {
                "sessionId": "session",
                "status": "PENDING",
                "sessionToken": "one-time",
                "expiresAt": (utcnow() + timedelta(minutes=5)).isoformat(),
            }
        if path == "registration-sessions/session":
            return {
                "sessionId": "session",
                "status": self.status,
                "consumedConnectionId": "server-id",
            }
        if path == "data-jobs":
            assert body["connectionId"] == "server-id"
            assert body["providerCode"] == "CB_KB"
            self.schema = body["schema"]
            self.jobs += 1
            if self.schema == h6s.TRANSACTIONS:
                assert body["params"]["accountNumber"] == self.number
                self.day = body["params"]["dateRangeEnd"]
            return {"id": "job", "kind": "InProgress", "suggestedPollIntervalMs": 5000}
        if path == "data-jobs/job":
            return {"kind": "Succeeded"}
        assert path == "data-jobs/job/results"
        common = {
            "accountType": "CHECKING",
            "currencyCode": "KRW",
            "accountNumber": self.number,
        }
        if self.schema == h6s.ACCOUNTS:
            rows = [
                {**common, "balance": self.balance},
                {**common, "accountType": "LOAN"},
                {**common, "currencyCode": "USD"},
            ]
        else:
            rows = [
                {
                    **common,
                    "transactionAt": self.day + "T01:00:00+09:00",
                    "amount": amt,
                    "identifier": str(i),
                    "description": "입금자",
                    "balance": None,
                }
                for i, amt in enumerate(["5000.00", "-700"])
            ]
            if self.mismatched:
                rows[-1]["accountNumber"] = "99999999"
            if self.empty:
                rows = []
        return {
            "jobId": "job",
            "schema": self.schema,
            "data": rows,
            "totalCount": len(rows),
        }


def h6s_connect(bank_app, monkeypatch):
    from pydantic import SecretStr

    client, base, branch, actor, factory = bank_app
    fake = FakeH6S()
    monkeypatch.setattr(settings, "h6s_api_key", SecretStr("example"))
    monkeypatch.setattr(
        settings, "h6s_vault_key", SecretStr(Fernet.generate_key().decode())
    )
    monkeypatch.setattr(settings, "h6s_origin", "https://site.example")
    monkeypatch.setattr(h6s, "request", fake)
    clock = [utcnow()]
    monkeypatch.setattr(bank_links, "utcnow", lambda: clock[0])
    monkeypatch.setattr(bank_sync, "utcnow", lambda: clock[0])
    url = base + "/connections/h6s"
    setup = {
        "corpNum": "1234567890",
        "buildingId": branch,
        "code": "CB_KB",
        "confirm": True,
    }
    assert client.get(base + "/connections").json()["configured"]
    for patch in (
        {"confirm": False},
        {"code": "CB_UNKNOWN"},
        {"connectionId": "injected"},
    ):
        assert (
            client.post(url + "/register", json={**setup, **patch}).status_code == 422
        )
    session = client.post(url + "/register", json=setup)
    assert session.headers["cache-control"] == "no-store"
    assert session.json()["sessionToken"] == "one-time"
    ticket = {"ticket": session.json()["ticket"]}
    original = actor.id
    actor.id = str(uuid4())
    assert client.post(url + "/accounts", json=ticket).status_code == 409
    actor.id = original
    assert "retryMs" in client.post(url + "/accounts", json=ticket).json()
    assert not fake.jobs
    fake.status = "CONSUMED"
    assert "retryMs" in client.post(url + "/accounts", json=ticket).json()
    clock[0] += timedelta(seconds=6)
    result = client.post(url + "/accounts", json=ticket)
    assert fake.number not in result.text and "server-id" not in result.text
    [choice] = result.json()["accounts"]
    assert choice["label"].endswith("9012")
    body = {
        **ticket,
        "alias": "주계좌",
        "buildingId": branch,
        "days": 7,
        "choice": choice["id"],
        "confirm": True,
    }
    assert (
        client.post(url + "/activate", json={**body, "choice": "0" * 64}).status_code
        == 409
    )
    assert (
        client.post(url + "/activate", json={**body, "confirm": False}).status_code
        == 409
    )
    other = str(uuid4())
    with factory() as db:
        db.add(
            Building(
                id=other,
                organization_id=db.get(Building, branch).organization_id,
                name="Other",
                address="Seoul",
            )
        )
        db.commit()
    assert (
        client.post(url + "/activate", json={**body, "buildingId": other}).status_code
        == 409
    )
    key = client.post(url + "/activate", json=body).json()["id"]
    assert client.post(url + "/activate", json=body).status_code == 409
    with factory() as db:
        sealed = db.get(BankConnection, key).sealed
        assert fake.number not in sealed and "1234567890" not in sealed

    def cycle():
        for _ in range(3):
            clock[0] += timedelta(seconds=15)
            due(factory, key)

    return fake, key, cycle


def test_h6s_registration_sync_and_disconnect(bank_app, monkeypatch):
    client, base, _, _, _ = bank_app
    fake, key, cycle = h6s_connect(bank_app, monkeypatch)
    cycle()
    cycle()
    assert fake.jobs == 5
    rows = client.get(base).json()
    assert sorted(r["amount"] for r in rows) == [-700, 5000]
    link = client.get(base + "/connections").json()["connections"][0]
    assert link["balance"] == 5000 and not link["problem"]
    assert client.post(base + "/connections/" + key + "/disconnect").status_code == 200
    assert client.get(base + "/connections").json()["connections"][0]["balance"] is None
    assert len(client.get(base).json()) == 2


def test_h6s_no_transactions_and_wrong_account(bank_app, monkeypatch):
    client, base, _, _, _ = bank_app
    fake, _, cycle = h6s_connect(bank_app, monkeypatch)
    fake.empty = True
    fake.balance = 0
    cycle()
    assert client.get(base + "/connections").json()["connections"][0]["balance"] == 0
    fake.empty = False
    fake.balance = 200
    fake.mismatched = True
    cycle()
    link = client.get(base + "/connections").json()["connections"][0]
    assert link["balance"] == 0 and link["problem"] == "invalid"
    assert not client.get(base).json()
