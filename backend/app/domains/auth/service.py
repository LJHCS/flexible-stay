import unicodedata
from datetime import datetime, timedelta, timezone
from typing import cast

from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.db.base import new_id, utcnow
from app.db.models import (
    AuthRefreshSession,
    LocalCredential,
    User,
    UserPolicyConsent,
)
from app.domains.auth.repository import AuthRepository
from app.domains.auth.schemas import (
    AccessResponse,
    IdentityResponse,
    LoginRequest,
    OpsAccessRead,
    Portal,
    SignupRequest,
    WorkspaceMembershipRead,
    WorkspaceRead,
)
from app.domains.auth.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_dummy_password,
    verify_password,
)


class AuthenticationError(Exception):
    """The supplied authentication proof or portal grant is invalid."""


class RefreshTokenReuseError(AuthenticationError):
    """A rotated refresh token was presented again."""


class DuplicateEmailError(Exception):
    """A signup attempted to reuse an existing normalized email."""


def normalize_email(value: str) -> str:
    return unicodedata.normalize("NFKC", value).strip().casefold()


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def is_development_admin_email(value: str) -> bool:
    normalized = normalize_email(value)
    return normalized in {
        normalize_email("admin@flexiblestay.local"),
        normalize_email(settings.admin_auth_email),
    }


def user_authentication_allowed(user: User) -> bool:
    if user.status != "ACTIVE":
        return False
    return not is_development_admin_email(
        user.email_normalized
    ) or settings.admin_alias_enabled


