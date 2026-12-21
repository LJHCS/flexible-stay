from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.db.models import (
    AuthRefreshSession,
    LocalCredential,
    PlatformStaffRole,
    User,
    Workspace,
    WorkspaceMembership,
)


class AuthRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add(self, value: object) -> None:
        self.db.add(value)

    def get_user_by_normalized_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email_normalized == email))

    def get_user(self, user_id: str) -> User | None:
        return self.db.get(User, user_id)

    def get_user_for_token(self, user_id: str, issued_at: datetime) -> User | None:
        return self.db.scalar(
            select(User)
            .join(LocalCredential)
            .where(User.id == user_id, LocalCredential.password_updated_at <= issued_at)
        )

    def get_credential_for_update(self, user_id: str) -> LocalCredential | None:
        # Parallel password guesses must not lose failed-attempt increments.
        return self.db.get(LocalCredential, user_id, with_for_update=True)

    def list_workspace_memberships(
        self,
        user_id: str,
    ) -> list[WorkspaceMembership]:
        return list(
            self.db.scalars(
                select(WorkspaceMembership)
                .options(joinedload(WorkspaceMembership.workspace))
                .where(
                    WorkspaceMembership.user_id == user_id,
                    WorkspaceMembership.status == "ACTIVE",
                )
                .order_by(WorkspaceMembership.joined_at.asc())
            )
        )

    def has_operator_access(self, user_id: str) -> bool:
        membership_id = self.db.scalar(
            select(WorkspaceMembership.id)
            .join(Workspace, Workspace.id == WorkspaceMembership.workspace_id)
            .where(
                WorkspaceMembership.user_id == user_id,
                WorkspaceMembership.status == "ACTIVE",
                Workspace.status.in_(("ACTIVE", "ONBOARDING")),
            )
            .limit(1)
        )
        return membership_id is not None

    def get_platform_staff_role(self, user_id: str) -> PlatformStaffRole | None:
        return self.db.get(PlatformStaffRole, user_id)

    def add_refresh_session(self, session: AuthRefreshSession) -> None:
        self.db.add(session)

    def get_refresh_session_for_update(
        self,
        token_hash: str,
    ) -> AuthRefreshSession | None:
        # Serialize rotation with password changes, always locking credentials first.
        session_user = (
            select(AuthRefreshSession.user_id)
            .where(AuthRefreshSession.token_hash == token_hash)
            .scalar_subquery()
        )
        self.db.scalar(
            select(LocalCredential.user_id)
            .where(LocalCredential.user_id == session_user)
            .with_for_update()
        )
        return self.db.scalar(
            select(AuthRefreshSession)
            .where(AuthRefreshSession.token_hash == token_hash)
            .with_for_update()
        )

    def rotate_refresh_session(
        self,
        session_id: str,
        token_hash: str,
        replaced_by_id: str,
        used_at: datetime,
    ) -> bool:
        result = self.db.execute(
            update(AuthRefreshSession)
            .where(
                AuthRefreshSession.id == session_id,
                AuthRefreshSession.token_hash == token_hash,
                AuthRefreshSession.revoked_at.is_(None),
                AuthRefreshSession.replaced_by_id.is_(None),
            )
            .values(
                revoked_at=used_at,
                last_used_at=used_at,
                replaced_by_id=replaced_by_id,
            )
            .execution_options(synchronize_session=False)
        )
        return result.rowcount == 1

    def revoke_user_sessions(self, user_id: str, revoked_at: datetime) -> None:
        self.db.execute(
            update(AuthRefreshSession)
            .where(
                AuthRefreshSession.user_id == user_id,
                AuthRefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )

    def revoke_session(self, session_id: str, revoked_at: datetime) -> None:
        self.db.execute(
            update(AuthRefreshSession)
            .where(
                AuthRefreshSession.id == session_id,
                AuthRefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at, last_used_at=revoked_at)
            .execution_options(synchronize_session=False)
        )

    def revoke_family(self, family_id: str, revoked_at: datetime) -> None:
        self.db.execute(
            update(AuthRefreshSession)
            .where(
                AuthRefreshSession.family_id == family_id,
                AuthRefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
            .execution_options(synchronize_session=False)
        )

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()
