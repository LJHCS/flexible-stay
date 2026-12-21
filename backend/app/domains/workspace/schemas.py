from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


WorkspaceKind = Literal["PERSONAL", "BUSINESS"]
WorkspaceStatus = Literal["ACTIVE", "PAUSED", "ONBOARDING"]
WorkspaceRole = Literal["OWNER", "ADMIN", "MANAGER", "STAFF", "VIEWER"]
InvitableWorkspaceRole = Literal["ADMIN", "MANAGER", "STAFF", "VIEWER"]
WorkspaceMemberStatus = Literal["ACTIVE", "INVITED", "SUSPENDED"]
NotificationPreferenceId = Literal["reservation", "move", "listing", "billing"]
SubscriptionStatus = Literal["TRIAL", "ACTIVE", "PAST_DUE"]
InvoiceStatus = Literal["PAID", "OPEN", "VOID"]


class WorkspaceCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=40)
    kind: WorkspaceKind
    buildingName: str = Field(min_length=1, max_length=50)
    address: str = Field(min_length=1, max_length=500)


class OperatingPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    checkInTime: str = Field(default="15:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    checkOutTime: str = Field(default="11:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    cleaningTaskAutomation: bool = False
    exceptionRefresh: bool = True
    paymentReminder: bool = True


class WorkspaceProfileRead(BaseModel):
    name: str
    slug: str
    kind: WorkspaceKind
    status: WorkspaceStatus
    business_number: str
    contact_name: str
    contact_phone: str
    contact_email: str


class WorkspaceProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    kind: WorkspaceKind | None = None
    status: WorkspaceStatus | None = None
    business_number: str | None = Field(default=None, max_length=80)
    contact_name: str | None = Field(default=None, max_length=200)
    contact_phone: str | None = Field(default=None, max_length=80)
    contact_email: str | None = Field(default=None, max_length=320)

    @model_validator(mode="after")
    def required_fields_cannot_be_null(self):
        for field_name in ("name", "kind", "status"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null")
        return self


class WorkspaceMemberRead(BaseModel):
    id: str
    name: str
    email: str
    role: WorkspaceRole
    status: WorkspaceMemberStatus
    last_active_at: datetime | None


class WorkspaceMemberInvite(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    role: InvitableWorkspaceRole


class WorkspaceNotificationPreferenceRead(BaseModel):
    id: NotificationPreferenceId
    label: str
    description: str
    email: bool
    sms: bool


class WorkspaceNotificationPreferencesUpdate(BaseModel):
    preferences: list[WorkspaceNotificationPreferenceRead] = Field(min_length=1)

    @model_validator(mode="after")
    def preference_ids_must_be_unique(self):
        ids = [preference.id for preference in self.preferences]
        if len(set(ids)) != len(ids):
            raise ValueError("preference ids must be unique")
        return self


class WorkspaceSubscriptionRead(BaseModel):
    plan_name: str
    status: SubscriptionStatus
    monthly_price: int
    included_rooms: int
    active_rooms: int
    renews_at: date


class WorkspaceInvoiceRead(BaseModel):
    id: str
    issued_at: date
    amount: int
    status: InvoiceStatus


class WorkspaceBillingRead(BaseModel):
    subscription: WorkspaceSubscriptionRead
    invoices: list[WorkspaceInvoiceRead] = Field(default_factory=list)