class AuthService:
    def __init__(self, repository: AuthRepository) -> None:
        self.repository = repository

    def signup(
        self,
        payload: SignupRequest,
        user_agent: str | None,
    ) -> tuple[AccessResponse, str]:
        normalized_email = normalize_email(payload.email)
        if (
            is_development_admin_email(normalized_email)
            or self.repository.get_user_by_normalized_email(normalized_email) is not None
        ):
            raise DuplicateEmailError

        user = User(
            id=new_id(),
            email=normalized_email,
            email_normalized=normalized_email,
            name=payload.name,
            status="ACTIVE",
        )
        self.repository.add(user)
        self.repository.add(
            LocalCredential(
                user_id=user.id,
                password_hash=hash_password(payload.password),
            )
        )
        self.repository.add(
            UserPolicyConsent(
                user_id=user.id,
                policy_type="TERMS",
                policy_version=settings.auth_terms_version,
                accepted=True,
            )
        )
        self.repository.add(
            UserPolicyConsent(
                user_id=user.id,
                policy_type="PRIVACY",
                policy_version=settings.auth_privacy_version,
                accepted=True,
            )
        )

        refresh_token, refresh_session = self._new_refresh_session(
            user.id,
            payload.portal,
            user_agent,
        )
        self.repository.add_refresh_session(refresh_session)
        try:
            self.repository.flush()
            access = self._access_response(user.id, payload.portal)
            self.repository.commit()
        except IntegrityError as exc:
            self.repository.rollback()
            raise DuplicateEmailError from exc
        return access, refresh_token

    def login(
        self,
        payload: LoginRequest,
        user_agent: str | None,
    ) -> tuple[AccessResponse, str]:
        normalized_email = self._resolve_identifier(payload.identifier)
        user = (
            self.repository.get_user_by_normalized_email(normalized_email)
            if normalized_email is not None
            else None
        )
        if user is None:
            verify_dummy_password(payload.password)
            raise AuthenticationError

        self._verify_password(user, payload.password)
        if not self._portal_allowed(user.id, payload.portal):
            raise AuthenticationError
        return self._open_session(user.id, payload.portal, user_agent)

    def _verify_password(self, user: User, password: str) -> LocalCredential:
        credential = self.repository.get_credential_for_update(user.id)
        if credential is None:
            verify_dummy_password(password)
            raise AuthenticationError

        # Verify even while locked or disabled so those states are not exposed
        # through a noticeably faster request path.
        now = utcnow()
        password_valid = verify_password(password, credential.password_hash)
        lock_active = (
            credential.locked_until is not None
            and as_utc(credential.locked_until) > now
        )
        if lock_active or not user_authentication_allowed(user):
            raise AuthenticationError

        if credential.locked_until is not None:
            credential.locked_until = None
            credential.failed_attempts = 0

        if not password_valid:
            credential.failed_attempts = (credential.failed_attempts or 0) + 1
            if credential.failed_attempts >= settings.auth_max_failed_attempts:
                credential.locked_until = now + timedelta(
                    seconds=settings.auth_lockout_seconds
                )
            self.repository.commit()
            raise AuthenticationError

        credential.failed_attempts = 0
        credential.locked_until = None
        return credential

    def change_password(
        self,
        user: User,
        portal: Portal,
        current_password: str,
        new_password: str,
        user_agent: str | None,
    ) -> tuple[AccessResponse, str]:
        credential = self._verify_password(user, current_password)
        credential.password_hash = hash_password(new_password)
        credential.password_updated_at = utcnow()
        self.repository.revoke_user_sessions(user.id, credential.password_updated_at)
        return self._open_session(user.id, portal, user_agent)

    def _open_session(
        self, user_id: str, portal: Portal, user_agent: str | None
    ) -> tuple[AccessResponse, str]:
        refresh_token, refresh_session = self._new_refresh_session(
            user_id,
            portal,
            user_agent,
        )
        self.repository.add_refresh_session(refresh_session)
        self.repository.flush()
        access = self._access_response(user_id, portal)
        self.repository.commit()
        return access, refresh_token

    def refresh(
        self,
        refresh_token: str | None,
        user_agent: str | None,
    ) -> tuple[AccessResponse, str]:
        if not refresh_token:
            raise AuthenticationError

        now = utcnow()
        token_hash = hash_refresh_token(refresh_token)
        current = self.repository.get_refresh_session_for_update(token_hash)
        if current is None:
            raise AuthenticationError

        family_id = current.family_id
        if current.revoked_at is not None or current.replaced_by_id is not None:
            self.repository.revoke_family(family_id, now)
            self.repository.commit()
            raise RefreshTokenReuseError

        if as_utc(current.expires_at) <= now:
            self.repository.revoke_session(current.id, now)
            self.repository.commit()
            raise AuthenticationError

        user = self.repository.get_user(current.user_id)
        portal = cast(Portal, current.portal)
        if (
            user is None
            or not user_authentication_allowed(user)
            or not self._portal_allowed(current.user_id, portal)
        ):
            self.repository.revoke_family(family_id, now)
            self.repository.commit()
            raise AuthenticationError

        new_token, replacement = self._new_refresh_session(
            current.user_id,
            portal,
            user_agent,
            family_id=family_id,
        )
        self.repository.add_refresh_session(replacement)
        self.repository.flush()

        rotated = self.repository.rotate_refresh_session(
            current.id,
            token_hash,
            replacement.id,
            now,
        )
        if not rotated:
            # Another request already rotated this one. Discard our pending row,
            # then invalidate the complete browser-login family as compromised.
            self.repository.rollback()
            self.repository.revoke_family(family_id, now)
            self.repository.commit()
            raise RefreshTokenReuseError

        access = self._access_response(user.id, portal)
        self.repository.commit()
        return access, new_token

    def logout(self, refresh_token: str | None) -> None:
        if not refresh_token:
            return
        now = utcnow()
        current = self.repository.get_refresh_session_for_update(
            hash_refresh_token(refresh_token)
        )
        if current is None:
            return
        self.repository.revoke_family(current.family_id, now)
        self.repository.commit()

    def get_identity(self, user_id: str, portal: Portal) -> IdentityResponse:
        user = self.repository.get_user(user_id)
        if user is None or not user_authentication_allowed(user):
            raise AuthenticationError
        return self._identity_response(user, portal)

    def _resolve_identifier(self, identifier: str) -> str | None:
        normalized = normalize_email(identifier)
        if "@" in normalized:
            return normalized
        if (
            settings.admin_alias_enabled
            and normalized == normalize_email(settings.admin_auth_identifier)
        ):
            return normalize_email(settings.admin_auth_email)
        return None

    def _portal_allowed(self, user_id: str, portal: Portal) -> bool:
        # Consumer and operator realms identify the same active person. An
        # operator may have zero memberships while completing onboarding; the
        # workspace dependency enforces membership for organization APIs.
        if portal in {"consumer", "operator"}:
            return True
        staff_role = self.repository.get_platform_staff_role(user_id)
        return staff_role is not None and staff_role.active

    def _new_refresh_session(
        self,
        user_id: str,
        portal: Portal,
        user_agent: str | None,
        family_id: str | None = None,
    ) -> tuple[str, AuthRefreshSession]:
        raw_token = create_refresh_token()
        return raw_token, AuthRefreshSession(
            family_id=family_id or new_id(),
            user_id=user_id,
            portal=portal,
            token_hash=hash_refresh_token(raw_token),
            expires_at=utcnow()
            + timedelta(days=settings.auth_refresh_token_ttl_days),
            user_agent=user_agent[:512] if user_agent else None,
        )

    def _access_response(self, user_id: str, portal: Portal) -> AccessResponse:
        user = self.repository.get_user(user_id)
        if user is None or not user_authentication_allowed(user):
            raise AuthenticationError
        return AccessResponse(
            access_token=create_access_token(user.id, portal),
            expires_in=settings.auth_access_token_ttl_seconds,
            identity=self._identity_response(user, portal),
        )

    def _identity_response(self, user: User, portal: Portal) -> IdentityResponse:
        memberships = self.repository.list_workspace_memberships(user.id)
        staff_role = self.repository.get_platform_staff_role(user.id)
        return IdentityResponse(
            portal=portal,
            id=user.id,
            email=user.email,
            name=user.name,
            workspace_memberships=[
                WorkspaceMembershipRead(
                    workspace=WorkspaceRead(
                        id=membership.workspace.id,
                        slug=membership.workspace.slug,
                        name=membership.workspace.name,
                        kind=membership.workspace.kind,
                        status=membership.workspace.status,
                    ),
                    role=membership.role,
                    joined_at=as_utc(membership.joined_at),
                )
                for membership in memberships
            ],
            ops_access=(
                OpsAccessRead(active=staff_role.active, role=staff_role.role)
                if staff_role is not None
                else None
            ),
        )
