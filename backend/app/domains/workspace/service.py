from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError

from app.db.base import utcnow
from app.db.models import User, Workspace, WorkspaceMembership
from app.domains.auth.service import normalize_email
from app.domains.workspace.repository import WorkspaceRepository
from app.domains.workspace.schemas import (
    WorkspaceBillingRead,
    WorkspaceInvoiceRead,
    WorkspaceMemberInvite,
    WorkspaceMemberRead,
    WorkspaceNotificationPreferenceRead,
    WorkspaceNotificationPreferencesUpdate,
    WorkspaceProfileRead,
    WorkspaceProfileUpdate,
    WorkspaceSubscriptionRead,
)


DEFAULT_NOTIFICATION_PREFERENCES = [
    {
        "id": "reservation",
        "label": "새 예약과 예약 변경",
        "description": "예약 생성, 취소, 일정 변경을 알려드립니다.",
        "email": True,
        "sms": True,
    },
    {
        "id": "move",
        "label": "입주·퇴실 일정",
        "description": "오늘과 내일 처리할 입주·퇴실 업무를 알려드립니다.",
        "email": True,
        "sms": False,
    },
    {
        "id": "listing",
        "label": "숙소 등록 검수",
        "description": "검수 시작, 보완 요청, 승인 결과를 알려드립니다.",
        "email": True,
        "sms": False,
    },
    {
        "id": "billing",
        "label": "결제와 청구",
        "description": "요금제 결제와 청구서 발행 내역을 알려드립니다.",
        "email": True,
        "sms": False,
    },
]


class WorkspaceService:
    def __init__(self, repository: WorkspaceRepository) -> None:
        self.repository = repository

    def get_profile(self, workspace_id: str) -> WorkspaceProfileRead:
        return self._profile_read(self._get_workspace(workspace_id))

    def update_profile(
        self,
        workspace_id: str,
        payload: WorkspaceProfileUpdate,
    ) -> WorkspaceProfileRead:
        workspace = self._get_workspace(workspace_id)
        updates = payload.model_dump(exclude_unset=True)
        for field_name, value in updates.items():
            if isinstance(value, str):
                value = value.strip()
            setattr(workspace, field_name, value)
        self.repository.commit()
        self.repository.refresh(workspace)
        return self._profile_read(workspace)

    def list_members(self, workspace_id: str) -> list[WorkspaceMemberRead]:
        self._get_workspace(workspace_id)
        return [
            self._member_read(membership, user, last_active_at)
            for membership, user, last_active_at in self.repository.list_member_rows(
                workspace_id
            )
        ]

    def invite_member(
        self,
        workspace_id: str,
        payload: WorkspaceMemberInvite,
    ) -> WorkspaceMemberRead:
        self._get_workspace(workspace_id)
        email_normalized = normalize_email(payload.email)
        if "@" not in email_normalized:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A valid email address is required",
            )

        user = self.repository.get_user_by_normalized_email(email_normalized)
        if user is None:
            user = self.repository.add_user(
                User(
                    email=email_normalized,
                    email_normalized=email_normalized,
                    name="초대 대기",
                    status="ACTIVE",
                )
            )
            self.repository.flush()

        existing = self.repository.get_membership_for_user(workspace_id, user.id)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already a workspace member or invitee",
            )

        membership = self.repository.add_membership(
            WorkspaceMembership(
                workspace_id=workspace_id,
                user_id=user.id,
                role=payload.role,
                status="INVITED",
            )
        )
        try:
            self.repository.commit()
        except IntegrityError as exc:
            self.repository.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already a workspace member or invitee",
            ) from exc
        self.repository.refresh(user)
        self.repository.refresh(membership)
        return self._member_read(membership, user, None)

    def list_notification_preferences(
        self,
        workspace_id: str,
    ) -> list[WorkspaceNotificationPreferenceRead]:
        workspace = self._get_workspace(workspace_id)
        return self._notification_preferences_read(workspace.notification_preferences)

    def update_notification_preferences(
        self,
        workspace_id: str,
        payload: WorkspaceNotificationPreferencesUpdate,
    ) -> list[WorkspaceNotificationPreferenceRead]:
        workspace = self._get_workspace(workspace_id)
        workspace.notification_preferences = [
            preference.model_dump() for preference in payload.preferences
        ]
        self.repository.commit()
        self.repository.refresh(workspace)
        return self._notification_preferences_read(workspace.notification_preferences)

    def get_billing(self, workspace_id: str) -> WorkspaceBillingRead:
        self._get_workspace(workspace_id)
        active_rooms = self.repository.count_active_rooms(workspace_id)
        return WorkspaceBillingRead(
            subscription=WorkspaceSubscriptionRead(
                plan_name="Operator Growth",
                status="TRIAL",
                monthly_price=99000,
                included_rooms=30,
                active_rooms=active_rooms,
                renews_at=utcnow().date() + timedelta(days=30),
            ),
            invoices=[],
        )

    def _get_workspace(self, workspace_id: str) -> Workspace:
        workspace = self.repository.get_workspace(workspace_id)
        if workspace is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace not found",
            )
        return workspace

    @staticmethod
    def _profile_read(workspace: Workspace) -> WorkspaceProfileRead:
        return WorkspaceProfileRead(
            name=workspace.name,
            slug=workspace.slug,
            kind=workspace.kind,
            status=workspace.status,
            business_number=workspace.business_number or "",
            contact_name=workspace.contact_name or "",
            contact_phone=workspace.contact_phone or "",
            contact_email=workspace.contact_email or "",
        )

    @staticmethod
    def _member_read(
        membership: WorkspaceMembership,
        user: User,
        last_active_at,
    ) -> WorkspaceMemberRead:
        return WorkspaceMemberRead(
            id=membership.id,
            name=user.name,
            email=user.email,
            role=membership.role,
            status=membership.status,
            last_active_at=last_active_at,
        )

    @staticmethod
    def _notification_preferences_read(
        preferences: list[dict] | None,
    ) -> list[WorkspaceNotificationPreferenceRead]:
        source = preferences if isinstance(preferences, list) else DEFAULT_NOTIFICATION_PREFERENCES
        return [
            WorkspaceNotificationPreferenceRead.model_validate(preference)
            for preference in source
        ]
