import json
from base64 import b64decode
from binascii import Error as DecodeError
from datetime import datetime
from uuid import NAMESPACE_URL, UUID, uuid5

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db.models import BankConnection, Building, OperationRecord
from app.domains.auth.dependencies import WorkspaceManagementAccessDep
from app.domains.operations.ledger import receive
from app.domains.operations.router import Store, render
from app.domains.operations.statement import parse_statement

router = APIRouter(
    prefix="/admin/organizations/{organization_id}/operations/bank", tags=["bank"]
)


class Upload(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    buildingId: UUID
    account: str = Field(min_length=1, max_length=48)
    file: str = Field(min_length=1, max_length=2800000)
    confirm: bool = False


@router.get("")
def transactions(
    store: Store, access: WorkspaceManagementAccessDep, buildingId: UUID | None = None
):
    query = store.query.where(OperationRecord.kind == "bank")
    if buildingId:
        query = query.where(Building.id == str(buildingId))
    rows = [render(r, name) for r, name in store.db.execute(query)]
    return sorted(rows, key=lambda r: r["at"], reverse=True)


@router.post("/import")
def import_statement(body: Upload, store: Store, access: WorkspaceManagementAccessDep):
    branch = store.db.scalar(
        select(Building).where(
            Building.organization_id == store.org, Building.id == str(body.buildingId)
        )
    )
    if not branch:
        raise HTTPException(404, "지점을 찾을 수 없습니다.")
    if len("".join(c for c in body.account if c.isdigit())) > 4:
        raise HTTPException(422, "계좌 별칭에는 숫자를 4자리까지만 사용하세요.")
    try:
        raw = b64decode(body.file, validate=True)
    except DecodeError:
        raise HTTPException(422, "파일 형식을 확인해 주세요.")
    entries = parse_statement(raw)
    account = " ".join(body.account.split())
    if store.db.scalar(select(BankConnection.id).where(
        BankConnection.workspace_id == store.org, BankConnection.alias_key == account.casefold()
    )):
        raise HTTPException(409, "자동 조회에 사용하는 계좌 별칭입니다. 중복 등록 여부를 확인하세요.")
    existing = {
        r.id: r
        for r, _ in store.db.execute(store.query.where(OperationRecord.kind == "bank"))
    }
    records = {}
    for item in entries:
        ref = item.pop("reference")
        signature = ref or [item["at"], item["name"], item["amount"], item["balance"]]
        key = str(
            uuid5(NAMESPACE_URL, json.dumps([store.org, account.casefold(), signature]))
        )
        if key in records:
            raise HTTPException(
                422,
                "구분할 수 없는 중복 거래가 있습니다. 서로 다른 거래번호를 입력하세요.",
            )
        if key in existing:
            old = existing[key]
            if old.building_id != branch.id or any(
                old.payload[k] != v for k, v in item.items()
            ):
                raise HTTPException(
                    409,
                    "기존 거래와 지점 또는 금액이 다릅니다. 계좌 별칭과 거래번호를 확인하세요.",
                )
        records[key] = {**item, "account": account}
    pending = [(key, row) for key, row in records.items() if key not in existing]
    if body.confirm:
        for key, row in pending:
            store.db.add(
                OperationRecord(
                    id=key,
                    building_id=branch.id,
                    kind="bank",
                    payload={**row, "importedBy": access.user.id},
                )
            )
        try:
            store.commit()
        except IntegrityError:
            store.db.rollback()
            raise HTTPException(409, "이미 반영된 거래입니다. 새로고침해 주세요.")
    return {
        "count": len(pending),
        "duplicates": len(entries) - len(pending),
        "incoming": sum(max(0, r["amount"]) for _, r in pending),
        "outgoing": sum(max(0, -r["amount"]) for _, r in pending),
        "sample": [row for _, row in pending[:5]],
    }


@router.post("/{key}/apply/{charge_id}")
def apply_payment(
    key: UUID, charge_id: UUID, store: Store, access: WorkspaceManagementAccessDep
):
    bank, _ = store.get("bank", key)
    row = bank.payload
    if row.get("chargeId") or row.get("reviewed"):
        raise HTTPException(409, "이미 처리된 거래입니다.")
    bank.payload = {**row, "matchedBy": access.user.id}
    return receive(
        store,
        charge_id,
        row["amount"],
        datetime.fromisoformat(row["at"]),
        "계좌 입금 확인",
        bank,
    )


@router.post("/{key}/review")
def mark_reviewed(key: UUID, store: Store, access: WorkspaceManagementAccessDep):
    bank, name = store.get("bank", key)
    if bank.payload.get("chargeId"):
        raise HTTPException(409, "이미 수납한 거래입니다.")
    return store.save(
        bank, name, reviewed=not bank.payload.get("reviewed"), reviewedBy=access.user.id
    )
