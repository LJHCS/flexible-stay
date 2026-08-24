from __future__ import annotations

from collections.abc import Iterable

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.db.models import (
    Building,
    ListingReview,
    RatePlan,
    Room,
    RoomType,
    User,
    Workspace,
)

ACTIVE_RATE_STATUSES = ("ACTIVE", "PUBLISHED")
PUBLIC_ROOM_STATUSES = ("AVAILABLE", "ACTIVE", "PUBLISHED")


class ListingReviewRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_catalog_rows(self, organization_id: str) -> list[tuple[RoomType, Building]]:
        return list(
            self.db.execute(
                select(RoomType, Building)
                .join(Building, Building.id == RoomType.building_id)
                .where(Building.organization_id == organization_id)
                .order_by(Building.name.asc(), RoomType.name.asc())
            ).all()
        )

    def get_room_type_with_building(
        self,
        organization_id: str,
        room_type_id: str,
    ) -> tuple[RoomType, Building] | None:
        row = self.db.execute(
            select(RoomType, Building)
            .join(Building, Building.id == RoomType.building_id)
            .where(
                RoomType.id == room_type_id,
                Building.organization_id == organization_id,
            )
        ).one_or_none()
        if row is None:
            return None
        return row[0], row[1]

    def published_room_counts(self, building_ids: Iterable[str]) -> dict[str, int]:
        ids = list(building_ids)
        if not ids:
            return {}
        rows = self.db.execute(
            select(Room.room_type_id, func.count(Room.id))
            .where(
                Room.building_id.in_(ids),
                Room.is_published.is_(True),
                Room.status.in_(PUBLIC_ROOM_STATUSES),
            )
            .group_by(Room.room_type_id)
        )
        return {room_type_id: int(count) for room_type_id, count in rows}

    def active_rate_counts(self, room_type_ids: Iterable[str]) -> dict[str, int]:
        ids = list(room_type_ids)
        if not ids:
            return {}
        rows = self.db.execute(
            select(RatePlan.room_type_id, func.count(RatePlan.id))
            .where(
                RatePlan.room_type_id.in_(ids),
                RatePlan.status.in_(ACTIVE_RATE_STATUSES),
            )
            .group_by(RatePlan.room_type_id)
        )
        return {room_type_id: int(count) for room_type_id, count in rows}

    def latest_reviews_by_room_type(
        self,
        organization_id: str,
    ) -> dict[str, ListingReview]:
        reviews = self.db.scalars(
            select(ListingReview)
            .where(ListingReview.organization_id == organization_id)
            .order_by(ListingReview.created_at.desc())
        )
        latest: dict[str, ListingReview] = {}
        for review in reviews:
            latest.setdefault(review.room_type_id, review)
        return latest

    def latest_review_for_room_type(
        self,
        organization_id: str,
        room_type_id: str,
    ) -> ListingReview | None:
        return self.db.scalar(
            select(ListingReview)
            .where(
                ListingReview.organization_id == organization_id,
                ListingReview.room_type_id == room_type_id,
            )
            .order_by(ListingReview.created_at.desc())
            .limit(1)
        )

    def list_review_rows(
        self,
    ) -> list[tuple[ListingReview, Workspace, Building, RoomType, User | None]]:
        return list(
            self.db.execute(
                select(ListingReview, Workspace, Building, RoomType, User)
                .join(Workspace, Workspace.id == ListingReview.organization_id)
                .join(Building, Building.id == ListingReview.building_id)
                .join(RoomType, RoomType.id == ListingReview.room_type_id)
                .outerjoin(User, User.id == ListingReview.submitted_by_user_id)
                .order_by(ListingReview.submitted_at.desc())
            ).all()
        )

    def get_review_row(
        self,
        review_id: str,
    ) -> tuple[ListingReview, Workspace, Building, RoomType, User | None] | None:
        row = self.db.execute(
            select(ListingReview, Workspace, Building, RoomType, User)
            .join(Workspace, Workspace.id == ListingReview.organization_id)
            .join(Building, Building.id == ListingReview.building_id)
            .join(RoomType, RoomType.id == ListingReview.room_type_id)
            .outerjoin(User, User.id == ListingReview.submitted_by_user_id)
            .where(ListingReview.id == review_id)
        ).one_or_none()
        if row is None:
            return None
        return row[0], row[1], row[2], row[3], row[4]

    def add(self, entity: object) -> None:
        self.db.add(entity)

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
