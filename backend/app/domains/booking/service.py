from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException, status

from app.db.base import utcnow
from app.db.models import (
    ActivityLog,
    Building,
    ExceptionTask,
    Guest,
    OperationRecord,
    RatePlan,
    Reservation,
    ReservationCharge,
    Revenue,
    Room,
    RoomScheduleBlock,
    RoomType,
)
from app.domains.booking.repository import BookingRepository
from app.domains.workspace.policy import read_policy
from app.domains.booking.schemas import (
    AvailabilityItem,
    AvailabilityResponse,
    AvailabilityRoom,
    ConsumerReservationRead,
    MoneyBreakdown,
    ReservationRequestCreate,
    ReservationRequestRead,
)

REQUEST_STATUS = "REQUESTED"
CONFIRMED_STATUS = "CONFIRMED"
REJECTED_STATUS = "REJECTED"
EXPIRED_STATUS = "EXPIRED"
CANCELLED_STATUS = "CANCELLED"
CHECKED_IN_STATUS = "CHECKED_IN"
CHECKED_OUT_STATUS = "CHECKED_OUT"
HOLD_BLOCK_TYPE = "RESERVATION_HOLD"
CONFIRMED_BLOCK_TYPE = "RESERVATION_CONFIRMED"
SCHEDULE_CONFLICT_EXCEPTION = "SCHEDULE_CONFLICT"
REQUEST_HOLD_TTL = timedelta(hours=2)
MONEY_QUANT = Decimal("0.01")


@dataclass(frozen=True)
class StayPeriod:
    check_in_date: date
    check_out_date: date

    def __post_init__(self) -> None:
        if self.check_in_date >= self.check_out_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="check_in_date must be before check_out_date",
            )

    @property
    def nights(self) -> int:
        return (self.check_out_date - self.check_in_date).days

    @property
    def stay_dates(self) -> list[date]:
        return [self.check_in_date + timedelta(days=offset) for offset in range(self.nights)]

    def utc_bounds(
        self,
        timezone_name: str,
        check_in_time: time | None = None,
        check_out_time: time | None = None,
    ) -> tuple[datetime, datetime]:
        tz = get_timezone(timezone_name)
        start_local = datetime.combine(
            self.check_in_date,
            check_in_time or time.min,
            tzinfo=tz,
        )
        end_local = datetime.combine(
            self.check_out_date,
            check_out_time or time.min,
            tzinfo=tz,
        )
        return start_local.astimezone(timezone.utc), end_local.astimezone(timezone.utc)

    @classmethod
    def from_block(cls, block: RoomScheduleBlock, timezone_name: str) -> StayPeriod:
        tz = get_timezone(timezone_name)
        return cls(
            check_in_date=block.start_at.astimezone(tz).date(),
            check_out_date=block.end_at.astimezone(tz).date(),
        )


