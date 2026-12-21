from calendar import monthrange
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID, uuid4, uuid5

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from app.db.models import Building, OperationRecord, Reservation, Room
from app.db.session import get_db
from app.domains.auth.dependencies import WorkspaceOperationAccessDep
from app.domains.operations import schemas as s
from app.domains.operations.ledger import receive, reservation_bills

router = APIRouter(
    prefix="/admin/organizations/{organization_id}/operations", tags=["operations"]
)


def now():
    return datetime.now(UTC).isoformat()


def render(record, name):
    return {
        **record.payload,
        "id": record.id,
        "buildingId": record.building_id,
        "buildingName": name,
    }


class Operations:
    def __init__(
        self,
        db: Annotated[Session, Depends(get_db)],
        access: WorkspaceOperationAccessDep,
    ):
        self.db = db
        self.org = access.organization_id
        self.query = (
            select(OperationRecord, Building.name)
            .join(Building)
            .where(Building.organization_id == self.org)
        )

    def get(self, kind, key):
        row = self.db.execute(
            self.query.where(
                OperationRecord.kind == kind, OperationRecord.id == str(key)
            )
        ).first()
        if not row:
            raise HTTPException(404, "Record not found")
        return row

    def save(self, record, name, **changes):
        record.payload = {**record.payload, **changes}
        self.commit()
        return render(record, name)

    def commit(self):
        try:
            self.db.commit()
        except StaleDataError:
            self.db.rollback()
            raise HTTPException(409, "Record changed. Reload before retrying.")

    def create(self, kind, body, **fields):
        building = self.db.scalar(
            select(Building).where(
                Building.id == str(body.buildingId),
                Building.organization_id == self.org,
            )
        )
        if not building:
            raise HTTPException(404, "Building not found")
        payload = body.model_dump(
            mode="json",
            exclude_none=True,
            exclude={"buildingId", "buildingName", "text"},
        )
        record = OperationRecord(
            id=str(uuid4()), building_id=building.id, kind=kind, payload=payload
        )
        if kind == "tasks" and body.conversationId:
            thread, _ = self.get("conversations", body.conversationId)
            if thread.building_id != building.id:
                raise HTTPException(422, "Conversation belongs to another building")
            if thread.payload.get("taskId"):
                raise HTTPException(409, "Conversation already linked")
            thread.payload = {**thread.payload, "taskId": record.id}
        self.db.add(record)
        return self.save(record, building.name, **fields)


Store = Annotated[Operations, Depends()]


@router.get("")
def overview(store: Store, buildingId: UUID | None = None):
    query = store.query.order_by(OperationRecord.created_at.desc())
    if buildingId:
        query = query.where(OperationRecord.building_id == str(buildingId))
    result = {key: [] for key in ("tasks", "conversations", "charges", "settlements")}
    query = query.where(OperationRecord.kind.in_(list(result)))
    result["charges"] = reservation_bills(store, buildingId)
    for record, name in store.db.execute(query):
        result[record.kind].append(render(record, name))
    return {"sampleLoaded": False, **result}


@router.post("/tasks", status_code=201)
def create_task(body: s.Task, store: Store):
    return store.create("tasks", body, notes=[])


@router.patch("/tasks/{key}")
def update_task(key: UUID, body: s.TaskUpdate, store: Store):
    task, name = store.get("tasks", key)
    changes = body.model_dump(mode="json", exclude_none=True, exclude={"note"})
    if body.note:
        changes["notes"] = [*task.payload["notes"], {"text": body.note, "at": now()}]
    return store.save(task, name, **changes)


@router.post("/tasks/{key}/notes")
def add_note(key: UUID, body: s.Note, store: Store):
    task, name = store.get("tasks", key)
    return store.save(
        task, name, notes=[*task.payload["notes"], {"text": body.text, "at": now()}]
    )


def message(text, direction):
    return {"id": str(uuid4()), "at": now(), "text": text, "direction": direction}


@router.post("/conversations", status_code=201)
def create_conversation(body: s.Conversation, store: Store):
    return store.create(
        "conversations",
        body,
        unread=True,
        needsReply=True,
        messages=[message(body.text, "in")],
    )


@router.patch("/conversations/{key}")
def update_conversation(key: UUID, body: s.ConversationUpdate, store: Store):
    thread, name = store.get("conversations", key)
    if body.reservationId:
        booking = store.db.scalar(
            select(Room.room_number)
            .join(Reservation, Reservation.room_id == Room.id)
            .where(
                Reservation.id == str(body.reservationId),
                Reservation.organization_id == store.org,
                Room.building_id == thread.building_id,
            )
        )
        if not booking:
            raise HTTPException(404, "Reservation not found")
        thread.payload = {
            **thread.payload,
            "kind": "customer",
            "room": booking,
            "context": f"{booking} · 예약 연결",
            "messages": [
                *thread.payload["messages"],
                message(f"예약 {body.reservationId}에 연결했습니다.", "note"),
            ],
        }
    return store.save(thread, name, **body.model_dump(mode="json", exclude_none=True))


@router.post("/conversations/{key}/messages")
def record_message(key: UUID, body: s.Message, store: Store):
    thread, name = store.get("conversations", key)
    flags = {}
    if body.direction != "note":
        flags = {"unread": body.direction == "in", "needsReply": body.direction == "in"}
    return store.save(
        thread,
        name,
        **flags,
        messages=[*thread.payload["messages"], message(body.text, body.direction)],
    )


@router.post("/charges", status_code=201)
def create_charge(body: s.Charge, store: Store):
    return store.create("charges", body, payments=[])


@router.post("/charges/monthly", status_code=201)
def schedule_charges(body: s.MonthlyCharge, store: Store):
    building = store.db.scalar(
        select(Building).where(
            Building.id == str(body.buildingId), Building.organization_id == store.org
        )
    )
    if not building:
        raise HTTPException(404, "Building not found")
    first = body.dueDate
    if first.year >= 9999:
        raise HTTPException(422, "Invalid year")
    payload = body.model_dump(
        mode="json", exclude={"buildingId", "buildingName", "months"}
    )
    items = []
    for offset in range(body.months):
        year, month = divmod(first.year * 12 + first.month - 1 + offset, 12)
        month += 1
        due = date(year, month, min(first.day, monthrange(year, month)[1]))
        items.append(
            OperationRecord(
                id=str(uuid5(body.batch, f"{building.id}:{offset}")),
                building_id=building.id,
                kind="charges",
                payload={**payload, "dueDate": due.isoformat(), "payments": []},
            )
        )
    store.db.add_all(items)
    try:
        store.commit()
    except IntegrityError:
        store.db.rollback()
        raise HTTPException(409, "Already recorded")
    return [render(item, building.name) for item in items]


@router.post("/charges/{key}/payments")
def record_payment(key: UUID, body: s.Payment, store: Store):
    return receive(store, key, body.amount, datetime.now(UTC), body.note)


@router.post("/settlements", status_code=201)
def create_settlement(body: s.Settlement, store: Store):
    return store.create("settlements", body, status="review")


@router.patch("/settlements/{key}")
def update_settlement(key: UUID, body: s.SettlementUpdate, store: Store):
    item, name = store.get("settlements", key)
    current = item.payload["status"]
    next_status = {"review": "approved", "approved": "paid"}
    if current == "paid" or (body.status and body.status != next_status[current]):
        raise HTTPException(409, "Invalid settlement transition")
    changes = body.model_dump(exclude_none=True)
    if body.status == "paid":
        changes["paidAt"] = now()
    return store.save(item, name, **changes)
