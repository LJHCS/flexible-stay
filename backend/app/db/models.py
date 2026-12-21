from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON, Uuid

from app.db.base import Base, new_id, utcnow


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
    )


class User(Base, TimestampMixin):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("status IN ('ACTIVE', 'DISABLED')", name="ck_user_status"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(320))
    email_normalized: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE", index=True)

    credential: Mapped[LocalCredential | None] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        uselist=False,
    )
    refresh_sessions: Mapped[list[AuthRefreshSession]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        foreign_keys="AuthRefreshSession.user_id",
    )
    workspace_memberships: Mapped[list[WorkspaceMembership]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    platform_staff_role: Mapped[PlatformStaffRole | None] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        uselist=False,
    )
    policy_consents: Mapped[list[UserPolicyConsent]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )


class LocalCredential(Base, TimestampMixin):
    __tablename__ = "local_credentials"
    __table_args__ = (
        CheckConstraint("failed_attempts >= 0", name="ck_failed_attempts_nonnegative"),
    )

    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    password_hash: Mapped[str] = mapped_column(String(512))
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    password_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
    )

    user: Mapped[User] = relationship(back_populates="credential")


class Workspace(Base, TimestampMixin):
    __tablename__ = "workspaces"
    __table_args__ = (
        CheckConstraint("kind IN ('PERSONAL', 'BUSINESS')", name="ck_workspace_kind"),
        CheckConstraint(
            "status IN ('ACTIVE', 'PAUSED', 'ONBOARDING')",
            name="ck_workspace_status",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(40), default="BUSINESS")
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE", index=True)
    business_number: Mapped[str | None] = mapped_column(String(80))
    contact_name: Mapped[str | None] = mapped_column(String(200))
    contact_phone: Mapped[str | None] = mapped_column(String(80))
    contact_email: Mapped[str | None] = mapped_column(String(320))
    notification_preferences: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)

    memberships: Mapped[list[WorkspaceMembership]] = relationship(
        back_populates="workspace",
        cascade="all, delete-orphan",
    )


