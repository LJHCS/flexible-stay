from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import aliased
from sqlalchemy.orm import Session

from app.db.base import utcnow
from app.db.models import (
    ActivityLog,
    Building,
    ExceptionTask,
    Guest,
    RateCalendarDay,
    ListingReview,
    RatePlan,
    RatePlanStayRule,
    Reservation,
    ReservationCharge,
    Revenue,
    Room,
    RoomScheduleBlock,
    RoomType,
    RoomUtilityRule,
)

ACTIVE_BLOCK_STATUSES = ("ACTIVE", "HELD", "CONFIRMED")
BOOKABLE_ROOM_STATUSES = ("AVAILABLE", "ACTIVE", "PUBLISHED")
ACTIVE_RATE_STATUSES = ("ACTIVE", "PUBLISHED")


class BookingRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_room_type_building_pairs(
        self,
        organization_id: str,
        guests: int,
        building_id: str | None = None,
        room_type_id: str | None = None,
    ) -> list[tuple[RoomType, Building]]:
        latest_review = aliased(ListingReview)
        latest_subquery = (
            select(func.max(latest_review.submitted_at))
            .where(
                latest_review.organization_id == organization_id,
                latest_review.room_type_id == RoomType.id,
            )
            .correlate(RoomType)
            .scalar_subquery()
        )
        approved_review_exists = (
            select(ListingReview.id)
            .where(
                ListingReview.organization_id == organization_id,
                ListingReview.room_type_id == RoomType.id,
                ListingReview.status == "APPROVED",
                ListingReview.submitted_at == latest_subquery,
            )
            .exists()
        )

        stmt = (
            select(RoomType, Building)
            .join(Building, Building.id == RoomType.building_id)
            .where(
                Building.organization_id == organization_id,
                Building.status == "ACTIVE",
                RoomType.capacity >= guests,
                approved_review_exists,
            )
            .order_by(Building.name.asc(), RoomType.name.asc())
        )
        if building_id:
            stmt = stmt.where(Building.id == building_id)
        if room_type_id:
            stmt = stmt.where(RoomType.id == room_type_id)
        return list(self.db.execute(stmt).all())

    def get_room_type_with_building(
        self,
        organization_id: str,
        room_type_id: str,
    ) -> tuple[RoomType, Building] | None:
        row = self.db.execute(
            select(RoomType, Building)
            .join(Building, Building.id == RoomType.building_id)
            .where(RoomType.id == room_type_id, Building.organization_id == organization_id)
        ).one_or_none()
        if not row:
            return None
        return row[0], row[1]

    def room_type_is_publicly_approved(
        self,
        organization_id: str,
        room_type_id: str,
    ) -> bool:
        latest_review = aliased(ListingReview)
        latest_subquery = (
            select(func.max(latest_review.submitted_at))
            .where(
                latest_review.organization_id == organization_id,
                latest_review.room_type_id == room_type_id,
            )
            .scalar_subquery()
        )
        return (
            self.db.scalar(
                select(ListingReview.id)
                .where(
                    ListingReview.organization_id == organization_id,
                    ListingReview.room_type_id == room_type_id,
                    ListingReview.status == "APPROVED",
                    ListingReview.submitted_at == latest_subquery,
                )
                .limit(1)
            )
            is not None
        )

    def get_room(self, room_id: str) -> Room | None:
        return self.db.get(Room, room_id)

    def find_available_rooms(
        self,
        organization_id: str,
        room_type: RoomType,
        building: Building,
        start_at: datetime,
        end_at: datetime,
        include_unpublished: bool = False,
        lock_rows: bool = False,
    ) -> list[Room]:
        overlap_exists = (
            select(RoomScheduleBlock.id)
            .where(
                RoomScheduleBlock.organization_id == organization_id,
                RoomScheduleBlock.room_id == Room.id,
                RoomScheduleBlock.start_at < end_at,
                RoomScheduleBlock.end_at > start_at,
                RoomScheduleBlock.status.in_(ACTIVE_BLOCK_STATUSES),
                or_(
                    RoomScheduleBlock.expires_at.is_(None),
                    RoomScheduleBlock.expires_at > utcnow(),
                ),
            )
            .exists()
        )

        stmt = (
            select(Room)
            .where(
                Room.room_type_id == room_type.id,
                Room.building_id == building.id,
                Room.status.in_(BOOKABLE_ROOM_STATUSES),
                ~overlap_exists,
            )
            .order_by(Room.room_number.asc())
        )
        if not include_unpublished:
            stmt = stmt.where(Room.is_published.is_(True))
        if lock_rows:
            stmt = stmt.with_for_update(skip_locked=True)
        return list(self.db.scalars(stmt))

    def has_overlapping_block(
        self,
        organization_id: str,
        room_id: str,
        start_at: datetime,
        end_at: datetime,
        exclude_block_id: str | None = None,
    ) -> bool:
        stmt = select(RoomScheduleBlock.id).where(
            RoomScheduleBlock.organization_id == organization_id,
            RoomScheduleBlock.room_id == room_id,
            RoomScheduleBlock.start_at < end_at,
            RoomScheduleBlock.end_at > start_at,
            RoomScheduleBlock.status.in_(ACTIVE_BLOCK_STATUSES),
            or_(RoomScheduleBlock.expires_at.is_(None), RoomScheduleBlock.expires_at > utcnow()),
        )
        if exclude_block_id:
            stmt = stmt.where(RoomScheduleBlock.id != exclude_block_id)
        return self.db.scalar(stmt.limit(1)) is not None

    def find_rate_plan(
        self,
        room_type_id: str,
        check_in_date: date,
        check_out_date: date,
        rate_plan_id: str | None = None,
    ) -> RatePlan | None:
        stmt = select(RatePlan).where(
            RatePlan.room_type_id == room_type_id,
            RatePlan.status.in_(ACTIVE_RATE_STATUSES),
            or_(RatePlan.valid_from.is_(None), RatePlan.valid_from <= check_in_date),
            or_(RatePlan.valid_to.is_(None), RatePlan.valid_to >= check_out_date),
        )
        if rate_plan_id:
            stmt = stmt.where(RatePlan.id == rate_plan_id)
        return self.db.scalar(stmt.order_by(RatePlan.created_at.desc()).limit(1))

    def list_calendar_days(self, rate_plan_id: str, dates: list[date]) -> list[RateCalendarDay]:
        return list(
            self.db.scalars(
                select(RateCalendarDay).where(
                    RateCalendarDay.rate_plan_id == rate_plan_id,
                    RateCalendarDay.date.in_(dates),
                    RateCalendarDay.status.in_(ACTIVE_RATE_STATUSES),
                )
            )
        )

    def find_best_stay_rule(self, rate_plan_id: str, nights: int) -> RatePlanStayRule | None:
        return self.db.scalar(
            select(RatePlanStayRule)
            .where(
                RatePlanStayRule.rate_plan_id == rate_plan_id,
                RatePlanStayRule.min_stay_days <= nights,
                RatePlanStayRule.status.in_(ACTIVE_RATE_STATUSES),
            )
            .order_by(RatePlanStayRule.min_stay_days.desc())
            .limit(1)
        )

    def list_utility_rules(self, room_type_id: str, nights: int) -> list[RoomUtilityRule]:
        return list(
            self.db.scalars(
                select(RoomUtilityRule)
                .where(
                    RoomUtilityRule.room_type_id == room_type_id,
                    RoomUtilityRule.min_stay_days <= nights,
                    RoomUtilityRule.status.in_(ACTIVE_RATE_STATUSES),
                )
                .order_by(RoomUtilityRule.min_stay_days.desc())
            )
        )

    def get_reservation_for_org(
        self,
        organization_id: str,
        reservation_id: str,
    ) -> Reservation | None:
        return self.db.scalar(
            select(Reservation).where(
                Reservation.id == reservation_id,
                Reservation.organization_id == organization_id,
            )
        )

    def lock_for_checkout(self, organization_id: str, reservation_id: str) -> Reservation | None:
        return self.db.scalar(
            select(Reservation).where(
                Reservation.id == reservation_id,
                Reservation.organization_id == organization_id,
            ).with_for_update()
        )

    def find_reservation_by_idempotency_key(
        self,
        organization_id: str,
        idempotency_key: str,
    ) -> Reservation | None:
        return self.db.scalar(
            select(Reservation).where(
                Reservation.organization_id == organization_id,
                Reservation.idempotency_key == idempotency_key,
            )
        )

    def list_expired_hold_rows(
        self,
        now: datetime,
        organization_id: str | None = None,
    ) -> list[tuple[Reservation, RoomScheduleBlock]]:
        stmt = (
            select(Reservation, RoomScheduleBlock)
            .join(
                RoomScheduleBlock,
                RoomScheduleBlock.id == Reservation.room_schedule_block_id,
            )
            .where(
                Reservation.status == "REQUESTED",
                RoomScheduleBlock.block_type == "RESERVATION_HOLD",
                RoomScheduleBlock.status == "ACTIVE",
                RoomScheduleBlock.expires_at.is_not(None),
                RoomScheduleBlock.expires_at <= now,
            )
        )
        if organization_id:
            stmt = stmt.where(Reservation.organization_id == organization_id)
        return list(self.db.execute(stmt).all())

    def list_reservation_request_rows(
        self,
        organization_id: str,
        reservation_status: str,
    ) -> list[tuple[Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building]]:
        stmt = (
            select(Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building)
            .join(Guest, Guest.id == Reservation.guest_id)
            .join(Room, Room.id == Reservation.room_id)
            .join(RoomType, RoomType.id == Room.room_type_id)
            .join(Building, Building.id == RoomType.building_id)
            .join(RoomScheduleBlock, RoomScheduleBlock.id == Reservation.room_schedule_block_id)
            .where(Reservation.organization_id == organization_id)
            .order_by(Reservation.booked_at.desc())
        )
        if reservation_status:
            stmt = stmt.where(Reservation.status == reservation_status)
        return list(self.db.execute(stmt).all())

    def list_consumer_reservation_rows(
        self,
        consumer_user_id: str,
    ) -> list[tuple[Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building]]:
        return list(
            self.db.execute(
                select(Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building)
                .join(Guest, Guest.id == Reservation.guest_id)
                .join(Room, Room.id == Reservation.room_id)
                .join(RoomType, RoomType.id == Room.room_type_id)
                .join(Building, Building.id == RoomType.building_id)
                .join(RoomScheduleBlock, RoomScheduleBlock.id == Reservation.room_schedule_block_id)
                .where(Reservation.consumer_user_id == consumer_user_id)
                .order_by(Reservation.booked_at.desc())
            ).all()
        )

    def get_consumer_reservation_row(
        self,
        consumer_user_id: str,
        reservation_id: str,
    ) -> tuple[Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building] | None:
        row = self.db.execute(
            select(Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building)
            .join(Guest, Guest.id == Reservation.guest_id)
            .join(Room, Room.id == Reservation.room_id)
            .join(RoomType, RoomType.id == Room.room_type_id)
            .join(Building, Building.id == RoomType.building_id)
            .join(RoomScheduleBlock, RoomScheduleBlock.id == Reservation.room_schedule_block_id)
            .where(
                Reservation.consumer_user_id == consumer_user_id,
                Reservation.id == reservation_id,
            )
        ).one_or_none()
        if row is None:
            return None
        return row[0], row[1], row[2], row[3], row[4], row[5]

    def find_revenue(
        self,
        organization_id: str,
        reservation_id: str,
        category: str,
    ) -> Revenue | None:
        return self.db.scalar(
            select(Revenue).where(
                Revenue.organization_id == organization_id,
                Revenue.reservation_id == reservation_id,
                Revenue.category == category,
            )
        )

    def find_open_exception(
        self,
        organization_id: str,
        exception_type: str,
        target_type: str,
        target_id: str,
    ) -> ExceptionTask | None:
        return self.db.scalar(
            select(ExceptionTask).where(
                ExceptionTask.organization_id == organization_id,
                ExceptionTask.exception_type == exception_type,
                ExceptionTask.target_type == target_type,
                ExceptionTask.target_id == target_id,
                ExceptionTask.status == "OPEN",
            )
        )

    def add(self, entity: object) -> None:
        self.db.add(entity)

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
