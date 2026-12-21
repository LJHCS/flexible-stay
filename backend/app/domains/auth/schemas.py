from datetime import datetime
from typing import Literal, TypeAlias

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from pydantic.alias_generators import to_camel

from app.core.config import settings


Portal: TypeAlias = Literal["consumer", "operator", "ops"]
SignupPortal: TypeAlias = Literal["consumer", "operator"]


class CamelCaseModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        serialize_by_alias=True,
    )


class LoginRequest(CamelCaseModel):
    identifier: str = Field(min_length=1, max_length=320)
    password: str = Field(min_length=1, max_length=1024)
    portal: Portal

    @field_validator("identifier")
    @classmethod
    def identifier_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("identifier must not be blank")
        return value


class ChangePasswordRequest(CamelCaseModel):
    current_password: SecretStr
    new_password: SecretStr


class SignupRequest(CamelCaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=1024)
    portal: SignupPortal
    terms_accepted: Literal[True]
    privacy_accepted: Literal[True]

    @field_validator("password")
    @classmethod
    def enforce_password_policy(cls, value: str) -> str:
        if len(value) < settings.auth_min_password_length:
            raise ValueError(
                "password must contain at least "
                f"{settings.auth_min_password_length} characters"
            )
        return value

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("name must contain at least 2 characters")
        return value

    @field_validator("email")
    @classmethod
    def validate_email_shape(cls, value: str) -> str:
        value = value.strip()
        local, separator, domain = value.rpartition("@")
        if (
            not separator
            or not local
            or "." not in domain
            or domain.startswith(".")
            or domain.endswith(".")
            or any(character.isspace() for character in value)
        ):
            raise ValueError("email must be a valid email address")
        return value


class WorkspaceRead(CamelCaseModel):
    id: str
    slug: str
    name: str
    kind: Literal["PERSONAL", "BUSINESS"]
    status: Literal["ACTIVE", "PAUSED", "ONBOARDING"]


class WorkspaceMembershipRead(CamelCaseModel):
    workspace: WorkspaceRead
    role: Literal["OWNER", "ADMIN", "MANAGER", "STAFF", "VIEWER"]
    joined_at: datetime


class OpsAccessRead(CamelCaseModel):
    active: bool
    role: Literal["SUPER_ADMIN", "OPERATIONS", "SUPPORT", "REVIEWER"]


class IdentityResponse(CamelCaseModel):
    portal: Portal
    id: str
    email: str
    name: str
    workspace_memberships: list[WorkspaceMembershipRead]
    ops_access: OpsAccessRead | None


class AccessResponse(CamelCaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    identity: IdentityResponse


class CsrfResponse(CamelCaseModel):
    csrf_token: str
