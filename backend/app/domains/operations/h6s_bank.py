"""H6S partner registration and scoped, read-only corporate banking jobs."""

import hmac
import json
import re
from datetime import UTC, datetime, timedelta
from urllib.parse import urlsplit

import httpx
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings
from app.domains.operations.popbill_bank import KST, BankError, money

ACCOUNTS = "bank.accounts.cb.v1"
TRANSACTIONS = "bank.transactions.cb.v1"
BANKS = {
    "CB_KB": "국민은행",
    "CB_SHINHAN": "신한은행",
    "CB_WOORI": "우리은행",
    "CB_HANA": "하나은행",
    "CB_IBK": "기업은행",
    "CB_NH": "농협은행",
    "CB_KAKAO": "카카오뱅크",
    "CB_KBANK": "케이뱅크",
    "CB_TOSS": "토스뱅크",
    "CB_KDB": "산업은행",
    "CB_SUHYUP": "수협은행",
    "CB_SC": "SC제일은행",
    "CB_CITI": "씨티은행",
    "CB_DAEGU": "iM뱅크",
    "CB_BUSAN": "부산은행",
    "CB_GWANGJU": "광주은행",
    "CB_JEJU": "제주은행",
    "CB_JEONBUK": "전북은행",
    "CB_GYEONGNAM": "경남은행",
    "CB_SAEMAUL": "새마을금고",
    "CB_SHINHYUP": "신협",
    "CB_POST": "우체국",
    "CB_WELCOME": "웰컴저축은행",
}
LOGIN = {
    "CB_WOORI",
    "CB_DAEGU",
    "CB_SAEMAUL",
    "CB_HANA",
    "CB_KBANK",
    "CB_KAKAO",
    "CB_TOSS",
    "CB_WELCOME",
}


def vault():
    return Fernet(settings.h6s_vault_key.get_secret_value().encode())


def configured():
    try:
        origin = urlsplit(settings.h6s_origin)
        vault()
        secure = origin.scheme == "https" or (
            settings.app_env != "production"
            and origin.scheme == "http"
            and origin.hostname in {"localhost", "127.0.0.1"}
        )
        return bool(
            settings.h6s_api_key.get_secret_value()
            and secure
            and origin.hostname
            and not origin.username
            and not origin.path
            and not origin.query
            and not origin.fragment
            and "*" not in origin.netloc
        )
    except (ValueError, TypeError):
        return False


def tag(*parts):
    return hmac.digest(
        settings.h6s_vault_key.get_secret_value().encode(),
        json.dumps(parts).encode(),
        "sha256",
    ).hex()


def seal(state):
    return "h6s:" + vault().encrypt(json.dumps(state).encode()).decode()


def unseal(value, workspace, actor):
    try:
        state = json.loads(vault().decrypt(value.removeprefix("h6s:").encode()))
    except (InvalidToken, ValueError, TypeError):
        raise BankError("key") from None
    if (state["workspace"], state["actor"]) != (workspace, actor):
        raise BankError("binding")
    return state


def request(corp, path, body=None):
    try:
        response = httpx.request(
            "GET" if body is None else "POST",
            "https://api.h6s.ai/api/v1/" + path,
            json=body,
            headers={
                "Authorization": "Bearer " + settings.h6s_api_key.get_secret_value(),
                "X-H6S-Business": corp,
            },
            timeout=12,
            follow_redirects=False,
        )
        if response.status_code == 429:
            raise BankError("limit")
        response.raise_for_status()
        data = response.json()
        if not isinstance(data, dict):
            raise BankError("invalid")
        return data
    except (httpx.HTTPError, ValueError):
        raise BankError("provider") from None


def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,160}", value):
        raise BankError("invalid")
    return value


def register(workspace, actor, corp, code):
    options = [] if code == "CB_TOSS" else [{"kind": "CERTIFICATE"}]
    if code in LOGIN:
        options.append({"kind": "PROVIDER_LOGIN", "providerCode": code})
    session = request(
        corp,
        "registration-sessions",
        {
            "originAllowlist": [settings.h6s_origin],
            "clientReferenceId": tag("client", workspace, actor, corp, code)[:32],
            "registrationOptions": options,
        },
    )
    if session["status"] != "PENDING" or not session["sessionToken"]:
        raise BankError("invalid")
    state = {
        "workspace": workspace,
        "actor": actor,
        "corp": corp,
        "code": code,
        "session": identifier(session["sessionId"]),
    }
    return state, session["sessionToken"], datetime.fromisoformat(session["expiresAt"])


def start(state, schema, now, params=None):
    body = {
        "providerCode": state["code"],
        "schema": schema,
        "connectionId": state["connection"],
        "params": params or {},
    }
    job = request(state["corp"], "data-jobs", body)
    if job["kind"] not in ("InProgress", "Succeeded"):
        raise BankError("collection")
    state["job"] = {
        "id": identifier(job["id"]),
        "schema": schema,
        "deadline": now.timestamp() + int(job.get("maxWaitSeconds") or 3600),
        "next": now.timestamp()
        + max(1, int(job.get("suggestedPollIntervalMs") or 5000) / 1000),
    }


