from datetime import datetime, timedelta, timezone
from hashlib import sha256
from hmac import new as hmac_new
from secrets import compare_digest, token_urlsafe
from typing import Any
from uuid import UUID, uuid4

import jwt
from pwdlib import PasswordHash

from app.core.config import settings
from app.domains.auth.schemas import Portal


_password_hash = PasswordHash.recommended()
# Unknown identifiers still take the expensive Argon2 verification path. This
# makes account discovery through response timing substantially harder.
_dummy_password_hash = _password_hash.hash(token_urlsafe(32))


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, encoded_hash: str) -> bool:
    try:
        return _password_hash.verify(password, encoded_hash)
    except Exception:
        return False


def verify_dummy_password(password: str) -> None:
    verify_password(password, _dummy_password_hash)


def create_access_token(
    user_id: str,
    portal: Portal,
    now: datetime | None = None,
) -> str:
    issued_at = now or datetime.now(timezone.utc)
    expires_at = issued_at + timedelta(seconds=settings.auth_access_token_ttl_seconds)
    claims: dict[str, Any] = {
        "sub": user_id,
        "iss": settings.auth_jwt_issuer,
        "aud": settings.auth_jwt_audience,
        # Keep sub-second precision for changes made within one JWT second.
        "iat": issued_at.timestamp(),
        "exp": expires_at,
        "jti": str(uuid4()),
        "token_type": "access",
        "portal": portal,
    }
    return jwt.encode(
        claims,
        settings.auth_jwt_secret,
        algorithm=settings.auth_jwt_algorithm,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    claims = jwt.decode(
        token,
        settings.auth_jwt_secret,
        algorithms=[settings.auth_jwt_algorithm],
        audience=settings.auth_jwt_audience,
        issuer=settings.auth_jwt_issuer,
        options={
            "require": [
                "sub",
                "iss",
                "aud",
                "iat",
                "exp",
                "jti",
                "token_type",
                "portal",
            ],
        },
    )
    if claims.get("token_type") != "access":
        raise jwt.InvalidTokenError("Unexpected token type")
    if claims.get("portal") not in {"consumer", "operator", "ops"}:
        raise jwt.InvalidTokenError("Invalid portal")
    if not isinstance(claims.get("sub"), str) or not claims["sub"]:
        raise jwt.InvalidTokenError("Invalid subject")
    try:
        UUID(claims["sub"])
    except (TypeError, ValueError) as exc:
        raise jwt.InvalidTokenError("Invalid subject") from exc
    if not isinstance(claims.get("jti"), str) or not claims["jti"]:
        raise jwt.InvalidTokenError("Invalid token id")
    return claims


def create_refresh_token() -> str:
    return token_urlsafe(64)


def hash_refresh_token(token: str) -> str:
    return sha256(token.encode("utf-8")).hexdigest()


def create_csrf_token() -> str:
    nonce = token_urlsafe(32)
    signature = hmac_new(
        settings.auth_jwt_secret.encode("utf-8"),
        nonce.encode("utf-8"),
        sha256,
    ).hexdigest()
    return f"{nonce}.{signature}"


def csrf_tokens_match(cookie_token: str | None, header_token: str | None) -> bool:
    if not cookie_token or not header_token:
        return False
    if not compare_digest(cookie_token, header_token):
        return False
    try:
        nonce, signature = cookie_token.rsplit(".", 1)
    except ValueError:
        return False
    expected_signature = hmac_new(
        settings.auth_jwt_secret.encode("utf-8"),
        nonce.encode("utf-8"),
        sha256,
    ).hexdigest()
    return compare_digest(signature, expected_signature)
