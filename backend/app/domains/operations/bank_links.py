import hashlib
import secrets
from datetime import UTC, timedelta
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.db.base import utcnow
from app.db.models import (
    BankApproval,
    BankConnection,
    BankPreference,
    Building,
    OperationRecord,
)
from app.domains.auth.dependencies import WorkspaceManagementAccessDep
from app.domains.operations import openbank as bank
from app.domains.operations.bank_sync import sync
from app.domains.operations.router import Store

router = APIRouter(
    prefix="/admin/organizations/{organization_id}/operations/bank/connections",
    tags=["bank"],
)


class Begin(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    buildingId: UUID
    alias: str = Field(min_length=1, max_length=48)
    days: int = Field(ge=1, le=30)


class State(BaseModel):
    model_config = ConfigDict(extra="forbid")
    state: str = Field(pattern=r"^[a-f0-9]{32}$")


class Exchange(State):
    code: SecretStr = Field(min_length=1, max_length=2048)


class SelectAccount(State):
    choice: str = Field(pattern=r"^[a-f0-9]{24}$")


def require_config():
    if not bank.configured():
        raise HTTPException(
            503, "서비스 운영자의 금융결제원 오픈뱅킹 설정이 필요합니다."
        )


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def pending(store, access, state, exchanged):
    row = store.db.scalar(
        select(BankApproval)
        .join(Building)
        .where(
            BankApproval.id == digest(state),
            BankApproval.user_id == access.user.id,
            Building.organization_id == store.org,
            BankApproval.expires_at > utcnow(),
        )
        .with_for_update(of=BankApproval)
    )
    if not row or bool(row.sealed) != exchanged:
        raise HTTPException(
            400, "연결 요청이 만료되었거나 이미 사용되었습니다. 다시 시작하세요."
        )
    return row


def scoped(store):
    return (
        select(BankConnection)
        .join(Building)
        .where(
            BankConnection.workspace_id == store.org,
            Building.organization_id == store.org,
        )
    )


def connection(store, key):
    link = store.db.scalar(
        scoped(store)
        .where(BankConnection.id == str(key))
        .with_for_update(of=BankConnection)
    )
    if not link:
        raise HTTPException(404, "계좌 연결을 찾지 못했습니다.")
    return link


def info(link):
    return {
        "id": link.id,
        "buildingId": link.building_id,
        "alias": link.alias,
        "label": link.label,
        "balance": link.balance,
        "syncedAt": link.synced_at.replace(tzinfo=UTC) if link.synced_at else None,
        "active": bool(link.sealed),
        "problem": link.problem,
    }


@router.get("")
def list_connections(
    store: Store,
    access: WorkspaceManagementAccessDep,
    response: Response,
    buildingId: UUID | None = None,
):
    response.headers["Cache-Control"] = "no-store"
    query = scoped(store)
    prefs = (
        select(BankPreference)
        .join(Building)
        .where(
            Building.organization_id == store.org,
            BankPreference.user_id == access.user.id,
        )
    )
    if buildingId:
        query = query.where(BankConnection.building_id == str(buildingId))
        prefs = prefs.where(BankPreference.building_id == str(buildingId))
    return {
        "preferences": [
            {"buildingId": item.building_id, "alias": item.alias, "days": item.days}
            for item in store.db.scalars(prefs)
        ],
        "configured": bank.configured(),
        "interval": settings.openbank_interval_minutes,
        "sandbox": settings.openbank_sandbox,
        "connections": [
            info(row) for row in store.db.scalars(query.order_by(BankConnection.alias))
        ],
    }


def check_setup(body, store):
    branch = store.db.scalar(
        select(Building.id).where(
            Building.id == str(body.buildingId), Building.organization_id == store.org
        )
    )
    if not branch:
        raise HTTPException(404, "지점을 찾지 못했습니다.")
    alias = " ".join(body.alias.split())
    if not alias or sum(c.isdigit() for c in alias) > 4:
        raise HTTPException(422, "계좌 별칭에는 숫자를 4자리까지만 사용하세요.")
    return branch, alias


@router.post("/preferences")
def preferences(body: Begin, store: Store, access: WorkspaceManagementAccessDep):
    branch, alias = check_setup(body, store)
    store.db.merge(
        BankPreference(
            building_id=branch, user_id=access.user.id, alias=alias, days=body.days
        )
    )
    store.commit()
    return {"buildingId": branch, "alias": alias, "days": body.days}


@router.post("/authorize")
def authorize(
    body: Begin, store: Store, access: WorkspaceManagementAccessDep, response: Response
):
    require_config()
    response.headers["Cache-Control"] = "no-store"
    branch, alias = check_setup(body, store)
    state = secrets.token_hex(16)
    store.db.add(
        BankApproval(
            id=digest(state),
            building_id=branch,
            user_id=access.user.id,
            alias=alias,
            days=body.days,
            expires_at=utcnow() + timedelta(minutes=15),
        )
    )
    store.commit()
    return {"state": state, "url": bank.authorize_url(state)}


@router.post("/exchange")
def exchange(
    body: Exchange,
    store: Store,
    access: WorkspaceManagementAccessDep,
    response: Response,
):
    require_config()
    response.headers["Cache-Control"] = "no-store"
    row = pending(store, access, body.state, False)
    try:
        creds = bank.grant(utcnow(), code=body.code.get_secret_value())
        accounts = bank.choices(creds)
    except bank.BankError:
        store.db.delete(row)
        store.commit()
        raise HTTPException(
            502, "조회 동의한 계좌를 확인할 수 없습니다. 다시 인증하세요."
        ) from None
    row.sealed = bank.seal({"credentials": creds, "accounts": accounts})
    row.expires_at = utcnow() + timedelta(minutes=5)
    result = {
        "alias": row.alias,
        "days": row.days,
        "choices": [{"id": a["id"], "label": a["label"]} for a in accounts],
    }
    store.commit()
    return result


@router.post("/cancel")
def cancel(body: State, store: Store, access: WorkspaceManagementAccessDep):
    store.db.delete(pending(store, access, body.state, True))
    store.commit()
    return {"cancelled": True}


@router.post("/activate")
def activate(body: SelectAccount, store: Store, access: WorkspaceManagementAccessDep):
    require_config()
    approval = pending(store, access, body.state, True)
    try:
        data = bank.unseal(approval.sealed)
    except bank.BankError:
        raise HTTPException(409, "다시 인증하세요.") from None
    selected = next((a for a in data["accounts"] if a["id"] == body.choice), None)
    if not selected:
        raise HTTPException(422, "조회할 계좌를 다시 선택하세요.")
    fingerprint = digest(f"{store.org}:{selected['number']}")
    link = store.db.scalar(
        scoped(store)
        .where(BankConnection.fingerprint == fingerprint)
        .with_for_update(of=BankConnection)
    )
    if link and (
        link.sealed
        or link.building_id != approval.building_id
        or link.alias != approval.alias
    ):
        raise HTTPException(
            409,
            "이미 등록된 계좌입니다. 기존 연결을 끊고 원래 지점과 별칭으로 다시 연결하세요.",
        )
    if not link:
        if any(
            r.payload["account"].casefold() == approval.alias.casefold()
            for r, _ in store.db.execute(
                store.query.where(OperationRecord.kind == "bank")
            )
        ):
            raise HTTPException(
                409, "거래내역에 사용한 별칭입니다. 다른 별칭으로 다시 시작하세요."
            )
        link = BankConnection(
            workspace_id=store.org,
            building_id=approval.building_id,
            alias=approval.alias,
            alias_key=approval.alias.casefold(),
            fingerprint=fingerprint,
        )
        store.db.add(link)
    link.sealed = bank.seal({**data["credentials"], "number": selected["number"]})
    link.label = selected["label"]
    link.user_id = access.user.id
    link.start_date = utcnow().astimezone(bank.KST).date() - timedelta(
        days=approval.days - 1
    )
    link.synced_at = link.balance = link.problem = None
    link.next_sync = utcnow()
    store.db.delete(approval)
    try:
        store.commit()
    except IntegrityError:
        store.db.rollback()
        raise HTTPException(409, "이미 연결한 계좌 또는 별칭입니다.") from None
    return {"id": link.id}


@router.post("/{key}/sync")
def sync_now(key: UUID, store: Store, access: WorkspaceManagementAccessDep):
    require_config()
    link = connection(store, key)
    if not link.sealed:
        raise HTTPException(409, "계좌를 다시 연결하세요.")
    if link.synced_at and utcnow() - link.synced_at.replace(tzinfo=UTC) < timedelta(
        seconds=30
    ):
        return {"count": 0, "connection": info(link)}
    count = sync(store.db, link)
    store.commit()
    return {"count": count, "connection": info(link)}


@router.post("/{key}/disconnect")
def disconnect(key: UUID, store: Store, access: WorkspaceManagementAccessDep):
    link = connection(store, key)
    link.sealed = link.next_sync = link.balance = link.problem = link.synced_at = None
    store.commit()
    return {"disconnected": True}
