import asyncio
import logging
from datetime import UTC, date, datetime, timedelta
from uuid import UUID, uuid5

from sqlalchemy import delete, select

from app.core.config import settings
from app.db.base import utcnow
from app.db.models import (
    BankApproval,
    BankConnection,
    Building,
    OperationRecord,
    User,
    Workspace,
    WorkspaceMembership,
)
from app.db.session import SessionLocal
from app.domains.auth.dependencies import WORKSPACE_MANAGEMENT_ROLES
from app.domains.operations import h6s_bank
from app.domains.operations import popbill_bank as bank

logger = logging.getLogger(__name__)


def still_authorized(db, link):
    return db.scalar(
        select(WorkspaceMembership.id)
        .join(Workspace, Workspace.id == WorkspaceMembership.workspace_id)
        .join(User, User.id == WorkspaceMembership.user_id)
        .join(Building, Building.organization_id == Workspace.id)
        .where(
            Workspace.id == link.workspace_id,
            Workspace.status == "ACTIVE",
            Building.id == link.building_id,
            User.id == link.user_id,
            User.status == "ACTIVE",
            WorkspaceMembership.status == "ACTIVE",
            WorkspaceMembership.role.in_(WORKSPACE_MANAGEMENT_ROLES),
        )
    )


def collect(db, link, now):
    owner = bank.member(link.workspace_id, link.user_id)
    if not owner:
        raise bank.BankError("binding")
    state = bank.unseal(link.sealed)
    if state["binding"] != owner.tag("member", owner.actor, owner.contact):
        raise bank.BankError("binding")
    sdk = bank.service()
    today = now.astimezone(bank.KST).date()
    job = state.get("job")
    if job and now.timestamp() - job["requested"] > 1200:
        job = None
    if not job:
        start = link.start_date
        if state.get("cursor"):
            start = date.fromisoformat(state["cursor"])
        elif link.synced_at:
            previous = link.synced_at.replace(tzinfo=UTC).astimezone(bank.KST).date()
            start = max(start, previous - timedelta(days=1))
        if (today - start).days > 89:
            raise bank.BankError("history")
        account = next(
            (a for a in bank.accounts(sdk, owner) if a.fingerprint == link.fingerprint),
            None,
        )
        if not account or not account.enabled:
            raise bank.BankError("account")
        first = start.strftime("%Y%m%d")
        last = min(today, start + timedelta(days=27)).strftime("%Y%m%d")
        ident = bank.call(
            sdk.requestJob,
            owner.corp,
            account.code,
            account.number,
            first,
            last,
            owner.contact,
        )
        if not isinstance(ident, str) or not ident.isalnum() or len(ident) != 18:
            raise bank.BankError("invalid")
        state["job"] = {
            "id": ident,
            "start": first,
            "end": last,
            "requested": now.timestamp(),
        }
        link.sealed = bank.seal(state)
        link.problem = "collecting"
        link.next_sync = now + timedelta(seconds=10)
        return 0

    progress = bank.call(sdk.getJobState, owner.corp, job["id"], owner.contact)
    if progress.jobID != job["id"]:
        raise bank.BankError("invalid")
    if str(progress.jobState) in {"0", "1", "2"}:
        link.next_sync = now + timedelta(seconds=15)
        link.problem = "collecting"
        return 0
    if str(progress.jobState) != "3" or int(progress.errorCode) != 1:
        state.pop("job")
        link.sealed = bank.seal(state)
        raise bank.BankError("collection")
    if (progress.startDate, progress.endDate) != (job["start"], job["end"]):
        raise bank.BankError("invalid")

    details, balance = bank.fetch(sdk, owner, job)
    rows = {
        str(uuid5(UUID(link.id), "popbill:" + tid)): row for tid, row in details.items()
    }
    end = date.fromisoformat(job["end"])
    state.pop("job")
    if end < today:
        state["cursor"] = (end + timedelta(days=1)).strftime("%Y%m%d")
        link.next_sync = now + timedelta(seconds=10)
        link.problem = "collecting"
    else:
        state.pop("cursor", None)
        link.balance = balance
        link.synced_at = datetime.fromtimestamp(job["requested"], UTC)
        link.problem = None
    link.sealed = bank.seal(state)
    return save_rows(db, link, rows)


def save_rows(db, link, rows):
    existing = set()
    ids = list(rows)
    for i in range(0, len(ids), 500):
        existing.update(
            db.scalars(
                select(OperationRecord.id).where(
                    OperationRecord.id.in_(ids[i : i + 500])
                )
            )
        )
    for ident, row in rows.items():
        if ident not in existing:
            db.add(
                OperationRecord(
                    id=ident,
                    building_id=link.building_id,
                    kind="bank",
                    payload={
                        **row,
                        "account": link.alias,
                        "connectionId": link.id,
                        "importedBy": link.user_id,
                    },
                )
            )
    return len(rows) - len(existing)


def sync(db, link):
    # Caller holds a row lock, shared by manual sync, worker and disconnect.
    now = utcnow()
    h6s = link.sealed.startswith("h6s:")
    interval = (
        settings.h6s_interval_minutes if h6s else settings.popbill_interval_minutes
    )
    link.next_sync = now + timedelta(minutes=interval)
    if not still_authorized(db, link):
        link.sealed = link.next_sync = None
        link.problem = "consent"
        return 0
    try:
        if h6s:
            details = h6s_bank.collect(link, now)
            rows = {
                str(uuid5(UUID(link.id), "h6s:" + tid)): row
                for tid, row in details.items()
            }
            return save_rows(db, link, rows)
        return collect(db, link, now)
    except bank.BankError as error:
        link.problem = str(error)
        if link.problem in {"binding", "history", "account", "key"}:
            link.next_sync = None
        return 0
    except (ValueError, TypeError, AttributeError, KeyError, OverflowError):
        link.problem = "invalid"
        return 0


def sweep(factory=SessionLocal):
    with factory() as db:
        db.execute(delete(BankApproval).where(BankApproval.expires_at <= utcnow()))
        db.commit()
        ids = db.scalars(
            select(BankConnection.id)
            .where(BankConnection.next_sync <= utcnow())
            .order_by(BankConnection.next_sync)
            .limit(30)
        ).all()
    for ident in ids:
        try:
            with factory() as db:
                link = db.scalar(
                    select(BankConnection)
                    .where(
                        BankConnection.id == ident,
                        BankConnection.next_sync <= utcnow(),
                        BankConnection.sealed.is_not(None),
                    )
                    .with_for_update(skip_locked=True)
                )
                if link:
                    sync(db, link)
                    db.commit()
        except Exception:  # noqa: BLE001 - isolate accounts and avoid logging provider data
            logger.warning("Bank sync deferred for one connection")


async def worker():
    while True:
        try:
            await asyncio.to_thread(sweep)
        except Exception:  # noqa: BLE001 - keep the periodic task alive after transient errors
            logger.warning("Bank sync scan deferred")
        await asyncio.sleep(15)
