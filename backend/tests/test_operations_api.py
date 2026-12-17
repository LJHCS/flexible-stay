from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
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
            organization_id=organization_id, membership=SimpleNamespace(role="OWNER")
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
