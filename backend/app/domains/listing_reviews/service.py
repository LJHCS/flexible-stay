from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status

from app.db.base import utcnow
from app.db.models import Building, ListingReview, RoomType
from app.domains.listing_reviews.repository import ListingReviewRepository
from app.domains.listing_reviews.schemas import (
    ListingReviewCheck,
    OperatorListingRead,
    OpsListingReviewRead,
)

REVIEW_ACTIVE_STATUSES = frozenset({"PENDING", "IN_REVIEW"})
OPERATOR_STATUS_MAP = {
    "PENDING": "IN_REVIEW",
    "IN_REVIEW": "IN_REVIEW",
    "APPROVED": "APPROVED",
    "CHANGES_REQUESTED": "CHANGES_REQUESTED",
}


class ListingReviewService:
    def __init__(self, repository: ListingReviewRepository) -> None:
        self.repository = repository

    def list_operator_listings(self, organization_id: str) -> list[OperatorListingRead]:
        rows = self.repository.list_catalog_rows(organization_id)
        building_ids = [building.id for _, building in rows]
        room_type_ids = [room_type.id for room_type, _ in rows]
        room_counts = self.repository.published_room_counts(building_ids)
        rate_counts = self.repository.active_rate_counts(room_type_ids)
        reviews = self.repository.latest_reviews_by_room_type(organization_id)
        return [
            self._operator_listing(
                organization_id=organization_id,
                room_type=room_type,
                building=building,
                published_room_count=room_counts.get(room_type.id, 0),
                active_rate_count=rate_counts.get(room_type.id, 0),
                review=reviews.get(room_type.id),
            )
            for room_type, building in rows
        ]

    def submit(
        self,
        organization_id: str,
        room_type_id: str,
        submitted_by_user_id: str | None,
    ) -> OperatorListingRead:
        row = self.repository.get_room_type_with_building(organization_id, room_type_id)
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
        room_type, building = row
        room_counts = self.repository.published_room_counts([building.id])
        rate_counts = self.repository.active_rate_counts([room_type.id])
        latest = self.repository.latest_review_for_room_type(organization_id, room_type.id)
        if latest and latest.status in REVIEW_ACTIVE_STATUSES:
            return self._operator_listing(
                organization_id=organization_id,
                room_type=room_type,
                building=building,
                published_room_count=room_counts.get(room_type.id, 0),
                active_rate_count=rate_counts.get(room_type.id, 0),
                review=latest,
            )

        checks = self._checks(
            room_type=room_type,
            building=building,
            published_room_count=room_counts.get(room_type.id, 0),
            active_rate_count=rate_counts.get(room_type.id, 0),
        )
        if not all(check.passed for check in checks):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Listing is missing required public fields",
            )

        review = ListingReview(
            organization_id=organization_id,
            building_id=building.id,
            room_type_id=room_type.id,
            status="PENDING",
            risk_level=self._risk_level(checks),
            submitted_by_user_id=submitted_by_user_id,
            checks=[check.model_dump() for check in checks],
            submitted_at=utcnow(),
        )
        self.repository.add(review)
        self.repository.commit()
        self.repository.refresh(review)
        return self._operator_listing(
            organization_id=organization_id,
            room_type=room_type,
            building=building,
            published_room_count=room_counts.get(room_type.id, 0),
            active_rate_count=rate_counts.get(room_type.id, 0),
            review=review,
        )

    def list_ops_reviews(self) -> list[OpsListingReviewRead]:
        return [self._ops_review(*row) for row in self.repository.list_review_rows()]

    def get_ops_review(self, review_id: str) -> OpsListingReviewRead:
        row = self.repository.get_review_row(review_id)
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
        return self._ops_review(*row)

    def decide(
        self,
        review_id: str,
        reviewer_user_id: str | None,
        decision_status: str,
        note: str,
    ) -> OpsListingReviewRead:
        if decision_status not in {"APPROVED", "CHANGES_REQUESTED"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Decision status must be APPROVED or CHANGES_REQUESTED",
            )
        if decision_status == "CHANGES_REQUESTED" and not note.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A reviewer note is required for change requests",
            )

        row = self.repository.get_review_row(review_id)
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
        review, *_ = row
        review.status = decision_status
        review.reviewer_note = note.strip() or "Public listing review completed."
        review.reviewed_by_user_id = reviewer_user_id
        review.reviewed_at = utcnow()
        self.repository.commit()
        return self.get_ops_review(review_id)

    def _operator_listing(
        self,
        *,
        organization_id: str,
        room_type: RoomType,
        building: Building,
        published_room_count: int,
        active_rate_count: int,
        review: ListingReview | None,
    ) -> OperatorListingRead:
        checks = self._checks(
            room_type=room_type,
            building=building,
            published_room_count=published_room_count,
            active_rate_count=active_rate_count,
        )
        completeness = self._completeness(checks)
        status_value = (
            OPERATOR_STATUS_MAP[review.status]
            if review
            else "READY" if completeness == 100 else "DRAFT"
        )
        return OperatorListingRead(
            id=room_type.id,
            review_id=review.id if review else None,
            organization_id=organization_id,
            building_id=building.id,
            building_name=building.name,
            room_type_id=room_type.id,
            room_type_name=room_type.name,
            completeness=completeness,
            status=status_value,
            updated_at=_as_utc(review.updated_at if review else room_type.updated_at),
            review_note=review.reviewer_note if review else None,
            checks=checks,
        )

    def _ops_review(
        self,
        review: ListingReview,
        workspace,
        building: Building,
        room_type: RoomType,
        submitted_by,
    ) -> OpsListingReviewRead:
        return OpsListingReviewRead(
            id=review.id,
            organization_id=review.organization_id,
            workspace_id=workspace.id,
            workspace_name=workspace.name,
            building_id=building.id,
            room_type_id=room_type.id,
            listing_name=f"{building.name} · {room_type.name}",
            address=building.address,
            submitted_by=submitted_by.name if submitted_by else "운영자",
            submitted_at=_as_utc(review.submitted_at),
            updated_at=_as_utc(review.updated_at),
            status=review.status,
            risk_level=review.risk_level,
            reviewer_note=review.reviewer_note,
            checks=[ListingReviewCheck(**item) for item in review.checks or []],
        )

    def _checks(
        self,
        *,
        room_type: RoomType,
        building: Building,
        published_room_count: int,
        active_rate_count: int,
    ) -> list[ListingReviewCheck]:
        return [
            ListingReviewCheck(
                id="basics",
                label="기본 정보",
                passed=bool(
                    building.name.strip()
                    and building.address.strip()
                    and room_type.name.strip()
                    and room_type.capacity >= 1
                ),
            ),
            ListingReviewCheck(
                id="pricing",
                label="가격과 정책",
                passed=active_rate_count > 0,
            ),
            ListingReviewCheck(
                id="rooms",
                label="판매 가능 객실",
                passed=published_room_count > 0,
            ),
            ListingReviewCheck(
                id="content",
                label="공개 콘텐츠",
                passed=bool(
                    building.overview
                    or building.overview_image
                    or room_type.furniture
                    or room_type.facility
                    or room_type.floor_plan
                    or room_type.room_info
                ),
            ),
        ]

    @staticmethod
    def _completeness(checks: list[ListingReviewCheck]) -> int:
        weights = {"basics": 40, "pricing": 30, "rooms": 20, "content": 10}
        return sum(weights.get(check.id, 0) for check in checks if check.passed)

    @staticmethod
    def _risk_level(checks: list[ListingReviewCheck]) -> str:
        failed = {check.id for check in checks if not check.passed}
        if "basics" in failed:
            return "HIGH"
        if failed:
            return "MEDIUM"
        return "LOW"


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
