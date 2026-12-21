"""KFTC Open Banking. Only login and inquiry are requested."""

import json
import re
import secrets
from datetime import datetime
from http.client import HTTPException, HTTPSConnection
from urllib.parse import urlencode, urlsplit
from zoneinfo import ZoneInfo

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

KST = ZoneInfo("Asia/Seoul")


class BankError(Exception):
    """Stable local codes only. Never propagate provider responses or request URLs."""


def configured():
    redirect = urlsplit(settings.openbank_redirect_uri)
    if not (
        settings.openbank_client_id
        and settings.openbank_client_secret.get_secret_value()
        and re.fullmatch(r"[A-Z0-9]{10}", settings.openbank_institution_code)
        and redirect.path == "/app/bank/callback"
        and not redirect.query
        and not redirect.fragment
        and f"{redirect.scheme}://{redirect.netloc}" in settings.cors_origins
        and (
            redirect.scheme == "https"
            or (
                settings.openbank_sandbox
                and redirect.hostname in ("localhost", "127.0.0.1")
            )
        )
        and not (settings.app_env == "production" and settings.openbank_sandbox)
    ):
        return False
    try:
        cipher()
    except (ValueError, TypeError):
        return False
    return True


def cipher():
    return Fernet(settings.openbank_token_key.get_secret_value().encode())


def seal(data):
    return cipher().encrypt(json.dumps(data).encode()).decode()


def unseal(value):
    try:
        return json.loads(cipher().decrypt(value.encode()))
    except (ValueError, InvalidToken):
        raise BankError("key") from None


def host():
    return (
        "testapi.openbanking.or.kr"
        if settings.openbank_sandbox
        else "openapi.openbanking.or.kr"
    )


def authorize_url(state):
    params = urlencode(
        {
            "response_type": "code",
            "client_id": settings.openbank_client_id,
            "redirect_uri": settings.openbank_redirect_uri,
            "scope": "login inquiry",
            "state": state,
            "auth_type": "0",
        }
    )
    return f"https://{host()}/oauth/2.0/authorize?{params}"


def request(path, params, token=None):
    # Fixed TLS host, no redirects or request URL logging (contains account identifiers).
    conn = HTTPSConnection(host(), timeout=10)
    try:
        if token:
            conn.request(
                "GET",
                path + "?" + urlencode(params),
                headers={"Authorization": "Bearer " + token},
            )
        else:
            conn.request(
                "POST",
                path,
                urlencode(params),
                {"Content-Type": "application/x-www-form-urlencoded"},
            )
        response = conn.getresponse()
        if response.status == 401:
            raise BankError("consent")
        if response.status >= 500:
            raise BankError("unavailable")
        data = json.loads(response.read(1_000_000))
        if not isinstance(data, dict):
            raise BankError("invalid")
        if data.get("error") in ("invalid_grant", "invalid_token", "access_denied"):
            raise BankError("consent")
        if response.status != 200 or (token and data.get("rsp_code") != "A0000"):
            raise BankError("unavailable")
        return data
    except (OSError, HTTPException, ValueError):
        raise BankError("unavailable") from None
    finally:
        conn.close()


def grant(now, *, code=None, previous=None):
    params = {
        "client_id": settings.openbank_client_id,
        "client_secret": settings.openbank_client_secret.get_secret_value(),
    }
    if code:
        params.update(
            grant_type="authorization_code",
            code=code,
            redirect_uri=settings.openbank_redirect_uri,
        )
    else:
        if not previous or not previous.get("refresh"):
            raise BankError("consent")
        params.update(
            grant_type="refresh_token",
            refresh_token=previous["refresh"],
            scope="login inquiry",
        )
    data = request("/oauth/2.0/token", params)
    scopes = set(str(data.get("scope", "login inquiry")).split())
    if (
        not data.get("access_token")
        or "inquiry" not in scopes
        or scopes - {"login", "inquiry"}
    ):
        raise BankError("consent")
    try:
        expires = int(data["expires_in"])
    except (ValueError, TypeError, KeyError):
        raise BankError("invalid") from None
    return {
        "access": data["access_token"],
        "expires": now.timestamp() + expires,
        "refresh": data.get("refresh_token") or (previous or {}).get("refresh"),
        "user": data.get("user_seq_no") or (previous or {}).get("user"),
    }


def choices(tokens):
    if not tokens.get("user"):
        raise BankError("invalid")
    data = request("/v2.0/user/me", {"user_seq_no": tokens["user"]}, tokens["access"])
    result = []
    for row in data.get("res_list") or []:
        number = row.get("fintech_use_num", "")
        if row.get("inquiry_agree_yn") != "Y" or not re.fullmatch(
            r"[A-Za-z0-9]{24}", number
        ):
            continue
        masked = str(row.get("account_num_masked") or "")
        # Preserve masking even if a provider unexpectedly returns a full number.
        suffix = "".join(c for c in masked if c.isdigit())[-4:]
        label = str(row.get("bank_name") or "은행")[:80] + " •••• " + suffix
        result.append({"number": number, "label": label, "id": secrets.token_hex(12)})
    if not result:
        raise BankError("consent")
    return result


def inquiry(path, credentials, **extra):
    params = dict(
        bank_tran_id=settings.openbank_institution_code
        + "U"
        + secrets.token_hex(5)[:9].upper(),
        fintech_use_num=credentials["number"],
        tran_dtime=datetime.now(KST).strftime("%Y%m%d%H%M%S"),
        **extra,
    )
    data = request("/v2.0/account/" + path + "/fin_num", params, credentials["access"])
    if (
        data.get("bank_rsp_code") != "000"
        or data.get("fintech_use_num") != credentials["number"]
    ):
        raise BankError("invalid")
    return data


def amount(value):
    if not re.fullmatch(r"-?\d{1,14}", str(value)):
        raise BankError("invalid")
    return int(value)


def transactions(credentials, start, end):
    params = {
        "inquiry_type": "A",
        "inquiry_base": "D",
        "from_date": start.strftime("%Y%m%d"),
        "to_date": end.strftime("%Y%m%d"),
        "sort_order": "A",
    }
    seen = set()
    for _ in range(100):
        page = inquiry("transaction_list", credentials, **params)
        rows = page.get("res_list") or []
        if amount(page.get("page_record_cnt")) != len(rows):
            raise BankError("invalid")
        for row in rows:
            try:
                at = datetime.strptime(
                    row["tran_date"] + row["tran_time"], "%Y%m%d%H%M%S"
                ).replace(tzinfo=KST)
                sign = {"입금": 1, "출금": -1}[row["inout_type"]]
            except (KeyError, ValueError, TypeError):
                raise BankError("invalid") from None
            value = amount(row.get("tran_amt"))
            if not start <= at.date() <= end or value <= 0:
                raise BankError("invalid")
            name = (
                row.get("print_content")
                or row.get("printed_content")
                or row.get("tran_type")
                or "이름 없음"
            )
            yield {
                "at": at.isoformat(),
                "name": str(name).strip()[:160],
                "amount": sign * value,
                "balance": amount(row.get("after_balance_amt")),
            }
        if page.get("next_page_yn") == "N":
            return
        cursor = page.get("befor_inquiry_trace_info") or page.get("inquiry_trace_info")
        if page.get("next_page_yn") != "Y" or not cursor or cursor in seen:
            raise BankError("incomplete")
        seen.add(cursor)
        params["befor_inquiry_trace_info"] = cursor
    raise BankError("incomplete")
