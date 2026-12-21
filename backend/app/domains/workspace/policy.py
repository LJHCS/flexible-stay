from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Workspace, WorkspacePolicy
from app.domains.workspace.schemas import OperatingPolicy


def read_policy(db: Session, workspace_id: str) -> OperatingPolicy:
    row = db.get(WorkspacePolicy, workspace_id)
    return OperatingPolicy.model_validate(row.settings if row else {})


def save_policy(db: Session, workspace_id: str, policy: OperatingPolicy) -> OperatingPolicy:
    db.execute(select(Workspace.id).where(Workspace.id == workspace_id).with_for_update())
    db.merge(WorkspacePolicy(workspace_id=workspace_id, settings=policy.model_dump()))
    db.commit()
    return policy
