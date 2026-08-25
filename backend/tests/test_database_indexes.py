from sqlalchemy import create_engine, inspect
from sqlalchemy.pool import StaticPool

from app.db.base import Base


def test_high_traffic_query_indexes_and_constraints_are_declared() -> None:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)

    reservation_indexes = {
        index["name"]: tuple(index["column_names"])
        for index in inspector.get_indexes("reservation")
    }
    assert reservation_indexes["ix_reservation_org_status_booked_at"] == (
        "organization_id",
        "status",
        "booked_at",
    )
    assert reservation_indexes["ix_reservation_consumer_booked_at"] == (
        "consumer_user_id",
        "booked_at",
    )

    block_indexes = {
        index["name"]: tuple(index["column_names"])
        for index in inspector.get_indexes("room_schedule_block")
    }
    assert block_indexes["ix_room_schedule_block_org_room_status_range"] == (
        "organization_id",
        "room_id",
        "status",
        "start_at",
        "end_at",
    )

    review_indexes = {
        index["name"]: tuple(index["column_names"])
        for index in inspector.get_indexes("listing_review")
    }
    assert review_indexes["ix_listing_review_org_room_type_status_submitted_at"] == (
        "organization_id",
        "room_type_id",
        "status",
        "submitted_at",
    )

    calendar_constraints = {
        constraint["name"]: tuple(constraint["column_names"])
        for constraint in inspector.get_unique_constraints("rate_calendar_day")
    }
    assert calendar_constraints["uq_rate_calendar_day_rate_plan_date"] == (
        "rate_plan_id",
        "date",
    )
