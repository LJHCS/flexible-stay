import asyncio
import logging
from collections import Counter
from datetime import UTC, timedelta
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
from app.domains.operations import openbank as bank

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
    creds = bank.unseal(link.sealed)
    if creds["expires"] <= now.timestamp() + 120:
        renewed = bank.grant(now, previous=creds)
        if renewed["user"] != creds["user"]:
            raise bank.BankError("consent")
        creds.update(renewed)
        link.sealed = bank.seal(creds)

    today = now.astimezone(bank.KST).date()
    start = link.start_date
    if link.synced_at:
        previous = link.synced_at.replace(tzinfo=UTC).astimezone(bank.KST).date()
        start = max(start, previous - timedelta(days=1))

    rows = {}
    counts = Counter()
    while start <= today:
        end = min(today, start + timedelta(days=29))
        for row in bank.transactions(creds, start, end):
            # KFTC has no durable per-row id. Preserve repeated identical events
            # and reread complete calendar days so each occurrence is stable.
            key = f"{row['at']}:{row['amount']}:{row['balance']}"
            counts[key] += 1
            ident = str(uuid5(UUID(link.id), f"{key}:{counts[key]}"))
            rows[ident] = row
        start = end + timedelta(days=1)
    balance = bank.amount(bank.inquiry("balance", creds).get("balance_amt"))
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
    link.balance = balance
    link.synced_at = now
    link.problem = None
    return len(rows) - len(existing)


def sync(db, link):
    # Caller holds a row lock, shared by manual sync, worker and disconnect.
    now = utcnow()
    link.next_sync = now + timedelta(minutes=settings.openbank_interval_minutes)
    if not still_authorized(db, link):
        link.sealed = link.next_sync = None
        link.problem = "consent"
        return 0
    try:
        return collect(db, link, now)
    except bank.BankError as error:
        link.problem = str(error)
        if link.problem == "consent":
            link.sealed = link.next_sync = None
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
        await asyncio.sleep(60)
