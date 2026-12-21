from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException, status

from app.db.base import utcnow
from app.db.models import ExceptionTask
from app.domains.exceptions.repository import ExceptionRepository, ExceptionTaskFactory
from app.domains.workspace.policy import read_policy


class ExceptionQueueService:
    def __init__(self, repository: ExceptionRepository) -> None:
        self.repository = repository

    def list_open(self, organization_id: str, refresh: bool = True) -> list[ExceptionTask]:
        if refresh:
            self.refresh(organization_id)
        return self.repository.list_open(organization_id)

    def refresh(self, organization_id: str) -> int:
        now = utcnow()
        created_or_updated = 0
        created_or_updated += self._ensure_reservation_approval_exceptions(organization_id, now)
        created_or_updated += self._ensure_hold_expiring_exceptions(organization_id, now)
        if read_policy(self.repository.db, organization_id).paymentReminder:
            created_or_updated += self._ensure_payment_exceptions(organization_id, now)
        created_or_updated += self._ensure_field_operation_exceptions(organization_id, now)
        self.repository.commit()
        return created_or_updated

    def resolve(
        self,
        organization_id: str,
        exception_id: str,
        actor_user_id: str | None,
        resolution_note: str | None,
    ) -> ExceptionTask:
        task = self.repository.get_for_org(organization_id, exception_id)
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exception not found")
        if task.status != "OPEN":
            return task

        task.status = "RESOLVED"
        task.resolved_at = utcnow()
        task.resolved_by = actor_user_id
        task.resolution_note = resolution_note
        self.repository.commit()
        return task

    def _ensure(
        self,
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
        sla_due_at=None,
        automated_actions: list[dict] | None = None,
        action_payload: dict | None = None,
    ) -> int:
        existing = self.repository.find_open(
            organization_id,
            exception_type,
            target_type,
            target_id,
        )
        if existing:
            existing.title = title
            existing.severity = severity
            existing.description = description
            existing.sla_due_at = sla_due_at
            existing.automated_actions = automated_actions
            existing.action_payload = action_payload
            existing.updated_at = utcnow()
            return 0

        self.repository.add(
            ExceptionTaskFactory.build(
                organization_id=organization_id,
                exception_type=exception_type,
                target_type=target_type,
                target_id=target_id,
                title=title,
                severity=severity,
                building_id=building_id,
                reservation_id=reservation_id,
                description=description,
                sla_due_at=sla_due_at,
                automated_actions=automated_actions,
                action_payload=action_payload,
            )
        )
        self.repository.flush()
        return 1

    def _ensure_reservation_approval_exceptions(self, organization_id: str, now) -> int:
        count = 0
        for reservation, room, room_type, building in self.repository.list_pending_reservation_rows(
            organization_id
        ):
            count += self._ensure(
                organization_id=organization_id,
                building_id=building.id,
                reservation_id=reservation.id,
                exception_type="RESERVATION_APPROVAL_PENDING",
                target_type="reservation",
                target_id=reservation.id,
                severity="P1",
                title="예약 승인 대기",
                description=f"{room_type.name} {room.room_number} 예약 요청을 확인해야 합니다.",
                sla_due_at=reservation.booked_at + timedelta(hours=12),
                automated_actions=[
                    {"action": "room_hold_created", "at": reservation.booked_at.isoformat()}
                ],
                action_payload={
                    "approve_endpoint": f"/admin/organizations/{organization_id}/reservations/{reservation.id}/approve",
                    "reject_endpoint": f"/admin/organizations/{organization_id}/reservations/{reservation.id}/reject",
                },
            )
        return count

    def _ensure_hold_expiring_exceptions(self, organization_id: str, now) -> int:
        count = 0
        until = now + timedelta(minutes=30)
        for reservation, block in self.repository.list_expiring_hold_rows(organization_id, now, until):
            count += self._ensure(
                organization_id=organization_id,
                reservation_id=reservation.id,
                exception_type="HOLD_EXPIRING_SOON",
                target_type="room_schedule_block",
                target_id=block.id,
                severity="P0",
                title="HOLD 만료 임박",
                description="예약 요청으로 잡아둔 객실 HOLD가 30분 이내 만료됩니다.",
                sla_due_at=block.expires_at,
                automated_actions=[
                    {"action": "hold_created", "expires_at": block.expires_at.isoformat()}
                ],
                action_payload={
                    "approve_endpoint": f"/admin/organizations/{organization_id}/reservations/{reservation.id}/approve",
                    "reservation_id": reservation.id,
                },
            )
        return count

    def _ensure_payment_exceptions(self, organization_id: str, now) -> int:
        count = 0
        today = now.date()
        for charge in self.repository.list_overdue_charges(organization_id, today):
            count += self._ensure(
                organization_id=organization_id,
                reservation_id=charge.reservation_id,
                exception_type="PAYMENT_OVERDUE",
                target_type="reservation_charge",
                target_id=charge.id,
                severity="P1",
                title="미납 발생",
                description=f"{charge.description or charge.charge_type} 청구가 납기 초과 상태입니다.",
                sla_due_at=now + timedelta(hours=24),
                automated_actions=[{"action": "payment_status_detected", "status": charge.status}],
                action_payload={"charge_id": charge.id, "reservation_id": charge.reservation_id},
            )

        for charge in self.repository.list_financial_approval_charges(organization_id):
            count += self._ensure(
                organization_id=organization_id,
                reservation_id=charge.reservation_id,
                exception_type="FINANCIAL_APPROVAL_REQUIRED",
                target_type="reservation_charge",
                target_id=charge.id,
                severity="P1",
                title="환불/보증금 정산 승인 필요",
                description=f"{charge.charge_type} 금액 승인이 필요합니다.",
                sla_due_at=now + timedelta(hours=48),
                automated_actions=[{"action": "approval_amount_calculated", "amount": str(charge.amount)}],
                action_payload={"charge_id": charge.id, "reservation_id": charge.reservation_id},
            )
        return count

    def _ensure_field_operation_exceptions(self, organization_id: str, now) -> int:
        count = 0
        for task in self.repository.list_delayed_cleaning_tasks(organization_id, now):
            count += self._ensure(
                organization_id=organization_id,
                building_id=None,
                reservation_id=task.reservation_id,
                exception_type="CLEANING_DELAYED",
                target_type="cleaning_task",
                target_id=task.id,
                severity="P0",
                title="청소 지연",
                description="체크인 전 청소 완료 시간이 지났습니다.",
                sla_due_at=task.scheduled_end_at,
                automated_actions=[{"action": "cleaning_task_created"}],
                action_payload={"cleaning_task_id": task.id, "room_id": task.room_id},
            )

        for task in self.repository.list_delayed_maintenance_tasks(organization_id, now):
            count += self._ensure(
                organization_id=organization_id,
                building_id=task.building_id,
                reservation_id=None,
                exception_type="MAINTENANCE_DELAYED",
                target_type="maintenance_task",
                target_id=task.id,
                severity="P1",
                title="시설 작업 지연",
                description=task.title,
                sla_due_at=task.scheduled_end_at,
                automated_actions=[{"action": "maintenance_task_created"}],
                action_payload={"maintenance_task_id": task.id, "room_id": task.room_id},
            )
        return count