def result(state, now):
    job = state["job"]
    if now.timestamp() >= job["deadline"]:
        raise BankError("timeout")
    if now.timestamp() < job["next"]:
        return None
    path = "data-jobs/" + job["id"]
    status = request(state["corp"], path)
    if status.get("id", job["id"]) != job["id"]:
        raise BankError("invalid")
    if status["kind"] == "InProgress":
        job["next"] = now.timestamp() + max(
            1, int(status.get("suggestedPollIntervalMs") or 5000) / 1000
        )
        return None
    if status["kind"] != "Succeeded":
        if (status.get("error") or {}).get("category") in {
            "CREDENTIAL",
            "CREDENTIAL_MISSING",
        }:
            raise BankError("account")
        raise BankError("collection")
    data = request(state["corp"], path + "/results")
    rows = data["data"]
    if (
        data["jobId"] != job["id"]
        or data["schema"] != job["schema"]
        or not isinstance(rows, list)
        or len(rows) != data["totalCount"]
        or len(rows) != status.get("recordCount", len(rows))
    ):
        raise BankError("incomplete")
    del state["job"]
    return rows


def checking(row):
    return row["accountType"] == "CHECKING" and row["currencyCode"] == "KRW"


def choices(state, now):
    if "choices" in state:
        return state["choices"]
    if "connection" not in state:
        session = request(state["corp"], "registration-sessions/" + state["session"])
        if session["sessionId"] != state["session"]:
            raise BankError("invalid")
        if session["status"] == "PENDING":
            return None
        if session["status"] != "CONSUMED":
            raise BankError("account")
        state["connection"] = identifier(session["consumedConnectionId"])
        start(state, ACCOUNTS, now)
    rows = result(state, now)
    if rows is None:
        return None
    accounts = {}
    for row in rows:
        if not checking(row):
            continue
        number = row["accountNumber"]
        if not re.fullmatch(r"[0-9]{6,20}", number):
            raise BankError("invalid")
        accounts[tag("choice", state["session"], number)] = number
    state["choices"] = accounts
    return accounts


def fingerprint(state, number):
    return tag("account", state["workspace"], state["code"], number)


def label(state, number):
    return BANKS[state["code"]] + " •••• " + number[-4:]


def won(value):
    return money(re.sub(r"\.0+$", "", str(value)))


def transactions(state, rows):
    details = {}
    for row in rows:
        at = datetime.fromisoformat(row["transactionAt"])
        if (
            not at.tzinfo
            or not checking(row)
            or row["accountNumber"] != state["number"]
            or not state["start"]
            <= at.astimezone(KST).date().isoformat()
            <= state["end"]
        ):
            raise BankError("invalid")
        key = identifier(row["identifier"])
        if key in details:
            raise BankError("incomplete")
        details[key] = {
            "at": at.astimezone(KST).isoformat(),
            "amount": won(row["amount"]),
            "balance": None if row.get("balance") is None else won(row["balance"]),
            "name": ((row.get("description") or "").strip() or "이름 없음")[:160],
        }
    return details


def collect(link, now):
    if not configured():
        raise BankError("binding")
    state = unseal(link.sealed, link.workspace_id, link.user_id)
    if fingerprint(state, state["number"]) != link.fingerprint:
        raise BankError("binding")
    try:
        if "job" not in state:
            # A balance query is necessary even for a dormant account.
            state["requested"] = now.timestamp()
            start(state, ACCOUNTS, now)
        schema = state["job"]["schema"]
        rows = result(state, now)
        if rows is not None and schema == ACCOUNTS:
            matches = [
                r for r in rows if checking(r) and r["accountNumber"] == state["number"]
            ]
            if len(matches) != 1:
                raise BankError("account")
            balance = matches[0].get("balance")
            state["balance"] = won(balance) if balance is not None else None
            today = now.astimezone(KST).date()
            first = link.start_date
            if link.synced_at:
                previous = link.synced_at.replace(tzinfo=UTC).astimezone(KST).date()
                first = max(first, previous - timedelta(days=1))
            if (today - first).days >= 365:
                raise BankError("history")
            state.update(start=first.isoformat(), end=today.isoformat())
            start(
                state,
                TRANSACTIONS,
                now,
                {
                    "accountNumber": state["number"],
                    "dateRangeStart": state["start"],
                    "dateRangeEnd": state["end"],
                },
            )
        elif rows is not None:
            details = transactions(state, rows)
            link.balance = state["balance"]
            link.synced_at = datetime.fromtimestamp(state["requested"], UTC)
            link.problem = None
            return details
        link.problem = "collecting"
        link.next_sync = datetime.fromtimestamp(state["job"]["next"], UTC)
        return {}
    except (BankError, KeyError, ValueError, TypeError, AttributeError, OverflowError):
        state.pop("job", None)
        raise
    finally:
        link.sealed = seal(state)
