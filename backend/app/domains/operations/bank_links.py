import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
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
from app.domains.operations import h6s_bank as h6s
from app.domains.operations import popbill_bank as bank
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


class SelectAccount(Begin):
    choice: str = Field(pattern=r"^[a-f0-9]{64}$")
    confirm: bool = Field(strict=True)


def verified_member(store, access):
    owner = bank.member(store.org, access.user.id)
    if not owner:
        raise HTTPException(503, "서비스 운영자에게 팝빌 연동회원 설정을 요청하세요.")
    return owner


def read_accounts(owner):
    try:
        return bank.accounts(bank.service(), owner)
    except (bank.BankError, TypeError, AttributeError, ValueError):
        raise HTTPException(
            502, "팝빌 계좌 목록을 가져오지 못했습니다. 연동회원 정보를 확인하세요."
        ) from None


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
    use_h6s = h6s.configured() or not bank.configured()
    return {
        "preferences": [
            {"buildingId": item.building_id, "alias": item.alias, "days": item.days}
            for item in store.db.scalars(prefs)
        ],
        "provider": "h6s" if use_h6s else "popbill",
        "banks": h6s.BANKS if use_h6s else {},
        "configured": h6s.configured()
        if use_h6s
        else bool(bank.member(store.org, access.user.id)),
        "partnerReady": h6s.configured() if use_h6s else bank.configured(),
        "interval": settings.h6s_interval_minutes
        if use_h6s
        else settings.popbill_interval_minutes,
        "sandbox": settings.popbill_sandbox,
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


class Registration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    buildingId: UUID
    corpNum: str = Field(pattern=r"^[0-9]{10}$")
    code: str
    confirm: bool = Field(strict=True)


class Ticket(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticket: str = Field(pattern=r"^[a-f0-9]{64}$")


class H6SSelection(SelectAccount, Ticket):
    pass


def require_h6s():
    if not h6s.configured():
        raise HTTPException(503, "H6S 파트너 설정이 필요합니다.")


def approval_for(store, access, ticket):
    require_h6s()
    entry = store.db.scalar(
        select(BankApproval)
        .join(Building)
        .where(
            BankApproval.id == ticket,
            BankApproval.user_id == access.user.id,
            Building.organization_id == store.org,
            BankApproval.expires_at > utcnow(),
        )
        .with_for_update(of=BankApproval)
    )
    if not entry:
        raise HTTPException(409, "인증 시간이 지났습니다. 은행 인증을 다시 시작하세요.")
    try:
        return entry, h6s.unseal(entry.sealed, store.org, access.user.id)
    except bank.BankError:
        raise HTTPException(409, "은행 인증을 다시 시작하세요.") from None


@router.post("/h6s/register")
def register_h6s(
    body: Registration,
    store: Store,
    access: WorkspaceManagementAccessDep,
    response: Response,
):
    response.headers["Cache-Control"] = "no-store"
    require_h6s()
    if not body.confirm or body.code not in h6s.BANKS:
        raise HTTPException(422, "은행을 선택하고 계좌 목록 조회에 동의하세요.")
    branch = store.db.scalar(
        select(Building.id).where(
            Building.id == str(body.buildingId), Building.organization_id == store.org
        )
    )
    if not branch:
        raise HTTPException(404, "지점을 찾지 못했습니다.")
    try:
        state, token, expires = h6s.register(
            store.org, access.user.id, body.corpNum, body.code
        )
        if expires <= utcnow():
            raise bank.BankError("invalid")
    except (bank.BankError, KeyError, TypeError, ValueError, AttributeError):
        raise HTTPException(
            502, "H6S 인증 창을 열지 못했습니다. 사업자번호와 파트너 설정을 확인하세요."
        ) from None
    ticket = secrets.token_hex(32)
    store.db.add(
        BankApproval(
            id=ticket,
            building_id=branch,
            user_id=access.user.id,
            alias="",
            days=1,
            expires_at=expires + timedelta(minutes=2),
            sealed=h6s.seal(state),
        )
    )
    store.commit()
    return {"ticket": ticket, "sessionToken": token}


@router.post("/h6s/accounts")
def h6s_accounts(
    body: Ticket, store: Store, access: WorkspaceManagementAccessDep, response: Response
):
    response.headers["Cache-Control"] = "no-store"
    entry, state = approval_for(store, access, body.ticket)
    now = utcnow()
    try:
        choices = h6s.choices(state, now)
    except (
        bank.BankError,
        KeyError,
        ValueError,
        TypeError,
        AttributeError,
        OverflowError,
    ):
        raise HTTPException(
            502, "계좌를 조회하지 못했습니다. H6S 인증과 조회 한도를 확인하세요."
        ) from None
    if "connection" in state:
        entry.sealed = h6s.seal(state)
        if choices is None:
            entry.expires_at = datetime.fromtimestamp(state["job"]["deadline"], UTC)
        elif "finished" not in state:
            entry.expires_at = now + timedelta(minutes=10)
            state["finished"] = True
            entry.sealed = h6s.seal(state)
    if choices is None:
        next_at = state.get("job", {}).get("next", now.timestamp() + 3)
        store.commit()
        return {"retryMs": max(1000, int((next_at - now.timestamp()) * 1000))}
    registered = {row.fingerprint: row for row in store.db.scalars(scoped(store))}
    accounts = []
    for choice, number in choices.items():
        link = registered.get(h6s.fingerprint(state, number))
        accounts.append(account_info(choice, h6s.label(state, number), True, link))
    store.commit()
    return {"accounts": accounts}


@router.post("/h6s/activate")
def activate_h6s(
    body: H6SSelection, store: Store, access: WorkspaceManagementAccessDep
):
    branch, alias = check_setup(body, store)
    entry, state = approval_for(store, access, body.ticket)
    number = state.pop("choices", {}).get(body.choice)
    if not body.confirm or not number or branch != entry.building_id:
        raise HTTPException(409, "지점, 인증한 계좌와 자동 조회 동의를 확인하세요.")
    state["number"] = number
    state.pop("session")
    state.pop("finished")
    store.db.delete(entry)
    return save_connection(
        store,
        access,
        branch,
        alias,
        body.days,
        h6s.fingerprint(state, number),
        h6s.label(state, number),
        h6s.seal(state),
    )


def account_info(choice, label, enabled, link):
    return {
        "id": choice,
        "label": label,
        "enabled": enabled,
        "linked": bool(link and link.sealed),
        "previous": {"buildingId": link.building_id, "alias": link.alias}
        if link and not link.sealed
        else None,
    }


@router.post("/popup")
def registration_popup(
    store: Store, access: WorkspaceManagementAccessDep, response: Response
):
    owner = verified_member(store, access)
    response.headers["Cache-Control"] = "no-store"
    try:
        return {"url": bank.popup(owner)}
    except (bank.BankError, ValueError, TypeError):
        raise HTTPException(
            502, "팝빌 계좌 등록 창을 열지 못했습니다. 연동회원 정보를 확인하세요."
        ) from None


@router.post("/accounts")
def list_accounts(
    store: Store, access: WorkspaceManagementAccessDep, response: Response
):
    owner = verified_member(store, access)
    response.headers["Cache-Control"] = "no-store"
    registered = {row.fingerprint: row for row in store.db.scalars(scoped(store))}
    result = []
    for account in read_accounts(owner):
        link = registered.get(account.fingerprint)
        result.append(
            account_info(account.choice, account.label, account.enabled, link)
        )
    return result


@router.post("/activate")
def activate(body: SelectAccount, store: Store, access: WorkspaceManagementAccessDep):
    owner = verified_member(store, access)
    branch, alias = check_setup(body, store)
    if not body.confirm:
        raise HTTPException(422, "계좌 조회와 운영 공간 내 공유에 동의해 주세요.")
    selected = next((a for a in read_accounts(owner) if a.choice == body.choice), None)
    if not selected or not selected.enabled:
        raise HTTPException(409, "선택한 계좌의 팝빌 등록 상태를 확인하세요.")
    sealed = bank.seal(
        {
            "provider": "popbill",
            "binding": owner.tag("member", owner.actor, owner.contact),
        }
    )
    return save_connection(
        store,
        access,
        branch,
        alias,
        body.days,
        selected.fingerprint,
        selected.label,
        sealed,
    )


def save_connection(store, access, branch, alias, days, fingerprint, label, sealed):
    link = store.db.scalar(
        scoped(store)
        .where(BankConnection.fingerprint == fingerprint)
        .with_for_update(of=BankConnection)
    )
    if link and (link.sealed or link.building_id != branch or link.alias != alias):
        raise HTTPException(
            409,
            "이미 등록된 계좌입니다. 기존 연결을 끊고 원래 지점과 별칭으로 다시 연결하세요.",
        )
    if not link:
        if any(
            r.payload["account"].casefold() == alias.casefold()
            for r, _ in store.db.execute(
                store.query.where(OperationRecord.kind == "bank")
            )
        ):
            raise HTTPException(
                409, "거래내역에 사용한 별칭입니다. 다른 별칭으로 다시 시작하세요."
            )
        link = BankConnection(
            workspace_id=store.org,
            building_id=branch,
            alias=alias,
            alias_key=alias.casefold(),
            fingerprint=fingerprint,
        )
        store.db.add(link)
    link.sealed = sealed
    link.label = label
    link.user_id = access.user.id
    link.start_date = utcnow().astimezone(bank.KST).date() - timedelta(days=days - 1)
    link.synced_at = link.balance = None
    link.problem = "collecting"
    link.next_sync = utcnow()
    try:
        store.db.merge(
            BankPreference(
                building_id=branch, user_id=access.user.id, alias=alias, days=days
            )
        )
        store.commit()
    except IntegrityError:
        store.db.rollback()
        raise HTTPException(409, "이미 연결한 계좌 또는 별칭입니다.") from None
    return {"id": link.id}


@router.post("/{key}/sync")
def sync_now(key: UUID, store: Store, access: WorkspaceManagementAccessDep):
    link = connection(store, key)
    if not link.sealed:
        raise HTTPException(409, "계좌를 다시 연결하세요.")
    if link.sealed.startswith("h6s:"):
        require_h6s()
    else:
        verified_member(store, access)
    if (
        link.problem == "collecting"
        and link.next_sync
        and link.next_sync.replace(tzinfo=UTC) > utcnow()
    ):
        return {"count": 0, "connection": info(link)}
    if (
        not link.problem
        and link.synced_at
        and utcnow() - link.synced_at.replace(tzinfo=UTC) < timedelta(seconds=30)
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
