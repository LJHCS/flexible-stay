from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import utcnow
from app.db.models import (
    CleaningTask,
    ExceptionTask,
    MaintenanceTask,
    Reservation,
    ReservationCharge,
    Room,
    RoomScheduleBlock,
    RoomType,
    Building,
)


class ExceptionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_open(self, organization_id: str) -> list[ExceptionTask]:
        return list(
            self.db.scalars(
                select(ExceptionTask)
                .where(
                    ExceptionTask.organization_id == organization_id,
                    ExceptionTask.status == "OPEN",
                )
                .order_by(
                    ExceptionTask.severity.asc(),
                    ExceptionTask.sla_due_at.asc().nullslast(),
                    ExceptionTask.created_at.asc(),
                )
            )
        )

    def get_for_org(self, organization_id: str, exception_id: str) -> ExceptionTask | None:
        return self.db.scalar(
            select(ExceptionTask).where(
                ExceptionTask.organization_id == organization_id,
                ExceptionTask.id == exception_id,
            )
        )

    def find_open(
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

    def add(self, task: ExceptionTask) -> None:
        self.db.add(task)

    def list_pending_reservation_rows(
        self,
        organization_id: str,
    ) -> list[tuple[Reservation, Room, RoomType, Building]]:
        return list(
            self.db.execute(
                select(Reservation, Room, RoomType, Building)
                .join(Room, Room.id == Reservation.room_id)
                .join(RoomType, RoomType.id == Room.room_type_id)
                .join(Building, Building.id == RoomType.building_id)
                .where(
                    Reservation.organization_id == organization_id,
                    Reservation.status == "REQUESTED",
                )
            ).all()
        )

    def list_expiring_hold_rows(
        self,
        organization_id: str,
        now: datetime,
        until: datetime,
    ) -> list[tuple[Reservation, RoomScheduleBlock]]:
        return list(
            self.db.execute(
                select(Reservation, RoomScheduleBlock)
                .join(
                    RoomScheduleBlock,
                    RoomScheduleBlock.id == Reservation.room_schedule_block_id,
                )
                .where(
                    Reservation.organization_id == organization_id,
                    Reservation.status == "REQUESTED",
                    RoomScheduleBlock.block_type == "RESERVATION_HOLD",
                    RoomScheduleBlock.status == "ACTIVE",
                    RoomScheduleBlock.expires_at.is_not(None),
                    RoomScheduleBlock.expires_at > now,
                    RoomScheduleBlock.expires_at <= until,
                )
            ).all()
        )

    def list_overdue_charges(
        self,
        organization_id: str,
        today: date,
    ) -> list[ReservationCharge]:
        return list(
            self.db.scalars(
                select(ReservationCharge).where(
                    ReservationCharge.organization_id == organization_id,
                    ReservationCharge.due_date.is_not(None),
                    ReservationCharge.due_date < today,
                    ReservationCharge.status.notin_(("PAID", "CANCELLED", "VOID")),
                )
            )
        )

    def list_financial_approval_charges(
        self,
        organization_id: str,
    ) -> list[ReservationCharge]:
        return list(
            self.db.scalars(
                select(ReservationCharge).where(
                    ReservationCharge.organization_id == organization_id,
                    ReservationCharge.charge_type.in_(("REFUND", "DEPOSIT_SETTLEMENT")),
                    ReservationCharge.status == "PENDING_APPROVAL",
                )
            )
        )

    def list_delayed_cleaning_tasks(
        self,
        organization_id: str,
        now: datetime,
    ) -> list[CleaningTask]:
        return list(
            self.db.scalars(
                select(CleaningTask).where(
                    CleaningTask.organization_id == organization_id,
                    CleaningTask.completed_at.is_(None),
                    CleaningTask.scheduled_end_at.is_not(None),
                    CleaningTask.scheduled_end_at < now,
                )
            )
        )

    def list_delayed_maintenance_tasks(
        self,
        organization_id: str,
        now: datetime,
    ) -> list[MaintenanceTask]:
        return list(
            self.db.scalars(
                select(MaintenanceTask).where(
                    MaintenanceTask.organization_id == organization_id,
                    MaintenanceTask.completed_at.is_(None),
                    MaintenanceTask.scheduled_end_at.is_not(None),
                    MaintenanceTask.scheduled_end_at < now,
                )
            )
        )

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()


class ExceptionTaskFactory:
    @staticmethod
    def build(
        *,
        organization_id: str,
        exception_type: str,
        target_type: str,
        target_id: str,
        title: str,
        severity: str,
        building_id: str | None = None,
        reservation_id: str | None = None,
        description: str | None = None,
        sla_due_at: datetime | None = None,
        automated_actions: list[dict] | None = None,
        action_payload: dict | None = None,
    ) -> ExceptionTask:
        return ExceptionTask(
            organization_id=organization_id,
            building_id=building_id,
            reservation_id=reservation_id,
            target_type=target_type,
            target_id=target_id,
            exception_type=exception_type,
            severity=severity,
            status="OPEN",
            title=title,
            description=description,
            sla_due_at=sla_due_at,
            automated_actions=automated_actions,
            action_payload=action_payload,
            created_at=utcnow(),
            updated_at=utcnow(),
        )
