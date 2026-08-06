from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import (
    LocalCredential,
    PlatformStaffRole,
    User,
    Workspace,
    WorkspaceMembership,
)
from app.db.session import SessionLocal
from app.domains.auth.security import hash_password, verify_password
from app.domains.auth.service import normalize_email


ADMIN_IDENTIFIER = "admin"
ADMIN_EMAIL = "admin@flexiblestay.local"
ADMIN_NAME = "Development Administrator"
ADMIN_WORKSPACE_ID = "00000000-0000-0000-0000-000000000001"
ADMIN_WORKSPACE_SLUG = "jinsung-stay"
ADMIN_WORKSPACE_NAME = "Jinsung Stay"


@dataclass
class AdminBootstrapResult:
    users_created: int = 0
    credentials_created: int = 0
    passwords_reset: int = 0
    workspaces_created: int = 0
    memberships_created: int = 0
    platform_roles_created: int = 0
    workspace_id: str | None = None


def ensure_admin_bootstrap_allowed(
    environment: str,
    explicitly_allowed: bool,
) -> None:
    normalized_environment = environment.strip().casefold()
    if normalized_environment in {"prod", "production"}:
        raise RuntimeError("Administrator bootstrap cannot run in production.")
    if normalized_environment != "development":
        raise RuntimeError(
            "Administrator bootstrap requires APP_ENV=development; "
            f"received {normalized_environment or 'unknown'}."
        )
    if not explicitly_allowed:
        raise RuntimeError(
            "Set ALLOW_ADMIN_AUTH_BOOTSTRAP=true to confirm this "
            "development-only bootstrap."
        )


def _validate_admin_password(password: str) -> None:
    if password == ADMIN_IDENTIFIER:
        return
    if not 8 <= len(password) <= 1024:
        raise ValueError(
            "The administrator password must be exactly 'admin' for the local "
            "exception, or contain between 8 and 1024 characters."
        )


def _get_or_create_admin(
    db: Session,
    result: AdminBootstrapResult,
    *,
    email: str,
    name: str,
) -> User:
    normalized_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email_normalized == normalized_email))
    if user is None:
        user = User(
            email=normalized_email,
            email_normalized=normalized_email,
            name=name,
            status="ACTIVE",
        )
        db.add(user)
        db.flush()
        result.users_created += 1
        return user
    user.status = "ACTIVE"
    return user


def _ensure_credential(
    db: Session,
    user: User,
    password: str,
    reset_password: bool,
    result: AdminBootstrapResult,
) -> None:
    credential = db.get(LocalCredential, user.id)
    if credential is None:
        db.add(
            LocalCredential(
                user_id=user.id,
                password_hash=hash_password(password),
            )
        )
        result.credentials_created += 1
        return

    credential.failed_attempts = 0
    credential.locked_until = None
    if reset_password and not verify_password(password, credential.password_hash):
        credential.password_hash = hash_password(password)
        credential.password_updated_at = datetime.now(timezone.utc)
        result.passwords_reset += 1


def _get_or_create_workspace(
    db: Session,
    result: AdminBootstrapResult,
    *,
    workspace_id: str,
    slug: str,
    name: str,
) -> Workspace:
    workspace = db.get(Workspace, workspace_id)
    slug_owner = db.scalar(select(Workspace).where(Workspace.slug == slug))
    if workspace is None and slug_owner is not None:
        raise RuntimeError(
            f"Workspace slug '{slug}' already belongs to {slug_owner.id}; "
            f"the administrator workspace must use {workspace_id}."
        )
    if workspace is not None and slug_owner is not None and slug_owner.id != workspace.id:
        raise RuntimeError(
            f"Workspace slug '{slug}' is already assigned to another workspace."
        )
    if workspace is None:
        workspace = Workspace(
            id=workspace_id,
            slug=slug,
            name=name,
            kind="BUSINESS",
            status="ACTIVE",
        )
        db.add(workspace)
        db.flush()
        result.workspaces_created += 1
        return workspace

    workspace.slug = slug
    workspace.name = name
    workspace.kind = "BUSINESS"
    workspace.status = "ACTIVE"
    return workspace


