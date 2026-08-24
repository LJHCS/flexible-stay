from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import PlatformAccessDep, WorkspaceManagementAccessDep
from app.domains.listing_reviews.repository import ListingReviewRepository
from app.domains.listing_reviews.schemas import (
    ListingReviewDecisionRequest,
    ListingReviewSubmitRequest,
    OperatorListingRead,
    OpsListingReviewRead,
)
from app.domains.listing_reviews.service import ListingReviewService


router = APIRouter(tags=["listing-reviews"])
DbSession = Annotated[Session, Depends(get_db)]


def get_listing_review_service(db: DbSession) -> ListingReviewService:
    return ListingReviewService(ListingReviewRepository(db))


ListingReviewServiceDep = Annotated[
    ListingReviewService,
    Depends(get_listing_review_service),
]


@router.get(
    "/admin/organizations/{organization_id}/listing-reviews",
    response_model=list[OperatorListingRead],
)
def list_operator_listings(
    listing_service: ListingReviewServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
) -> list[OperatorListingRead]:
    return listing_service.list_operator_listings(workspace_access.organization_id)


@router.post(
    "/admin/organizations/{organization_id}/listing-reviews",
    response_model=OperatorListingRead,
    status_code=status.HTTP_201_CREATED,
)
def submit_listing_review(
    payload: ListingReviewSubmitRequest,
    listing_service: ListingReviewServiceDep,
    workspace_access: WorkspaceManagementAccessDep,
) -> OperatorListingRead:
    return listing_service.submit(
        organization_id=workspace_access.organization_id,
        room_type_id=payload.room_type_id,
        submitted_by_user_id=workspace_access.user.id,
    )


@router.get("/ops/listing-reviews", response_model=list[OpsListingReviewRead])
def list_ops_listing_reviews(
    listing_service: ListingReviewServiceDep,
    platform_access: PlatformAccessDep,
) -> list[OpsListingReviewRead]:
    return listing_service.list_ops_reviews()


@router.get("/ops/listing-reviews/{review_id}", response_model=OpsListingReviewRead)
def get_ops_listing_review(
    review_id: str,
    listing_service: ListingReviewServiceDep,
    platform_access: PlatformAccessDep,
) -> OpsListingReviewRead:
    return listing_service.get_ops_review(review_id)


@router.post(
    "/ops/listing-reviews/{review_id}/decision",
    response_model=OpsListingReviewRead,
)
def decide_ops_listing_review(
    review_id: str,
    payload: ListingReviewDecisionRequest,
    listing_service: ListingReviewServiceDep,
    platform_access: PlatformAccessDep,
) -> OpsListingReviewRead:
    return listing_service.decide(
        review_id=review_id,
        reviewer_user_id=platform_access.user.id,
        decision_status=payload.status,
        note=payload.note,
    )