class PricingService:
    def __init__(self, repository: BookingRepository) -> None:
        self.repository = repository

    def quote(self, rate_plan: RatePlan, period: StayPeriod) -> MoneyBreakdown:
        overrides = {
            row.date: row.daily_rent_override
            for row in self.repository.list_calendar_days(rate_plan.id, period.stay_dates)
            if row.daily_rent_override is not None
        }
        gross_rent = sum(
            (overrides.get(day) or rate_plan.base_daily_rent for day in period.stay_dates),
            Decimal("0"),
        )

        stay_rule = self.repository.find_best_stay_rule(rate_plan.id, period.nights)
        discount_rate = stay_rule.discount_rate if stay_rule else Decimal("0")
        discount_amount = money(gross_rent * discount_rate / Decimal("100"))
        rent_after_discount = money(gross_rent - discount_amount)
        cleaning_fee = money(
            stay_rule.cleaning_fee_override
            if stay_rule and stay_rule.cleaning_fee_override is not None
            else rate_plan.default_cleaning_fee
        )
        deposit = money(
            stay_rule.deposit_override
            if stay_rule and stay_rule.deposit_override is not None
            else rate_plan.default_deposit
        )
        management_fee, utility_amount = self._utility_amounts(rate_plan.room_type_id, period.nights)

        additional_fee = Decimal("0.00")
        tax_amount = Decimal("0.00")
        accommodation_total = money(
            rent_after_discount
            + management_fee
            + utility_amount
            + cleaning_fee
            + additional_fee
            + tax_amount
        )

        return MoneyBreakdown(
            nights=period.nights,
            rent_amount=money(gross_rent),
            discount_amount=discount_amount,
            management_fee_amount=management_fee,
            utility_amount=utility_amount,
            cleaning_fee_amount=cleaning_fee,
            additional_fee_amount=additional_fee,
            tax_amount=tax_amount,
            deposit_amount=deposit,
            accommodation_total_amount=accommodation_total,
            total_charge_amount=money(accommodation_total + deposit),
            currency="KRW",
        )

    def schedule_bounds(
        self,
        rate_plan: RatePlan,
        period: StayPeriod,
        building_timezone: str,
    ) -> tuple[datetime, datetime]:
        stay_rule = self.repository.find_best_stay_rule(rate_plan.id, period.nights)
        check_in_time = parse_clock(
            stay_rule.check_in_time_override
            if stay_rule and stay_rule.check_in_time_override
            else rate_plan.default_check_in_time
        )
        check_out_time = parse_clock(
            stay_rule.check_out_time_override
            if stay_rule and stay_rule.check_out_time_override
            else rate_plan.default_check_out_time
        )
        return period.utc_bounds(building_timezone, check_in_time, check_out_time)

    def _utility_amounts(self, room_type_id: str, nights: int) -> tuple[Decimal, Decimal]:
        management_fee = Decimal("0.00")
        utility_amount = Decimal("0.00")

        for rule in self.repository.list_utility_rules(room_type_id, nights):
            amount = self._rule_amount(rule.amount, rule.billing_type, nights)
            if "MANAGEMENT" in rule.billing_type.upper():
                management_fee += amount
            else:
                utility_amount += amount

        return money(management_fee), money(utility_amount)

    def _rule_amount(self, amount: Decimal, billing_type: str, nights: int) -> Decimal:
        normalized = billing_type.upper()
        if normalized in {"DAILY", "PER_DAY", "PER_NIGHT"}:
            return money(amount * nights)
        if normalized in {"MONTHLY", "MONTHLY_FIXED", "MONTHLY_PRORATED"}:
            return money(amount * Decimal(nights) / Decimal("30"))
        return money(amount)


class AvailabilityService:
    def __init__(self, repository: BookingRepository, pricing_service: PricingService) -> None:
        self.repository = repository
        self.pricing_service = pricing_service

    def search(
        self,
        organization_id: str,
        period: StayPeriod,
        guests: int = 1,
        building_id: str | None = None,
        room_type_id: str | None = None,
    ) -> AvailabilityResponse:
        results: list[AvailabilityItem] = []

        for room_type, building in self.repository.list_room_type_building_pairs(
            organization_id=organization_id,
            guests=guests,
            building_id=building_id,
            room_type_id=room_type_id,
        ):
            rate_plan = self.repository.find_rate_plan(
                room_type.id,
                period.check_in_date,
                period.check_out_date,
            )
            rooms = self.find_available_rooms(
                organization_id=organization_id,
                room_type=room_type,
                building=building,
                period=period,
                guests=guests,
                rate_plan=rate_plan,
            )
            if not rooms:
                continue

            quote = self.pricing_service.quote(rate_plan, period) if rate_plan else None
            rule = self.repository.find_best_stay_rule(rate_plan.id, period.nights) if rate_plan else None
            results.append(
                AvailabilityItem(
                    neighborhood=building.neighborhood,
                    overview=building.overview,
                    overview_image=building.overview_image,
                    area=room_type.area,
                    check_in_time=(rule.check_in_time_override if rule else None)
                    or (rate_plan.default_check_in_time if rate_plan else None),
                    check_out_time=(rule.check_out_time_override if rule else None)
                    or (rate_plan.default_check_out_time if rate_plan else None),
                    building_id=building.id,
                    building_name=building.name,
                    room_type_id=room_type.id,
                    room_type_name=room_type.name,
                    capacity=room_type.capacity,
                    available_room_count=len(rooms),
                    rooms=[
                        AvailabilityRoom(
                            room_id=room.id,
                            room_number=room.room_number,
                            floor=room.floor,
                        )
                        for room in rooms
                    ],
                    rate_plan_id=rate_plan.id if rate_plan else None,
                    quote=quote,
                )
            )

        return AvailabilityResponse(
            organization_id=organization_id,
            check_in_date=period.check_in_date,
            check_out_date=period.check_out_date,
            guests=guests,
            results=results,
        )

    def find_available_rooms(
        self,
        organization_id: str,
        room_type: RoomType,
        building: Building,
        period: StayPeriod,
        guests: int,
        include_unpublished: bool = False,
        lock_rows: bool = False,
        rate_plan: RatePlan | None = None,
    ) -> list[Room]:
        if room_type.capacity < guests:
            return []
        if rate_plan:
            start_at, end_at = self.pricing_service.schedule_bounds(
                rate_plan,
                period,
                building.timezone,
            )
        else:
            start_at, end_at = period.utc_bounds(building.timezone)
        return self.repository.find_available_rooms(
            organization_id=organization_id,
            room_type=room_type,
            building=building,
            start_at=start_at,
            end_at=end_at,
            include_unpublished=include_unpublished,
            lock_rows=lock_rows,
        )

    def has_conflict(
        self,
        organization_id: str,
        room_id: str,
        block: RoomScheduleBlock,
        exclude_block_id: str | None = None,
    ) -> bool:
        return self.repository.has_overlapping_block(
            organization_id=organization_id,
            room_id=room_id,
            start_at=block.start_at,
            end_at=block.end_at,
            exclude_block_id=exclude_block_id,
        )


