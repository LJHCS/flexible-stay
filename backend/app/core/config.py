from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _split_csv(value: str | list[str]) -> list[str]:
    if isinstance(value, list):
        return value
    return [item.strip() for item in value.split(",") if item.strip()]


class Settings(BaseSettings):
    app_name: str = "Flexible Stay OS API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./flexible_stay_dev.db"
    cors_origins: list[str] = Field(default_factory=list)
    auto_create_tables: bool = False
    enable_hold_expiration_worker: bool = False
    hold_expiration_worker_interval_seconds: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        return _split_csv(value)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if isinstance(settings.cors_origins, str):
        settings.cors_origins = _split_csv(settings.cors_origins)
    return settings


settings = get_settings()
