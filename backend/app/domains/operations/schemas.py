from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

Text = Annotated[str, Field(min_length=1)]
Won = Annotated[int, Field(strict=True, gt=0, le=9007199254740991)]
Status = Literal["open", "progress", "waiting", "done"]


class Input(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_max_length=5000
    )


class Scoped(Input):
    buildingId: UUID
    buildingName: str = ""
    room: str = ""


class Task(Scoped):
    title: Text
    description: str = ""
    origin: Literal["customer", "turnover", "internal"]
    category: Text
    assignee: str = ""
    dueDate: date
    priority: Literal["normal", "urgent"] = "normal"
    status: Status = "open"
    conversationId: UUID | None = None


class TaskUpdate(Input):
    note: Text | None = None
    status: Status | None = None
    assignee: str | None = None
    dueDate: date | None = None
    priority: Literal["normal", "urgent"] | None = None


class Note(Input):
    text: Text


class Message(Note):
    direction: Literal["in", "out", "note"]


class Conversation(Scoped):
    kind: Literal["customer", "vendor", "inquiry"]
    name: Text
    initials: str
    subject: Text
    context: str = ""
    assignee: str = ""
    text: Text


class ConversationUpdate(Input):
    reservationId: UUID | None = None
    assignee: str | None = None
    unread: bool | None = None
    needsReply: bool | None = None


class Payment(Input):
    amount: Won
    note: str = ""


class Charge(Scoped):
    customer: Text
    title: Text
    kind: Literal["rent", "deposit"]
    amount: Won
    dueDate: date


class MonthlyCharge(Charge):
    kind: Literal["rent"]
    months: int = Field(strict=True, ge=2, le=12)
    batch: UUID


class Settlement(Input):
    buildingId: UUID
    buildingName: str = ""
    title: Text
    counterparty: Text
    kind: Literal["settlement", "expense"]
    category: Text
    amount: Won
    dueDate: date
    note: str = ""


class SettlementUpdate(Input):
    status: Literal["approved", "paid"] | None = None
    note: str | None = None
