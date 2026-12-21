from base64 import b64encode
from io import BytesIO
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.models import Building
from app.db.session import get_db
from app.domains.auth.dependencies import require_workspace_access
from app.main import create_app


@pytest.fixture
def operations():
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    org, building = str(uuid4()), str(uuid4())
    with Session(engine) as db:
        db.add(
            Building(id=building, organization_id=org, name="Center", address="Seoul")
        )
        db.commit()

    def session():
        with Session(engine) as db:
            yield db

    def access(organization_id: str):
        return SimpleNamespace(
            organization_id=organization_id,
            user=SimpleNamespace(id=str(uuid4())),
            membership=SimpleNamespace(role="OWNER"),
        )

    app = create_app()
    app.dependency_overrides[get_db] = session
    app.dependency_overrides[require_workspace_access] = access
    with TestClient(app) as client:
        yield client, f"/api/v1/admin/organizations/{org}/operations", building
    engine.dispose()


def test_finance(operations):
    client, url, building = operations
    base = dict(buildingId=building, title="December", dueDate="2026-12-31", amount=100)
    charge = client.post(
        url + "/charges", json=dict(base, kind="rent", customer="Kim")
    ).json()
    payments = url + "/charges/" + charge["id"] + "/payments"
    assert client.post(payments, json={"amount": 40}).status_code == 200
    for amount in (0, -1, 1.5, 61):
        assert client.post(payments, json={"amount": amount}).status_code == 422
    assert client.post(payments, json={"amount": 60}).status_code == 200
    assert len(client.get(url).json()["charges"][0]["payments"]) == 2
    item = client.post(
        url + "/settlements",
        json=dict(base, kind="expense", category="cleaning", counterparty="Lee"),
    ).json()
    path = url + "/settlements/" + item["id"]
    assert client.patch(path, json={"status": "paid"}).status_code == 409
    for status in ("approved", "paid"):
        assert client.patch(path, json={"status": status}).json()["status"] == status
    assert client.patch(path, json={"note": "change"}).status_code == 409


def test_conversation_task_and_scope(operations):
    client, url, building = operations
    thread = client.post(
        url + "/conversations",
        json=dict(
            buildingId=building,
            kind="customer",
            name="Kim",
            initials="K",
            subject="Repair",
            text="Help",
        ),
    ).json()
    messages = url + "/conversations/" + thread["id"] + "/messages"
    for direction, pending in [("note", True), ("out", False)]:
        assert (
            client.post(messages, json=dict(direction=direction, text="OK")).json()[
                "needsReply"
            ]
            is pending
        )
    body = dict(
        buildingId=building,
        origin="customer",
        title="Repair",
        category="room",
        dueDate="2026-12-17",
        conversationId=thread["id"],
    )
    task = client.post(url + "/tasks", json=body).json()
    assert client.post(url + "/tasks", json=body).status_code == 409
    path = "/tasks/" + task["id"]
    assert (
        client.patch(
            url + path, json={"status": "progress", "note": "Started"}
        ).status_code
        == 200
    )
    assert client.post(url + path + "/notes", json={"text": "Done"}).status_code == 200
    data = client.get(url, params={"buildingId": building}).json()
    assert data["conversations"][0]["taskId"] == task["id"]
    assert [n["text"] for n in data["tasks"][0]["notes"]] == ["Started", "Done"]
    other = f"/api/v1/admin/organizations/{uuid4()}/operations"
    assert client.get(other).json()["tasks"] == []
    assert client.post(other + "/tasks", json=body).status_code == 404
    assert client.patch(other + path, json={"status": "done"}).status_code == 404


def test_statement_import_and_partial_match(operations):
    client, url, building = operations
    charge = client.post(
        url + "/charges",
        json=dict(
            buildingId=building,
            kind="rent",
            customer="김",
            amount=500000,
            title="월세",
            dueDate="2026-10-01",
        ),
    ).json()
    source = '거래일시,입금자명,입금액,출금액,잔액,거래번호\n2026-11-01 00:10,김,"200,000",0,250000,ABC\n2026-11-02,전기료,0,30000,220000,DEF\n'
    body = dict(
        buildingId=building,
        account="운영 1234",
        file=b64encode(source.encode("cp949")).decode(),
    )
    bank = url + "/bank"
    preview = client.post(bank + "/import", json=body)
    assert preview.json()["incoming"] == 200000
    assert client.get(bank).json() == []
    body["confirm"] = True
    assert client.post(bank + "/import", json=body).json()["count"] == 2
    assert client.post(bank + "/import", json=body).json()["duplicates"] == 2
    out, deposit = client.get(bank).json()
    assert out["amount"] == -30000
    assert "bank" not in client.get(url).json()
    assert client.post(f"{bank}/{out['id']}/apply/{charge['id']}").status_code == 422
    path = f"{bank}/{deposit['id']}/apply/{charge['id']}"
    assert (
        client.post(path.replace(url.split("/")[5], str(uuid4())), json={}).status_code
        == 404
    )
    paid = client.post(path)
    assert paid.status_code == 200
    assert paid.json()["payments"][0]["at"].startswith("2026-11-01")
    assert client.post(path).status_code == 409
    assert len(client.get(url).json()["charges"][0]["payments"]) == 1


def test_excel_and_invalid_import(operations):
    client, url, building = operations
    book = Workbook()
    sheet = book.active
    sheet.append(["거래일자", "거래처", "입금액", "출금액"])
    sheet.append(["2026-10-01", "전기", 0, 50000])
    f = BytesIO()
    book.save(f)
    body = dict(
        buildingId=building,
        account="운영",
        file=b64encode(f.getvalue()).decode(),
        confirm=True,
    )
    assert client.post(url + "/bank/import", json=body).json()["outgoing"] == 50000
    body["file"] = b64encode(b"invalid").decode()
    assert client.post(url + "/bank/import", json=body).status_code == 422
    assert len(client.get(url + "/bank").json()) == 1


def test_month_end_schedule_does_not_drift_or_duplicate(operations):
    client, url, building = operations
    body = dict(
        buildingId=building,
        kind="rent",
        customer="Kim",
        title="Rent",
        dueDate="2026-01-31",
        amount=12345,
        months=3,
        batch=str(uuid4()),
    )
    response = client.post(url + "/charges/monthly", json=body)
    assert response.status_code == 201
    assert [row["dueDate"] for row in response.json()] == [
        "2026-01-31",
        "2026-02-28",
        "2026-03-31",
    ]
    assert client.post(url + "/charges/monthly", json=body).status_code == 409
    assert len(client.get(url).json()["charges"]) == 3


def test_staff_cannot_read_or_import_bank_data(operations):
    client, url, building = operations

    def staff(organization_id: str):
        return SimpleNamespace(
            organization_id=organization_id,
            membership=SimpleNamespace(role="STAFF"),
            user=SimpleNamespace(id=str(uuid4())),
        )

    client.app.dependency_overrides[require_workspace_access] = staff
    assert client.get(url + "/bank").status_code == 403
    assert client.get(url + "/bank/connections").status_code == 403
    body = {"buildingId": building, "account": "test", "file": "YQ=="}
    assert client.post(url + "/bank/import", json=body).status_code == 403
    assert client.get(url).status_code == 200