def _ensure_owner_membership(
    db: Session,
    user: User,
    workspace: Workspace,
    result: AdminBootstrapResult,
) -> None:
    membership = db.scalar(
        select(WorkspaceMembership).where(
            WorkspaceMembership.workspace_id == workspace.id,
            WorkspaceMembership.user_id == user.id,
        )
    )
    if membership is None:
        db.add(
            WorkspaceMembership(
                workspace_id=workspace.id,
                user_id=user.id,
                role="OWNER",
                status="ACTIVE",
            )
        )
        result.memberships_created += 1
        return
    membership.role = "OWNER"
    membership.status = "ACTIVE"


def _ensure_super_admin_role(
    db: Session,
    user: User,
    result: AdminBootstrapResult,
) -> None:
    staff_role = db.get(PlatformStaffRole, user.id)
    if staff_role is None:
        db.add(
            PlatformStaffRole(
                user_id=user.id,
                active=True,
                role="SUPER_ADMIN",
            )
        )
        result.platform_roles_created += 1
        return
    staff_role.active = True
    staff_role.role = "SUPER_ADMIN"


def bootstrap_admin_auth(
    db: Session,
    *,
    password: str = ADMIN_IDENTIFIER,
    environment: str,
    explicitly_allowed: bool = False,
    include_platform_super_admin: bool = False,
    reset_password: bool = False,
    email: str = ADMIN_EMAIL,
    name: str = ADMIN_NAME,
    workspace_id: str = ADMIN_WORKSPACE_ID,
    workspace_slug: str = ADMIN_WORKSPACE_SLUG,
    workspace_name: str = ADMIN_WORKSPACE_NAME,
) -> AdminBootstrapResult:
    """Create the local administrator in one caller-owned transaction."""

    ensure_admin_bootstrap_allowed(environment, explicitly_allowed)
    _validate_admin_password(password)

    result = AdminBootstrapResult()
    user = _get_or_create_admin(db, result, email=email, name=name)
    _ensure_credential(db, user, password, reset_password, result)
    workspace = _get_or_create_workspace(
        db,
        result,
        workspace_id=workspace_id,
        slug=workspace_slug,
        name=workspace_name,
    )
    result.workspace_id = workspace.id
    _ensure_owner_membership(db, user, workspace, result)
    if include_platform_super_admin:
        _ensure_super_admin_role(db, user, result)
    db.flush()
    return result


def _parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Bootstrap the development-only admin/admin account."
    )
    parser.add_argument(
        "--reset-password",
        action="store_true",
        help="Replace an existing administrator credential.",
    )
    parser.add_argument(
        "--platform-super-admin",
        action="store_true",
        help="Also grant the separately controlled platform SUPER_ADMIN role.",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    configured_password = (
        settings.admin_auth_password.get_secret_value()
        if settings.admin_auth_password is not None
        else ""
    )
    password = configured_password or ADMIN_IDENTIFIER
    try:
        with SessionLocal.begin() as db:
            result = bootstrap_admin_auth(
                db,
                password=password,
                environment=settings.app_env,
                explicitly_allowed=settings.allow_admin_auth_bootstrap,
                include_platform_super_admin=(
                    settings.admin_auth_platform_super_admin
                    or args.platform_super_admin
                ),
                reset_password=args.reset_password,
                email=settings.admin_auth_email,
                workspace_id=settings.admin_auth_workspace_id,
                workspace_slug=settings.admin_auth_workspace_slug,
                workspace_name=settings.admin_auth_workspace_name,
            )
    except (RuntimeError, ValueError) as exc:
        print(f"Administrator bootstrap refused: {exc}", file=sys.stderr)
        return 2

    print(
        "Administrator bootstrap complete "
        f"(users_created={result.users_created}, "
        f"credentials_created={result.credentials_created}, "
        f"passwords_reset={result.passwords_reset}, "
        f"workspaces_created={result.workspaces_created}, "
        f"memberships_created={result.memberships_created}, "
        f"platform_roles_created={result.platform_roles_created}, "
        f"workspace_id={result.workspace_id})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