class BankPreference(Base):
    __tablename__ = "bank_preference"
    building_id: Mapped[str] = mapped_column(ForeignKey("building.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    alias: Mapped[str] = mapped_column(String(48))
    days: Mapped[int] = mapped_column(Integer)


class BankApproval(Base):
    __tablename__ = "bank_approval"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    building_id: Mapped[str] = mapped_column(ForeignKey("building.id"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    alias: Mapped[str] = mapped_column(String(48))
    days: Mapped[int] = mapped_column(Integer)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    sealed: Mapped[str | None] = mapped_column(Text)


class BankConnection(Base, TimestampMixin):
    __tablename__ = "bank_connection"
    __table_args__ = (UniqueConstraint("workspace_id", "alias_key"),)

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"))
    building_id: Mapped[str] = mapped_column(ForeignKey("building.id"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    fingerprint: Mapped[str] = mapped_column(String(64), unique=True)
    alias: Mapped[str] = mapped_column(String(48))
    alias_key: Mapped[str] = mapped_column(String(96))
    label: Mapped[str] = mapped_column(String(120))
    sealed: Mapped[str | None] = mapped_column(Text)
    balance: Mapped[int | None] = mapped_column(BigInteger)
    start_date: Mapped[date] = mapped_column(Date)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    next_sync: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    problem: Mapped[str | None] = mapped_column(String(32))


class WorkspacePolicy(Base, TimestampMixin):
    __tablename__ = "workspace_policy"

    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), primary_key=True)
    settings: Mapped[dict[str, Any]] = mapped_column(JSON)


class WorkspaceMembership(Base):
    __tablename__ = "workspace_memberships"
    __table_args__ = (
        UniqueConstraint("workspace_id", "user_id", name="uq_workspace_membership"),
        CheckConstraint(
            "role IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'VIEWER')",
            name="ck_workspace_membership_role",
        ),
        CheckConstraint(
            "status IN ('ACTIVE', 'INVITED', 'SUSPENDED')",
            name="ck_workspace_membership_status",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )
    role: Mapped[str] = mapped_column(String(40), default="VIEWER")
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE", index=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    workspace: Mapped[Workspace] = relationship(back_populates="memberships")
    user: Mapped[User] = relationship(back_populates="workspace_memberships")


class PlatformStaffRole(Base, TimestampMixin):
    __tablename__ = "platform_staff_roles"
    __table_args__ = (
        CheckConstraint(
            "role IN ('SUPER_ADMIN', 'OPERATIONS', 'SUPPORT', 'REVIEWER')",
            name="ck_platform_staff_role",
        ),
    )

    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    role: Mapped[str] = mapped_column(String(40))

    user: Mapped[User] = relationship(back_populates="platform_staff_role")


class AuthRefreshSession(Base):
    __tablename__ = "auth_refresh_sessions"
    __table_args__ = (
        CheckConstraint(
            "portal IN ('consumer', 'operator', 'ops')",
            name="ck_auth_refresh_session_portal",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    family_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), default=new_id, index=True)
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )
    portal: Mapped[str] = mapped_column(String(20))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    replaced_by_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("auth_refresh_sessions.id", ondelete="SET NULL"),
    )
    user_agent: Mapped[str | None] = mapped_column(String(512))
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User] = relationship(
        back_populates="refresh_sessions",
        foreign_keys=[user_id],
    )


class UserPolicyConsent(Base):
    __tablename__ = "user_policy_consents"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "policy_type",
            "policy_version",
            name="uq_user_policy_consent_version",
        ),
        CheckConstraint(
            "policy_type IN ('TERMS', 'PRIVACY', 'MARKETING')",
            name="ck_user_policy_consent_type",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )
    policy_type: Mapped[str] = mapped_column(String(40))
    policy_version: Mapped[str] = mapped_column(String(80))
    accepted: Mapped[bool] = mapped_column(Boolean, default=True)
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped[User] = relationship(back_populates="policy_consents")


class Building(Base, TimestampMixin):
    __tablename__ = "building"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    name: Mapped[str] = mapped_column(String(200))
    address: Mapped[str] = mapped_column(String(500))
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Seoul")
    overview: Mapped[str | None] = mapped_column(Text)
    overview_image: Mapped[str | None] = mapped_column(String(1000))
    neighborhood: Mapped[str | None] = mapped_column(Text)
    location: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    infra: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    spots: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(40), default="DRAFT")
    accommodation_policy: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    precautions: Mapped[str | None] = mapped_column(Text)

    room_types: Mapped[list[RoomType]] = relationship(back_populates="building")
    rooms: Mapped[list[Room]] = relationship(back_populates="building")


