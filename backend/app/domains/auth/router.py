from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.domains.auth.dependencies import CurrentPrincipal, require_csrf
from app.domains.auth.repository import AuthRepository
from app.domains.auth.schemas import (
    AccessResponse,
    ChangePasswordRequest,
    CsrfResponse,
    IdentityResponse,
    LoginRequest,
    SignupRequest,
)
from app.domains.auth.security import create_csrf_token
from app.domains.auth.service import (
    AuthenticationError,
    AuthService,
    DuplicateEmailError,
)


router = APIRouter(prefix="/auth", tags=["auth"])


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        key=settings.auth_refresh_cookie_name,
        value=refresh_token,
        max_age=settings.auth_refresh_token_ttl_days * 24 * 60 * 60,
        path=settings.auth_cookie_path,
        domain=settings.auth_cookie_domain,
        secure=settings.auth_cookie_secure,
        httponly=True,
        samesite=settings.auth_cookie_samesite,
    )


def _delete_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.auth_refresh_cookie_name,
        path=settings.auth_cookie_path,
        domain=settings.auth_cookie_domain,
        secure=settings.auth_cookie_secure,
        httponly=True,
        samesite=settings.auth_cookie_samesite,
    )


def _unauthorized_response(*, clear_refresh_cookie: bool) -> JSONResponse:
    response = JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED,
        content={"detail": "Invalid identifier, password, portal, or session"},
        headers={
            "WWW-Authenticate": "Bearer",
            "Cache-Control": "no-store",
        },
    )
    if clear_refresh_cookie:
        _delete_refresh_cookie(response)
    return response


@router.get("/csrf", response_model=CsrfResponse)
def csrf(response: Response) -> CsrfResponse:
    token = create_csrf_token()
    response.set_cookie(
        key=settings.auth_csrf_cookie_name,
        value=token,
        max_age=settings.auth_refresh_token_ttl_days * 24 * 60 * 60,
        path=settings.auth_cookie_path,
        domain=settings.auth_cookie_domain,
        secure=settings.auth_cookie_secure,
        httponly=False,
        samesite=settings.auth_cookie_samesite,
    )
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return CsrfResponse(csrf_token=token)


@router.post(
    "/signup",
    response_model=AccessResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_csrf)],
    responses={409: {"description": "Email is already registered"}},
)
def signup(
    payload: SignupRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    existing_refresh_token: Annotated[
        str | None,
        Cookie(alias=settings.auth_refresh_cookie_name, include_in_schema=False),
    ] = None,
    user_agent: Annotated[str | None, Header(alias="User-Agent")] = None,
) -> AccessResponse:
    service = AuthService(AuthRepository(db))
    try:
        access, refresh_token = service.signup(payload, user_agent)
    except DuplicateEmailError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from exc
    service.logout(existing_refresh_token)
    _set_refresh_cookie(response, refresh_token)
    response.headers["Cache-Control"] = "no-store"
    return access


@router.post(
    "/login",
    response_model=AccessResponse,
    dependencies=[Depends(require_csrf)],
    responses={401: {"description": "Invalid credentials or portal access"}},
)
def login(
    payload: LoginRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    existing_refresh_token: Annotated[
        str | None,
        Cookie(alias=settings.auth_refresh_cookie_name, include_in_schema=False),
    ] = None,
    user_agent: Annotated[str | None, Header(alias="User-Agent")] = None,
) -> AccessResponse | Response:
    service = AuthService(AuthRepository(db))
    try:
        access, refresh_token = service.login(payload, user_agent)
    except AuthenticationError:
        return _unauthorized_response(clear_refresh_cookie=False)
    service.logout(existing_refresh_token)
    _set_refresh_cookie(response, refresh_token)
    response.headers["Cache-Control"] = "no-store"
    return access


@router.post(
    "/refresh",
    response_model=AccessResponse,
    dependencies=[Depends(require_csrf)],
    responses={401: {"description": "Invalid refresh session"}},
)
def refresh(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    refresh_token: Annotated[
        str | None,
        Cookie(alias=settings.auth_refresh_cookie_name, include_in_schema=False),
    ] = None,
    user_agent: Annotated[str | None, Header(alias="User-Agent")] = None,
) -> AccessResponse | Response:
    service = AuthService(AuthRepository(db))
    try:
        access, new_refresh_token = service.refresh(refresh_token, user_agent)
    except AuthenticationError:
        return _unauthorized_response(clear_refresh_cookie=True)
    _set_refresh_cookie(response, new_refresh_token)
    response.headers["Cache-Control"] = "no-store"
    return access


@router.post("/change-password", dependencies=[Depends(require_csrf)])
def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    principal: CurrentPrincipal,
    db: Annotated[Session, Depends(get_db)],
    user_agent: Annotated[str | None, Header(alias="User-Agent")] = None,
) -> AccessResponse:
    current = payload.current_password.get_secret_value()
    new = payload.new_password.get_secret_value()
    minimum = settings.auth_min_password_length
    if not 1 <= len(current) <= 1024:
        raise HTTPException(422, "현재 비밀번호를 확인해 주세요.")
    if not minimum <= len(new) <= 1024 or not new.strip():
        raise HTTPException(422, f"새 비밀번호는 {minimum}자 이상 1024자 이하로 입력해 주세요.")
    if current == new:
        raise HTTPException(422, "현재 비밀번호와 다른 비밀번호를 입력해 주세요.")
    try:
        access, refresh_token = AuthService(AuthRepository(db)).change_password(
            principal.user, principal.portal, current, new, user_agent,
        )
    except AuthenticationError as exc:
        raise HTTPException(
            400, "현재 비밀번호를 확인해 주세요. 여러 번 틀리면 잠시 변경이 제한됩니다."
        ) from exc
    _set_refresh_cookie(response, refresh_token)
    response.headers["Cache-Control"] = "no-store"
    return access


@router.get("/me", response_model=IdentityResponse)
def me(
    response: Response,
    principal: CurrentPrincipal,
    db: Annotated[Session, Depends(get_db)],
) -> IdentityResponse:
    response.headers["Cache-Control"] = "no-store"
    return AuthService(AuthRepository(db)).get_identity(principal.user.id, principal.portal)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_csrf)],
)
def logout(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    refresh_token: Annotated[
        str | None,
        Cookie(alias=settings.auth_refresh_cookie_name, include_in_schema=False),
    ] = None,
) -> None:
    AuthService(AuthRepository(db)).logout(refresh_token)
    _delete_refresh_cookie(response)
    response.headers["Cache-Control"] = "no-store"
