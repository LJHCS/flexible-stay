from functools import lru_cache
from typing import Literal, Self

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_DEFAULT_AUTH_JWT_SECRET = "dev-only-change-this-auth-secret-before-production"


def _split_csv(value: str | list[str]) -> list[str]:
    if isinstance(value, list):
        return value
    return [item.strip() for item in value.split(",") if item.strip()]


class Settings(BaseSettings):
    app_name: str = "Flexible Stay OS API"
    app_env: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./flexible_stay_dev.db"
    cors_origins: list[str] = Field(default_factory=list)
    auto_create_tables: bool = False
    h6s_api_key: SecretStr = SecretStr("")
    h6s_vault_key: SecretStr = SecretStr("")
    h6s_origin: str = ""
    h6s_interval_minutes: int = Field(default=60, ge=15, le=1440)
    popbill_link_id: str = ""
    popbill_secret_key: SecretStr = SecretStr("")
    popbill_vault_key: SecretStr = SecretStr("")
    popbill_members: SecretStr = SecretStr("{}")
    popbill_sandbox: bool = False
    popbill_interval_minutes: int = Field(default=60, ge=15, le=1440)
    enable_hold_expiration_worker: bool = False
    hold_expiration_worker_interval_seconds: int = 60
    auth_jwt_secret: str = Field(default=_DEFAULT_AUTH_JWT_SECRET, min_length=32)
    auth_jwt_algorithm: Literal["HS256"] = "HS256"
    auth_jwt_issuer: str = "flexible-stay-api"
    auth_jwt_audience: str = "flexible-stay-web"
    auth_access_token_ttl_seconds: int = Field(default=900, ge=60)
    auth_refresh_token_ttl_days: int = Field(default=30, ge=1)
    auth_refresh_cookie_name: str = "flexible_stay_refresh"
    auth_csrf_cookie_name: str = "flexible_stay_csrf"
    auth_cookie_secure: bool = False
    auth_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    auth_cookie_domain: str | None = None
    auth_cookie_path: str = "/api/v1/auth"
    auth_max_failed_attempts: int = Field(default=5, ge=1)
    auth_lockout_seconds: int = Field(default=900, ge=1)
    auth_min_password_length: int = Field(default=8, ge=8)
    auth_terms_version: str = "2026-08-06"
    auth_privacy_version: str = "2026-08-06"

    # The local administrator is deliberately opt-in and is never a PostgreSQL
    # role. Its short password exception is confined to the bootstrap command.
    allow_admin_auth_bootstrap: bool = False
    admin_auth_identifier: str = "admin"
    admin_auth_email: str = "admin@flexiblestay.local"
    admin_auth_password: SecretStr | None = None
    admin_auth_workspace_id: str = "00000000-0000-0000-0000-000000000001"
    admin_auth_workspace_slug: str = "jinsung-stay"
    admin_auth_workspace_name: str = "Jinsung Stay"
    admin_auth_platform_super_admin: bool = False

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        return _split_csv(value)

    @model_validator(mode="after")
    def validate_security_settings(self) -> Self:
        if not self.api_v1_prefix.startswith("/"):
            raise ValueError("API_V1_PREFIX must start with '/'")
        expected_cookie_path = f"{self.api_v1_prefix.rstrip('/')}/auth"
        if self.auth_cookie_path.rstrip("/") != expected_cookie_path:
            raise ValueError(
                "AUTH_COOKIE_PATH must match API_V1_PREFIX + '/auth' "
                f"({expected_cookie_path})"
            )
        if "*" in self.cors_origins:
            raise ValueError(
                "CORS_ORIGINS cannot contain '*' when credentialed auth is enabled"
            )
        if self.auth_cookie_samesite == "none" and not self.auth_cookie_secure:
            raise ValueError("AUTH_COOKIE_SECURE must be true when SameSite=None")

        configured_admin_password = (
            self.admin_auth_password.get_secret_value()
            if self.admin_auth_password is not None
            else None
        )
        if self.app_env == "production":
            if self.auth_jwt_secret == _DEFAULT_AUTH_JWT_SECRET:
                raise ValueError("AUTH_JWT_SECRET must be changed in production")
            if not self.auth_cookie_secure:
                raise ValueError("AUTH_COOKIE_SECURE must be true in production")
            if self.allow_admin_auth_bootstrap:
                raise ValueError(
                    "ALLOW_ADMIN_AUTH_BOOTSTRAP must be false in production"
                )
            if configured_admin_password == "admin":
                raise ValueError(
                    "The development admin/admin credential is forbidden in production"
                )
        return self

    @property
    def admin_alias_enabled(self) -> bool:
        return self.app_env == "development" and self.allow_admin_auth_bootstrap


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if isinstance(settings.cors_origins, str):
        settings.cors_origins = _split_csv(settings.cors_origins)
    return settings


settings = get_settings()