class RoomType(Base, TimestampMixin):
    __tablename__ = "room_types"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    building_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("building.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200))
    capacity: Mapped[int] = mapped_column(Integer)
    parking: Mapped[str | None] = mapped_column(String(100))
    direction: Mapped[str | None] = mapped_column(String(100))
    area: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    furniture: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    facility: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    floor_plan: Mapped[dict[str, Any] | list[dict[str, Any]] | None] = mapped_column(JSON)
    room_info: Mapped[dict[str, Any] | None] = mapped_column(JSON)

    building: Mapped[Building] = relationship(back_populates="room_types")
    rooms: Mapped[list[Room]] = relationship(back_populates="room_type")
    rate_plans: Mapped[list[RatePlan]] = relationship(back_populates="room_type")
    utility_rules: Mapped[list[RoomUtilityRule]] = relationship(back_populates="room_type")


class RatePlan(Base, TimestampMixin):
    __tablename__ = "rate_plan"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    room_type_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("room_types.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200))
    base_daily_rent: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    default_deposit: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    default_cleaning_fee: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    default_check_in_time: Mapped[str | None] = mapped_column(String(20))
    default_check_out_time: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE")
    valid_from: Mapped[date | None] = mapped_column(Date)
    valid_to: Mapped[date | None] = mapped_column(Date)

    room_type: Mapped[RoomType] = relationship(back_populates="rate_plans")
    stay_rules: Mapped[list[RatePlanStayRule]] = relationship(back_populates="rate_plan")
    calendar_days: Mapped[list[RateCalendarDay]] = relationship(back_populates="rate_plan")


class RatePlanStayRule(Base, TimestampMixin):
    __tablename__ = "rate_plan_stay_rule"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    rate_plan_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("rate_plan.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200))
    min_stay_days: Mapped[int] = mapped_column(Integer, default=1)
    discount_rate: Mapped[Decimal] = mapped_column(Numeric(7, 4), default=0)
    deposit_override: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    cleaning_fee_override: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    check_in_time_override: Mapped[str | None] = mapped_column(String(20))
    check_out_time_override: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE")

    rate_plan: Mapped[RatePlan] = relationship(back_populates="stay_rules")


class RateCalendarDay(Base, TimestampMixin):
    __tablename__ = "rate_calendar_day"
    __table_args__ = (
        UniqueConstraint(
            "rate_plan_id",
            "date",
            name="uq_rate_calendar_day_rate_plan_date",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    rate_plan_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("rate_plan.id"),
        index=True,
    )
    date: Mapped[date] = mapped_column(Date, index=True)
    daily_rent_override: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    name: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE")

    rate_plan: Mapped[RatePlan] = relationship(back_populates="calendar_days")


class Room(Base, TimestampMixin):
    __tablename__ = "room"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    building_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("building.id"),
        index=True,
    )
    room_type_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("room_types.id"),
        index=True,
    )
    room_number: Mapped[str] = mapped_column(String(80))
    floor: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(40), default="AVAILABLE")
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    floor_information: Mapped[dict[str, Any] | None] = mapped_column(JSON)

    building: Mapped[Building] = relationship(back_populates="rooms")
    room_type: Mapped[RoomType] = relationship(back_populates="rooms")
    schedule_blocks: Mapped[list[RoomScheduleBlock]] = relationship(back_populates="room")
    reservations: Mapped[list[Reservation]] = relationship(back_populates="room")


class RoomUtilityRule(Base, TimestampMixin):
    __tablename__ = "room_utility_rule"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    room_type_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("room_types.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200))
    min_stay_days: Mapped[int] = mapped_column(Integer, default=1)
    billing_type: Mapped[str] = mapped_column(String(80), default="PER_STAY")
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE")

    room_type: Mapped[RoomType] = relationship(back_populates="utility_rules")


class ListingReview(Base, TimestampMixin):
    __tablename__ = "listing_review"
    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'IN_REVIEW', 'APPROVED', 'CHANGES_REQUESTED')",
            name="ck_listing_review_status",
        ),
        CheckConstraint(
            "risk_level IN ('LOW', 'MEDIUM', 'HIGH')",
            name="ck_listing_review_risk_level",
        ),
        Index(
            "ix_listing_review_org_room_type_status_submitted_at",
            "organization_id",
            "room_type_id",
            "status",
            "submitted_at",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    building_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("building.id"),
        index=True,
    )
    room_type_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("room_types.id"),
        index=True,
    )
    status: Mapped[str] = mapped_column(String(40), default="PENDING", index=True)
    risk_level: Mapped[str] = mapped_column(String(20), default="LOW")
    submitted_by_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    reviewed_by_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    reviewer_note: Mapped[str | None] = mapped_column(Text)
    checks: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RoomScheduleBlock(Base, TimestampMixin):
    __tablename__ = "room_schedule_block"
    __table_args__ = (
        Index(
            "ix_room_schedule_block_org_room_status_range",
            "organization_id",
            "room_id",
            "status",
            "start_at",
            "end_at",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    room_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("room.id"), index=True)
    block_type: Mapped[str] = mapped_column(String(80))
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    status: Mapped[str] = mapped_column(String(40), default="ACTIVE")
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reason: Mapped[str | None] = mapped_column(Text)

    room: Mapped[Room] = relationship(back_populates="schedule_blocks")
    reservations: Mapped[list[Reservation]] = relationship(back_populates="schedule_block")


class Guest(Base, TimestampMixin):
    __tablename__ = "guest"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(320))
    phone: Mapped[str | None] = mapped_column(String(80))
    nationality: Mapped[str | None] = mapped_column(String(120))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    identity_verification_status: Mapped[str] = mapped_column(String(40), default="PENDING")

    reservations: Mapped[list[Reservation]] = relationship(back_populates="guest")


