from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import (
    ActivityLog, AuthRefreshSession, Building, LocalCredential, User,
    Workspace, WorkspaceMembership,
)
from app.db.session import get_db
from app.domains.auth.dependencies import PlatformAccessDep

router = APIRouter(prefix="/ops", tags=["platform"])
Db = Annotated[Session, Depends(get_db)]


@router.get("/summary")
def summary(access: PlatformAccessDep, db: Db):
    return {
        "workspaces": db.scalar(select(func.count(Workspace.id))),
        "active": db.scalar(select(func.count(Workspace.id)).where(Workspace.status == "ACTIVE")),
        "onboarding": db.scalar(select(func.count(Workspace.id)).where(Workspace.status == "ONBOARDING")),
        "users": db.scalar(select(func.count(User.id))),
    }


@router.get("/workspaces")
def workspaces(access: PlatformAccessDep, db: Db, workspace_id: UUID | None = None):
    if access.staff_role.role not in {"SUPER_ADMIN", "OPERATIONS", "SUPPORT"}:
        raise HTTPException(403, "Workspace directory access required")
    members = WorkspaceMembership
    owners = (
        select(members.user_id)
        .where(members.workspace_id == Workspace.id, members.role == "OWNER", members.status == "ACTIVE")
        .order_by(members.joined_at, members.id)
        .limit(1).correlate(Workspace).scalar_subquery()
    )
    query = select(
        Workspace, User.name, User.email,
        select(func.count(Building.id)).where(Building.organization_id == Workspace.id).scalar_subquery(),
        select(func.count(members.id)).where(members.workspace_id == Workspace.id,
                                               members.status == "ACTIVE").scalar_subquery(),
        select(func.max(ActivityLog.created_at)).where(ActivityLog.organization_id == Workspace.id).scalar_subquery(),
    ).select_from(Workspace).outerjoin(User, User.id == owners).order_by(Workspace.created_at.desc())
    if workspace_id:
        query = query.where(Workspace.id == str(workspace_id))
    return [
        {
            "id": w.id, "name": w.name, "slug": w.slug, "kind": w.kind, "status": w.status,
            "ownerName": name or "미지정", "ownerEmail": email or "",
            "listingCount": listings, "memberCount": count, "createdAt": w.created_at,
            "lastActivityAt": last or w.updated_at,
        }
        for w, name, email, listings, count, last in db.execute(query)
    ]


@router.get("/users")
def users(access: PlatformAccessDep, db: Db, user_id: UUID | None = None):
    if access.staff_role.role not in {"SUPER_ADMIN", "SUPPORT"}:
        raise HTTPException(403, "User support access required")
    members = WorkspaceMembership
    sessions = AuthRefreshSession
    query = select(
        User, LocalCredential.user_id,
        select(func.count(members.id)).where(members.user_id == User.id,
                                               members.status == "ACTIVE").scalar_subquery(),
        select(func.max(func.coalesce(sessions.last_used_at, sessions.created_at)))
        .where(sessions.user_id == User.id).scalar_subquery(),
    ).select_from(User).outerjoin(LocalCredential).order_by(User.created_at.desc())
    if user_id:
        query = query.where(User.id == str(user_id))
    result = []
    for user, credential, count, seen in db.execute(query):
        state = "BLOCKED" if user.status == "DISABLED" else "ACTIVE" if credential else "INVITED"
        result.append({
            "id": user.id, "name": user.name, "email": user.email, "status": state,
            "portalAccess": (["CONSUMER", "OPERATOR"] if count else ["CONSUMER"]) if state == "ACTIVE" else [],
            "workspaceCount": count, "createdAt": user.created_at, "lastSeenAt": seen,
        })
    return result
