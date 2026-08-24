from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import (
    WorkspaceAccessDep,
    WorkspaceManagementAccessDep,
)
from app.domains.workspace.repository import WorkspaceRepository
from app.domains.workspace.schemas import (
    WorkspaceBillingRead,
    WorkspaceMemberInvite,
    WorkspaceMemberRead,
    WorkspaceNotificationPreferenceRead,
    WorkspaceNotificationPreferencesUpdate,
    WorkspaceProfileRead,
    WorkspaceProfileUpdate,
)
from app.domains.workspace.service import WorkspaceService


router = APIRouter(tags=["workspace"])
DbSession = Annotated[Session, Depends(get_db)]


def get_workspace_service(db: DbSession) -> WorkspaceService:
    return WorkspaceService(WorkspaceRepository(db))


WorkspaceServiceDep = Annotated[WorkspaceService, Depends(get_workspace_service)]


@router.get(
    "/admin/organizations/{organization_id}/workspace/profile",
    response_model=WorkspaceProfileRead,
)
def get_workspace_profile(
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceAccessDep,
) -> WorkspaceProfileRead:
    return workspace_service.get_profile(workspace_access.organization_id)


@router.patch(
    "/admin/organizations/{organization_id}/workspace/profile",
    response_model=WorkspaceProfileRead,
)
def update_workspace_profile(
    payload: WorkspaceProfileUpdate,
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
) -> WorkspaceProfileRead:
    return workspace_service.update_profile(
        workspace_access.organization_id,
        payload,
    )


@router.get(
    "/admin/organizations/{organization_id}/workspace/members",
    response_model=list[WorkspaceMemberRead],
)
def list_workspace_members(
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceAccessDep,
) -> list[WorkspaceMemberRead]:
    return workspace_service.list_members(workspace_access.organization_id)


@router.post(
    "/admin/organizations/{organization_id}/workspace/members/invitations",
    response_model=WorkspaceMemberRead,
    status_code=status.HTTP_201_CREATED,
)
def invite_workspace_member(
    payload: WorkspaceMemberInvite,
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
) -> WorkspaceMemberRead:
    return workspace_service.invite_member(
        workspace_access.organization_id,
        payload,
    )


@router.get(
    "/admin/organizations/{organization_id}/workspace/notifications",
    response_model=list[WorkspaceNotificationPreferenceRead],
)
def list_workspace_notification_preferences(
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceAccessDep,
) -> list[WorkspaceNotificationPreferenceRead]:
    return workspace_service.list_notification_preferences(
        workspace_access.organization_id,
    )


@router.patch(
    "/admin/organizations/{organization_id}/workspace/notifications",
    response_model=list[WorkspaceNotificationPreferenceRead],
)
def update_workspace_notification_preferences(
    payload: WorkspaceNotificationPreferencesUpdate,
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
) -> list[WorkspaceNotificationPreferenceRead]:
    return workspace_service.update_notification_preferences(
        workspace_access.organization_id,
        payload,
    )


@router.get(
    "/admin/organizations/{organization_id}/workspace/billing",
    response_model=WorkspaceBillingRead,
)
def get_workspace_billing(
    workspace_service: WorkspaceServiceDep,
    workspace_access: WorkspaceAccessDep,
) -> WorkspaceBillingRead:
    return workspace_service.get_billing(workspace_access.organization_id)
