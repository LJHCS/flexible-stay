from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import (
    AuthRefreshSession,
    Building,
    Room,
    User,
    Workspace,
    WorkspaceMembership,
)


class WorkspaceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_workspace(self, workspace_id: str) -> Workspace | None:
        return self.db.get(Workspace, workspace_id)

    def list_member_rows(
        self,
        workspace_id: str,
    ) -> list[tuple[WorkspaceMembership, User, datetime | None]]:
        last_active = (
            select(
                AuthRefreshSession.user_id,
                func.max(AuthRefreshSession.last_used_at).label("last_active_at"),
            )
            .group_by(AuthRefreshSession.user_id)
            .subquery()
        )
        return list(
            self.db.execute(
                select(
                    WorkspaceMembership,
                    User,
                    last_active.c.last_active_at,
                )
                .join(User, User.id == WorkspaceMembership.user_id)
                .outerjoin(
                    last_active,
                    last_active.c.user_id == User.id,
                )
                .where(WorkspaceMembership.workspace_id == workspace_id)
                .order_by(
                    WorkspaceMembership.joined_at.asc(),
                    WorkspaceMembership.id.asc(),
                )
            )
        )

    def get_user_by_normalized_email(self, email_normalized: str) -> User | None:
        return self.db.scalar(
            select(User).where(User.email_normalized == email_normalized)
        )

    def get_membership_for_user(
        self,
        workspace_id: str,
        user_id: str,
    ) -> WorkspaceMembership | None:
        return self.db.scalar(
            select(WorkspaceMembership).where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.user_id == user_id,
            )
        )

    def add_user(self, user: User) -> User:
        self.db.add(user)
        return user

    def add_membership(self, membership: WorkspaceMembership) -> WorkspaceMembership:
        self.db.add(membership)
        return membership

    def count_active_rooms(self, workspace_id: str) -> int:
        return int(
            self.db.scalar(
                select(func.count(Room.id))
                .join(Building, Building.id == Room.building_id)
                .where(
                    Building.organization_id == workspace_id,
                    Room.status != "RETIRED",
                )
            )
            or 0
        )

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