class ReservationService:
    def __init__(
        self,
        repository: BookingRepository,
        pricing_service: PricingService,
        availability_service: AvailabilityService,
    ) -> None:
        self.repository = repository
        self.pricing_service = pricing_service
        self.availability_service = availability_service

    def create_request(
        self,
        payload: ReservationRequestCreate,
        consumer_user_id: str | None = None,
    ) -> Reservation:
        if payload.idempotency_key:
            existing = self.repository.find_reservation_by_idempotency_key(
                payload.organization_id,
                payload.idempotency_key,
            )
            if existing:
                return existing

        period = StayPeriod(payload.check_in_date, payload.check_out_date)
        room_type, building = self._get_room_type_with_building(
            payload.organization_id,
            payload.room_type_id,
        )
        if not self.repository.room_type_is_publicly_approved(
            payload.organization_id,
            payload.room_type_id,
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Room type is not publicly bookable",
            )
        if room_type.capacity < payload.guests:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Guest count exceeds room type capacity",
            )

        rate_plan = self.repository.find_rate_plan(
            payload.room_type_id,
            period.check_in_date,
            period.check_out_date,
            payload.rate_plan_id,
        )
        if not rate_plan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rate plan not found")

        rooms = self.availability_service.find_available_rooms(
            organization_id=payload.organization_id,
            room_type=room_type,
            building=building,
            period=period,
            guests=payload.guests,
            lock_rows=True,
            rate_plan=rate_plan,
        )
        if not rooms:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No rooms are available for this date range",
            )

        room = rooms[0]
        start_at, end_at = self.pricing_service.schedule_bounds(
            rate_plan,
            period,
            building.timezone,
        )
        quote = self.pricing_service.quote(rate_plan, period)

        guest = Guest(
            organization_id=payload.organization_id,
            name=payload.guest.name,
            email=payload.guest.email,
            phone=payload.guest.phone,
            nationality=payload.guest.nationality,
            date_of_birth=payload.guest.date_of_birth,
            identity_verification_status="PENDING",
        )
        self.repository.add(guest)
        self.repository.flush()

        block = RoomScheduleBlock(
            organization_id=payload.organization_id,
            room_id=room.id,
            block_type=HOLD_BLOCK_TYPE,
            start_at=start_at,
            end_at=end_at,
            status="ACTIVE",
            expires_at=utcnow() + REQUEST_HOLD_TTL,
            reason=payload.message or "reservation request",
        )
        self.repository.add(block)
        self.repository.flush()

        reservation = Reservation(
            organization_id=payload.organization_id,
            consumer_user_id=consumer_user_id,
            room_id=room.id,
            guest_id=guest.id,
            rate_plan_id=rate_plan.id,
            room_schedule_block_id=block.id,
            source=payload.source,
            external_reservation_id=payload.external_reservation_id,
            idempotency_key=payload.idempotency_key,
            guest_count=payload.guests,
            status=REQUEST_STATUS,
            rent_amount=quote.rent_amount,
            discount_amount=quote.discount_amount,
            management_fee_amount=quote.management_fee_amount,
            utility_amount=quote.utility_amount,
            cleaning_fee_amount=quote.cleaning_fee_amount,
            additional_fee_amount=quote.additional_fee_amount,
            tax_amount=quote.tax_amount,
            deposit_amount=quote.deposit_amount,
            accommodation_total_amount=quote.accommodation_total_amount,
            total_charge_amount=quote.total_charge_amount,
            currency=quote.currency,
            booked_at=utcnow(),
        )
        self.repository.add(reservation)
        self.repository.flush()

        self.repository.add(self._reservation_charge(payload, reservation, quote))
        self.repository.add(
            self._activity_log(
                organization_id=payload.organization_id,
                actor_user_id=None,
                reservation_id=reservation.id,
                action="REQUESTED",
                after_data={
                    "room_id": room.id,
                    "room_type_id": payload.room_type_id,
                    "check_in_date": period.check_in_date.isoformat(),
                    "check_out_date": period.check_out_date.isoformat(),
                },
                reason=payload.message,
            )
        )

        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def list_requests(
        self,
        organization_id: str,
        reservation_status: str = REQUEST_STATUS,
    ) -> list[ReservationRequestRead]:
        items: list[ReservationRequestRead] = []
        for (
            reservation,
            guest,
            room,
            room_type,
            block,
            building,
        ) in self.repository.list_reservation_request_rows(organization_id, reservation_status):
            period = StayPeriod.from_block(block, building.timezone)
            items.append(
                ReservationRequestRead(
                    **self._reservation_to_dict(reservation),
                    guest_name=guest.name,
                    room_number=room.room_number,
                    room_type_name=room_type.name,
                    check_in_date=period.check_in_date,
                    check_out_date=period.check_out_date,
                )
            )
        return items

    def list_consumer_reservations(
        self,
        consumer_user_id: str,
    ) -> list[ConsumerReservationRead]:
        return [
            self._consumer_reservation_read(row)
            for row in self.repository.list_consumer_reservation_rows(consumer_user_id)
        ]

    def get_consumer_reservation(
        self,
        consumer_user_id: str,
        reservation_id: str,
    ) -> ConsumerReservationRead:
        row = self.repository.get_consumer_reservation_row(
            consumer_user_id,
            reservation_id,
        )
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
        return self._consumer_reservation_read(row)

    def cancel_consumer_reservation(
        self,
        consumer_user_id: str,
        reservation_id: str,
        reason: str,
    ) -> ConsumerReservationRead:
        row = self.repository.get_consumer_reservation_row(
            consumer_user_id,
            reservation_id,
        )
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
        reservation, _guest, _room, _room_type, block, _building = row
        if reservation.status not in {REQUEST_STATUS, CONFIRMED_STATUS}:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )
        reservation.status = "CANCELLED"
        reservation.cancelled_at = utcnow()
        reservation.cancellation_reason = reason
        block.status = "CANCELLED"
        block.reason = reason
        self.repository.add(
            self._activity_log(
                organization_id=reservation.organization_id,
                actor_user_id=consumer_user_id,
                reservation_id=reservation.id,
                action="CONSUMER_CANCELLED",
                after_data={"status": "CANCELLED", "block_status": "CANCELLED"},
                reason=reason,
            )
        )
        self.repository.commit()
        return self.get_consumer_reservation(consumer_user_id, reservation_id)

    def approve(
        self,
        organization_id: str,
        reservation_id: str,
        actor_user_id: str | None = None,
        reason: str | None = None,
    ) -> Reservation:
        reservation = self._get_reservation(organization_id, reservation_id)
        if reservation.status != REQUEST_STATUS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )
        if not reservation.schedule_block:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Reservation has no schedule block",
            )

        room = self.repository.get_room(reservation.room_id)
        if not room:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
        room_type, building = self._get_room_type_with_building(organization_id, room.room_type_id)
        block = reservation.schedule_block
        period = StayPeriod.from_block(block, building.timezone)

        if self.availability_service.has_conflict(
            organization_id=organization_id,
            room_id=reservation.room_id,
            block=block,
            exclude_block_id=block.id,
        ):
            alternatives = self.availability_service.find_available_rooms(
                organization_id=organization_id,
                room_type=room_type,
                building=building,
                period=period,
                guests=1,
                lock_rows=True,
            )
            if not alternatives:
                self._record_schedule_conflict(
                    organization_id=organization_id,
                    building_id=building.id,
                    reservation=reservation,
                    block=block,
                )
                self.repository.commit()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Reservation conflicts with another active block",
                )
            room = alternatives[0]
            reservation.room_id = room.id
            block.room_id = room.id

        reservation.status = CONFIRMED_STATUS
        block.block_type = CONFIRMED_BLOCK_TYPE
        block.status = "ACTIVE"
        block.expires_at = None
        block.reason = reason or "approved by operator"

        if not self.repository.find_revenue(
            organization_id,
            reservation.id,
            "BOOKING_ACCRUAL",
        ):
            self.repository.add(
                Revenue(
                    organization_id=organization_id,
                    building_id=building.id,
                    reservation_id=reservation.id,
                    category="BOOKING_ACCRUAL",
                    description="Confirmed reservation revenue",
                    amount=reservation.accommodation_total_amount,
                    occurred_at=utcnow(),
                )
            )

        self.repository.add(
            self._activity_log(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                reservation_id=reservation.id,
                action="APPROVED",
                before_data={"status": REQUEST_STATUS},
                after_data={"status": CONFIRMED_STATUS, "room_id": reservation.room_id},
                reason=reason,
            )
        )
        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def _record_schedule_conflict(
        self,
        organization_id: str,
        building_id: str,
        reservation: Reservation,
        block: RoomScheduleBlock,
    ) -> None:
        existing = self.repository.find_open_exception(
            organization_id=organization_id,
            exception_type=SCHEDULE_CONFLICT_EXCEPTION,
            target_type="room_schedule_block",
            target_id=block.id,
        )
        if existing:
            existing.sla_due_at = utcnow() + timedelta(hours=2)
            existing.description = "Reservation approval found an overlapping active room block."
            return

        self.repository.add(
            ExceptionTask(
                organization_id=organization_id,
                building_id=building_id,
                reservation_id=reservation.id,
                target_type="room_schedule_block",
                target_id=block.id,
                exception_type=SCHEDULE_CONFLICT_EXCEPTION,
                severity="P0",
                status="OPEN",
                title="Schedule conflict during reservation approval",
                description="Reservation approval found an overlapping active room block.",
                sla_due_at=utcnow() + timedelta(hours=2),
                automated_actions=[
                    {
                        "action": "approval_recheck",
                        "result": "conflict_detected",
                    }
                ],
                action_payload={
                    "reservation_id": reservation.id,
                    "room_id": reservation.room_id,
                    "block_id": block.id,
                    "suggested_actions": ["assign_alternative_room", "reject_request"],
                },
            )
        )

    def reject(
        self,
        organization_id: str,
        reservation_id: str,
        actor_user_id: str | None,
        reason: str,
    ) -> Reservation:
        reservation = self._get_reservation(organization_id, reservation_id)
        if reservation.status not in (REQUEST_STATUS, CONFIRMED_STATUS):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )

        reservation.status = REJECTED_STATUS
        reservation.cancelled_at = utcnow()
        reservation.cancellation_reason = reason
        if reservation.schedule_block:
            reservation.schedule_block.status = "CANCELLED"
            reservation.schedule_block.reason = reason

        self.repository.add(
            self._activity_log(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                reservation_id=reservation.id,
                action="REJECTED",
                after_data={"status": REJECTED_STATUS},
                reason=reason,
            )
        )
        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def cancel_by_operator(
        self,
        organization_id: str,
        reservation_id: str,
        actor_user_id: str | None,
        reason: str | None,
    ) -> Reservation:
        reservation = self._get_reservation(organization_id, reservation_id)
        if reservation.status not in {REQUEST_STATUS, CONFIRMED_STATUS}:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )
        cancellation_reason = reason or "Cancelled by operator"
        reservation.status = CANCELLED_STATUS
        reservation.cancelled_at = utcnow()
        reservation.cancellation_reason = cancellation_reason
        if reservation.schedule_block:
            reservation.schedule_block.status = CANCELLED_STATUS
            reservation.schedule_block.reason = cancellation_reason

        self.repository.add(
            self._activity_log(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                reservation_id=reservation.id,
                action="CANCELLED",
                after_data={"status": CANCELLED_STATUS, "block_status": CANCELLED_STATUS},
                reason=cancellation_reason,
            )
        )
        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def check_in(
        self,
        organization_id: str,
        reservation_id: str,
        actor_user_id: str | None,
        reason: str | None = None,
    ) -> Reservation:
        reservation = self._get_reservation(organization_id, reservation_id)
        if reservation.status != CONFIRMED_STATUS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )
        reservation.status = CHECKED_IN_STATUS
        reservation.checked_in_at = utcnow()
        if reservation.schedule_block:
            reservation.schedule_block.status = "ACTIVE"
            reservation.schedule_block.expires_at = None
        self.repository.add(
            self._activity_log(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                reservation_id=reservation.id,
                action="CHECKED_IN",
                before_data={"status": CONFIRMED_STATUS},
                after_data={"status": CHECKED_IN_STATUS},
                reason=reason,
            )
        )
        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def check_out(
        self,
        organization_id: str,
        reservation_id: str,
        actor_user_id: str | None,
        reason: str | None = None,
    ) -> Reservation:
        reservation = self.repository.lock_for_checkout(organization_id, reservation_id)
        if not reservation:
            raise HTTPException(404, "Reservation not found")
        if reservation.status != CHECKED_IN_STATUS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reservation status is {reservation.status}",
            )
        reservation.status = CHECKED_OUT_STATUS
        reservation.checked_out_at = utcnow()
        if read_policy(self.repository.db, organization_id).cleaningTaskAutomation:
            room = self.repository.get_room(reservation.room_id)
            if room is None or room.building.organization_id != organization_id:
                raise HTTPException(409, "Checkout room unavailable")
            due = reservation.checked_out_at.astimezone(ZoneInfo("Asia/Seoul")).date()
            self.repository.add(OperationRecord(
                building_id=room.building_id,
                kind="tasks",
                payload={
                    "room": room.room_number, "title": "퇴실 후 청소",
                    "origin": "turnover", "category": "청소", "description": "",
                    "assignee": "", "dueDate": due.isoformat(), "priority": "normal",
                    "status": "open", "notes": [], "reservationId": reservation.id,
                },
            ))
        if reservation.schedule_block:
            reservation.schedule_block.status = "COMPLETED"
            reservation.schedule_block.reason = reason or reservation.schedule_block.reason
        self.repository.add(
            self._activity_log(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                reservation_id=reservation.id,
                action="CHECKED_OUT",
                before_data={"status": CHECKED_IN_STATUS},
                after_data={"status": CHECKED_OUT_STATUS, "block_status": "COMPLETED"},
                reason=reason,
            )
        )
        self.repository.commit()
        self.repository.refresh(reservation)
        return reservation

    def expire_stale_holds(self, organization_id: str | None = None) -> int:
        now = utcnow()
        expired_count = 0

        for reservation, block in self.repository.list_expired_hold_rows(
            now,
            organization_id=organization_id,
        ):
            reservation.status = EXPIRED_STATUS
            reservation.cancelled_at = now
            reservation.cancellation_reason = "Reservation hold expired"
            block.status = EXPIRED_STATUS
            block.reason = "Hold expired by worker"
            self.repository.add(
                self._activity_log(
                    organization_id=reservation.organization_id,
                    actor_user_id=None,
                    reservation_id=reservation.id,
                    action="EXPIRED",
                    before_data={"status": REQUEST_STATUS},
                    after_data={"status": EXPIRED_STATUS, "block_status": EXPIRED_STATUS},
                    reason="Reservation hold expired",
                )
            )
            expired_count += 1

        if expired_count:
            self.repository.commit()
        return expired_count

    def _get_room_type_with_building(
        self,
        organization_id: str,
        room_type_id: str,
    ) -> tuple[RoomType, Building]:
        row = self.repository.get_room_type_with_building(organization_id, room_type_id)
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
        return row

    def _get_reservation(self, organization_id: str, reservation_id: str) -> Reservation:
        reservation = self.repository.get_reservation_for_org(organization_id, reservation_id)
        if not reservation:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
        return reservation

    def _reservation_charge(
        self,
        payload: ReservationRequestCreate,
        reservation: Reservation,
        quote: MoneyBreakdown,
    ) -> ReservationCharge:
        return ReservationCharge(
            organization_id=payload.organization_id,
            reservation_id=reservation.id,
            charge_type="RESERVATION_TOTAL",
            billing_period_start=payload.check_in_date,
            billing_period_end=payload.check_out_date,
            due_date=payload.check_in_date,
            description="Reservation request charge",
            amount=quote.total_charge_amount,
            paid_amount=Decimal("0"),
            status="PENDING",
        )

    def _activity_log(
        self,
        organization_id: str,
        actor_user_id: str | None,
        reservation_id: str,
        action: str,
        before_data: dict | None = None,
        after_data: dict | None = None,
        reason: str | None = None,
    ) -> ActivityLog:
        return ActivityLog(
            organization_id=organization_id,
            actor_user_id=actor_user_id,
            target_type="reservation",
            target_id=reservation_id,
            action=action,
            before_data=before_data,
            after_data=after_data,
            reason=reason,
        )

    def _reservation_to_dict(self, reservation: Reservation) -> dict:
        return {
            "id": reservation.id,
            "organization_id": reservation.organization_id,
            "consumer_user_id": reservation.consumer_user_id,
            "room_id": reservation.room_id,
            "guest_id": reservation.guest_id,
            "rate_plan_id": reservation.rate_plan_id,
            "room_schedule_block_id": reservation.room_schedule_block_id,
            "source": reservation.source,
            "external_reservation_id": reservation.external_reservation_id,
            "idempotency_key": reservation.idempotency_key,
            "guest_count": reservation.guest_count,
            "checked_in_at": reservation.checked_in_at,
            "checked_out_at": reservation.checked_out_at,
            "status": reservation.status,
            "rent_amount": reservation.rent_amount,
            "discount_amount": reservation.discount_amount,
            "management_fee_amount": reservation.management_fee_amount,
            "utility_amount": reservation.utility_amount,
            "cleaning_fee_amount": reservation.cleaning_fee_amount,
            "additional_fee_amount": reservation.additional_fee_amount,
            "tax_amount": reservation.tax_amount,
            "deposit_amount": reservation.deposit_amount,
            "accommodation_total_amount": reservation.accommodation_total_amount,
            "total_charge_amount": reservation.total_charge_amount,
            "currency": reservation.currency,
            "booked_at": reservation.booked_at,
            "cancelled_at": reservation.cancelled_at,
            "cancellation_reason": reservation.cancellation_reason,
        }

    def _consumer_reservation_read(
        self,
        row: tuple[Reservation, Guest, Room, RoomType, RoomScheduleBlock, Building],
    ) -> ConsumerReservationRead:
        reservation, _guest, _room, room_type, block, building = row
        period = StayPeriod.from_block(block, building.timezone)
        image = building.overview_image
        return ConsumerReservationRead(
            id=reservation.id,
            public_token=reservation.id,
            building_id=building.id,
            building_name=building.name,
            room_type_id=room_type.id,
            room_type_name=room_type.name,
            district=building.neighborhood or building.address,
            check_in_date=period.check_in_date,
            check_out_date=period.check_out_date,
            guests=reservation.guest_count,
            total_charge_amount=reservation.total_charge_amount,
            accommodation_total_amount=reservation.accommodation_total_amount,
            deposit_amount=reservation.deposit_amount,
            currency=reservation.currency,
            status=reservation.status,
            image=image,
            booked_at=reservation.booked_at,
            cancelled_at=reservation.cancelled_at,
            cancellation_reason=reservation.cancellation_reason,
        )


def get_timezone(timezone_name: str) -> ZoneInfo:
    try:
        return ZoneInfo(timezone_name)
    except ZoneInfoNotFoundError:
        return ZoneInfo("Asia/Seoul")


def parse_clock(value: str | None) -> time | None:
    if not value:
        return None
    try:
        hour, minute = value.split(":", maxsplit=1)
        return time(hour=int(hour), minute=int(minute[:2]))
    except ValueError:
        return None


def money(value: Decimal) -> Decimal:
    return Decimal(value).quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)