class Reservation(Base, TimestampMixin):
    __tablename__ = "reservation"
    __table_args__ = (
        Index(
            "ix_reservation_org_status_booked_at",
            "organization_id",
            "status",
            "booked_at",
        ),
        Index(
            "ix_reservation_consumer_booked_at",
            "consumer_user_id",
            "booked_at",
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    consumer_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    room_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("room.id"), index=True)
    guest_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("guest.id"), index=True)
    rate_plan_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("rate_plan.id"))
    room_schedule_block_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("room_schedule_block.id"),
        index=True,
    )
    source: Mapped[str] = mapped_column(String(80), default="FLEXIBLE_STAY_MARKETPLACE")
    external_reservation_id: Mapped[str | None] = mapped_column(String(200))
    idempotency_key: Mapped[str | None] = mapped_column(String(160), index=True)
    guest_count: Mapped[int] = mapped_column(Integer, default=1)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    checked_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(40), default="REQUESTED")
    rent_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    management_fee_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    utility_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    cleaning_fee_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    additional_fee_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    deposit_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    accommodation_total_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    total_charge_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    currency: Mapped[str] = mapped_column(String(10), default="KRW")
    booked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancellation_reason: Mapped[str | None] = mapped_column(Text)

    room: Mapped[Room] = relationship(back_populates="reservations")
    guest: Mapped[Guest] = relationship(back_populates="reservations")
    rate_plan: Mapped[RatePlan] = relationship()
    schedule_block: Mapped[RoomScheduleBlock | None] = relationship(back_populates="reservations")
    charges: Mapped[list[ReservationCharge]] = relationship(back_populates="reservation")


class ReservationCharge(Base, TimestampMixin):
    __tablename__ = "reservation_charge"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("reservation.id"),
        index=True,
    )
    charge_type: Mapped[str] = mapped_column(String(80))
    billing_period_start: Mapped[date | None] = mapped_column(Date)
    billing_period_end: Mapped[date | None] = mapped_column(Date)
    due_date: Mapped[date | None] = mapped_column(Date)
    description: Mapped[str | None] = mapped_column(Text)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    paid_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    status: Mapped[str] = mapped_column(String(40), default="PENDING")

    reservation: Mapped[Reservation] = relationship(back_populates="charges")


class Payment(Base, TimestampMixin):
    __tablename__ = "payment"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_charge_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    transaction_type: Mapped[str] = mapped_column(String(80))
    payment_method: Mapped[str] = mapped_column(String(80))
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    status: Mapped[str] = mapped_column(String(40), default="PENDING")
    external_payment_id: Mapped[str | None] = mapped_column(String(200))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    memo: Mapped[str | None] = mapped_column(Text)


class Revenue(Base, TimestampMixin):
    __tablename__ = "revenue"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    building_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    category: Mapped[str] = mapped_column(String(80))
    description: Mapped[str | None] = mapped_column(Text)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CleaningTask(Base, TimestampMixin):
    __tablename__ = "cleaning_task"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    room_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    assigned_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    scheduled_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    scheduled_end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    memo: Mapped[str | None] = mapped_column(Text)


class MaintenanceTask(Base, TimestampMixin):
    __tablename__ = "maintenance_task"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    building_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    room_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    room_block_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    category: Mapped[str] = mapped_column(String(100))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    assigned_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    vendor_name: Mapped[str | None] = mapped_column(String(200))
    estimated_cost: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    actual_cost: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    scheduled_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    scheduled_end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ActivityLog(Base):
    __tablename__ = "activity_log"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    actor_user_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    target_type: Mapped[str] = mapped_column(String(100))
    target_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    action: Mapped[str] = mapped_column(String(100))
    before_data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    after_data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ExceptionTask(Base, TimestampMixin):
    __tablename__ = "exception_task"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    building_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    reservation_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    target_type: Mapped[str] = mapped_column(String(100))
    target_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    exception_type: Mapped[str] = mapped_column(String(120), index=True)
    severity: Mapped[str] = mapped_column(String(20), default="P2")
    status: Mapped[str] = mapped_column(String(40), default="OPEN", index=True)
    title: Mapped[str] = mapped_column(String(240))
    description: Mapped[str | None] = mapped_column(Text)
    sla_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    automated_actions: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    action_payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolved_by: Mapped[str | None] = mapped_column(Uuid(as_uuid=False), index=True)
    resolution_note: Mapped[str | None] = mapped_column(Text)


class OperationRecord(Base, TimestampMixin):
    __tablename__ = "operation_record"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)
    building_id: Mapped[str] = mapped_column(ForeignKey("building.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    payload: Mapped[dict[str, Any]] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    __mapper_args__ = {"version_id_col": version}
