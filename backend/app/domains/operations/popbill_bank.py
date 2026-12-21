"""Popbill EasyFinBank: hosted account registration and read-only collection."""

import hmac
import json
import re
from dataclasses import dataclass
from datetime import datetime
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from cryptography.fernet import Fernet, InvalidToken
from popbill import EasyFinBankService

from app.core.config import settings

KST = ZoneInfo("Asia/Seoul")
BANKS = {
    "0002": "산업은행",
    "0003": "기업은행",
    "0004": "국민은행",
    "0007": "수협은행",
    "0011": "농협은행",
    "0020": "우리은행",
    "0023": "SC제일은행",
    "0027": "씨티은행",
    "0031": "아이엠뱅크",
    "0032": "부산은행",
    "0034": "광주은행",
    "0035": "제주은행",
    "0037": "전북은행",
    "0039": "경남은행",
    "0045": "새마을금고",
    "0048": "신협",
    "0071": "우체국",
    "0081": "하나은행",
    "0088": "신한은행",
    "0089": "케이뱅크",
}


class BankError(Exception):
    """Only local error codes may cross the SDK boundary."""


def vault():
    return Fernet(settings.popbill_vault_key.get_secret_value().encode())


def seal(data):
    return vault().encrypt(json.dumps(data).encode()).decode()


def unseal(value):
    try:
        data = json.loads(vault().decrypt(value.encode()))
    except (InvalidToken, ValueError, TypeError):
        raise BankError("key") from None
    if data.get("provider") != "popbill":
        raise BankError("binding")
    return data


def configured():
    if (
        not settings.popbill_link_id
        or not settings.popbill_secret_key.get_secret_value()
    ):
        return False
    if settings.app_env == "production" and settings.popbill_sandbox:
        return False
    try:
        vault()
    except (ValueError, TypeError):
        return False
    return True


@dataclass(frozen=True, repr=False)
class Member:
    workspace: str
    actor: str
    corp: str
    contact: str

    def tag(self, *parts):
        context = [
            settings.popbill_link_id,
            settings.popbill_sandbox,
            self.workspace,
            self.corp,
            *parts,
        ]
        return hmac.digest(
            settings.popbill_vault_key.get_secret_value().encode(),
            json.dumps(context).encode(),
            "sha256",
        ).hex()


def member(workspace, actor):
    # The partner API can access many customers. Never select a customer by a
    # profile field, request parameter or an unverified business number.
    if not configured():
        return None
    try:
        item = json.loads(settings.popbill_members.get_secret_value())[workspace]
        if item["operatorId"] != actor:
            return None
        corp, contact = item["corpNum"], item["userId"]
        if re.fullmatch(r"[0-9]{10}", corp) and re.fullmatch(
            r"[a-zA-Z0-9_.@-]{1,50}", contact
        ):
            return Member(workspace, actor, corp, contact)
    except (KeyError, TypeError, ValueError):
        return None
    return None


def service():
    sdk = EasyFinBankService(
        settings.popbill_link_id, settings.popbill_secret_key.get_secret_value()
    )
    sdk.IsTest = settings.popbill_sandbox
    sdk.IPRestrictOnOff = True
    sdk.UseLocalTimeYN = True
    return sdk


def call(method, *args):
    try:
        return method(*args)
    except Exception:  # noqa: BLE001 - SDK and transport exceptions may contain credentials
        raise BankError("provider") from None


def popup(owner):
    url = call(service().getBankAccountMgtURL, owner.corp, owner.contact)
    target = urlsplit(url)
    hosts = (
        {"test.popbill.com"}
        if settings.popbill_sandbox
        else {"www.popbill.com", "popbill.com"}
    )
    if (
        target.scheme != "https"
        or target.netloc not in hosts
        or not target.path.startswith("/App/")
    ):
        raise BankError("url")
    return url


@dataclass(frozen=True, repr=False)
class Account:
    code: str
    number: str
    label: str
    enabled: bool
    fingerprint: str
    choice: str


def accounts(sdk, owner):
    result = []
    for row in call(sdk.listBankAccount, owner.corp, owner.contact):
        code, number = row.bankCode, row.accountNumber
        if not re.fullmatch(r"[0-9]{4}", code) or not re.fullmatch(
            r"[0-9]{5,30}", number
        ):
            raise BankError("invalid")
        enabled = (
            str(row.state) == "1"
            and str(row.contractState) == "1"
            and str(row.useRestrictYN).lower() in ("false", "0")
        )
        label = f"{BANKS.get(code, '은행 ' + code)} •••• {number[-4:]}"
        result.append(
            Account(
                code,
                number,
                label,
                enabled,
                owner.tag("account", code, number),
                owner.tag("choice", owner.actor, owner.contact, code, number),
            )
        )
    return result


def money(value):
    if not re.fullmatch(r"-?[0-9]{1,15}", str(value)):
        raise BankError("invalid")
    return int(value)


def fetch(sdk, owner, job):
    """Read every page for the completed job. No partial ledger writes."""
    total = pages = balance = None
    rows = {}
    for page in range(1, 101):
        result = call(
            sdk.search, owner.corp, job["id"], [], "", page, 1000, "A", owner.contact
        )
        if int(result.code) != 1 or int(result.pageNum) != page:
            raise BankError("incomplete")
        if page == 1:
            total, pages, balance = (
                int(result.total),
                max(1, int(result.pageCount)),
                money(result.balance),
            )
        if int(result.total) != total or pages != max(1, int(result.pageCount)):
            raise BankError("incomplete")
        for row in result.list or []:
            at = datetime.strptime(row.trdt, "%Y%m%d%H%M%S").replace(tzinfo=KST)
            if not job["start"] <= at.strftime("%Y%m%d") <= job["end"]:
                raise BankError("invalid")
            incoming, outgoing = money(row.accIn), money(row.accOut)
            if min(incoming, outgoing) < 0 or bool(incoming) == bool(outgoing):
                raise BankError("invalid")
            if not row.tid or row.tid in rows:
                raise BankError("incomplete")
            name = next(
                (
                    str(getattr(row, f"remark{i}", "") or "").strip()
                    for i in (1, 2, 3)
                    if str(getattr(row, f"remark{i}", "") or "").strip()
                ),
                "이름 없음",
            )
            rows[row.tid] = {
                "at": at.isoformat(),
                "amount": incoming - outgoing,
                "balance": money(row.balance),
                "name": name[:160],
            }
        if page == pages:
            if len(rows) != total:
                raise BankError("incomplete")
            return rows, balance
    raise BankError("incomplete")
