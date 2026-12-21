from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.db.models import PlatformStaffRole, User, Workspace, WorkspaceMembership
from app.db.session import get_db
from app.domains.auth.repository import AuthRepository
from app.domains.auth.schemas import Portal
from app.domains.auth.security import csrf_tokens_match, decode_access_token
from app.domains.auth.service import user_authentication_allowed


bearer_scheme = HTTPBearer(auto_error=False)


def unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def forbidden(detail: str = "This session cannot access the requested resource") -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def require_csrf(request: Request) -> None:
    cookie_token = request.cookies.get(settings.auth_csrf_cookie_name)
    header_token = request.headers.get("X-CSRF-Token")
    if not csrf_tokens_match(cookie_token, header_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token is missing or invalid",
        )


@dataclass(frozen=True)
class AuthenticatedPrincipal:
    user: User
    portal: Portal
    claims: dict[str, Any]

    @property
    def id(self) -> str:
        return self.user.id


def get_current_principal(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    db: Annotated[Session, Depends(get_db)],
) -> AuthenticatedPrincipal:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized()
    try:
        claims = decode_access_token(credentials.credentials)
    except InvalidTokenError as exc:
        raise unauthorized() from exc

    issued_at = datetime.fromtimestamp(claims["iat"], timezone.utc)
    user = AuthRepository(db).get_user_for_token(claims["sub"], issued_at)
    if user is None or not user_authentication_allowed(user):
        raise unauthorized()

    portal = cast(Portal, claims["portal"])
    if portal == "ops":
        staff_role = db.get(PlatformStaffRole, user.id)
        if staff_role is None or not staff_role.active:
            raise unauthorized()
    return AuthenticatedPrincipal(user=user, portal=portal, claims=claims)


CurrentPrincipal = Annotated[AuthenticatedPrincipal, Depends(get_current_principal)]


def get_optional_current_principal(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    db: Annotated[Session, Depends(get_db)],
) -> AuthenticatedPrincipal | None:
    if credentials is None:
        return None
    return get_current_principal(credentials, db)


OptionalPrincipal = Annotated[
    AuthenticatedPrincipal | None,
    Depends(get_optional_current_principal),
]


def get_current_user(principal: CurrentPrincipal) -> User:
    return principal.user


CurrentUser = Annotated[User, Depends(get_current_user)]


@dataclass(frozen=True)
class WorkspaceAccess:
    user: User
    workspace: Workspace
    membership: WorkspaceMembership

    @property
    def organization_id(self) -> str:
        return self.workspace.id


def require_workspace_access(
    organization_id: UUID,
    principal: CurrentPrincipal,
    db: Annotated[Session, Depends(get_db)],
) -> WorkspaceAccess:
    if principal.portal != "operator":
        raise forbidden("An operator session is required")

    membership = db.scalar(
        select(WorkspaceMembership)
        .options(joinedload(WorkspaceMembership.workspace))
        .join(Workspace, Workspace.id == WorkspaceMembership.workspace_id)
        .where(
            WorkspaceMembership.workspace_id == str(organization_id),
            WorkspaceMembership.user_id == principal.user.id,
            WorkspaceMembership.status == "ACTIVE",
            Workspace.status == "ACTIVE",
        )
    )
    if membership is None:
        raise forbidden("Active workspace membership is required")
    return WorkspaceAccess(
        user=principal.user,
        workspace=membership.workspace,
        membership=membership,
    )


WorkspaceAccessDep = Annotated[WorkspaceAccess, Depends(require_workspace_access)]


WORKSPACE_MANAGEMENT_ROLES = frozenset({"OWNER", "ADMIN", "MANAGER"})
WORKSPACE_OPERATION_ROLES = frozenset(
    {"OWNER", "ADMIN", "MANAGER", "STAFF"}
)


def require_workspace_management_access(
    workspace_access: WorkspaceAccessDep,
) -> WorkspaceAccess:
    if workspace_access.membership.role not in WORKSPACE_MANAGEMENT_ROLES:
        raise forbidden("Workspace management permission is required")
    return workspace_access


WorkspaceManagementAccessDep = Annotated[
    WorkspaceAccess,
    Depends(require_workspace_management_access),
]


def require_workspace_operation_access(
    workspace_access: WorkspaceAccessDep,
) -> WorkspaceAccess:
    if workspace_access.membership.role not in WORKSPACE_OPERATION_ROLES:
        raise forbidden("Workspace operation permission is required")
    return workspace_access


WorkspaceOperationAccessDep = Annotated[
    WorkspaceAccess,
    Depends(require_workspace_operation_access),
]


@dataclass(frozen=True)
class PlatformAccess:
    user: User
    staff_role: PlatformStaffRole


def require_platform_access(
    principal: CurrentPrincipal,
    db: Annotated[Session, Depends(get_db)],
) -> PlatformAccess:
    if principal.portal != "ops":
        raise forbidden("An ops session is required")
    staff_role = db.get(PlatformStaffRole, principal.user.id)
    if staff_role is None or not staff_role.active:
        raise forbidden("Active platform staff access is required")
    return PlatformAccess(user=principal.user, staff_role=staff_role)


PlatformAccessDep = Annotated[PlatformAccess, Depends(require_platform_access)]
