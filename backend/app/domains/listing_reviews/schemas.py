from datetime import datetime

from pydantic import BaseModel, Field


class ListingReviewCheck(BaseModel):
    id: str
    label: str
    passed: bool


class OperatorListingRead(BaseModel):
    id: str
    review_id: str | None = None
    organization_id: str
    building_id: str
    building_name: str
    room_type_id: str
    room_type_name: str
    completeness: int
    status: str
    updated_at: datetime
    review_note: str | None = None
    checks: list[ListingReviewCheck] = Field(default_factory=list)


class ListingReviewSubmitRequest(BaseModel):
    room_type_id: str


class OpsListingReviewRead(BaseModel):
    id: str
    organization_id: str
    workspace_id: str
    workspace_name: str
    building_id: str
    room_type_id: str
    listing_name: str
    address: str
    submitted_by: str
    submitted_at: datetime
    updated_at: datetime
    status: str
    risk_level: str
    reviewer_note: str | None = None
    checks: list[ListingReviewCheck] = Field(default_factory=list)


class ListingReviewDecisionRequest(BaseModel):
    status: str
    note: str
