from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.auth.dependencies import (
    WorkspaceAccessDep,
    WorkspaceOperationAccessDep,
)
from app.domains.booking.repository import BookingRepository
from app.domains.booking.schemas import (
    ApproveReservationRequest,
    AvailabilityResponse,
    RejectReservationRequest,
    ReservationRead,
    ReservationRequestCreate,
    ReservationRequestRead,
)
from app.domains.booking.service import (
    AvailabilityService,
    PricingService,
    ReservationService,
    StayPeriod,
)

router = APIRouter(tags=["booking"])
DbSession = Annotated[Session, Depends(get_db)]


def get_availability_service(db: DbSession) -> AvailabilityService:
    repository = BookingRepository(db)
    pricing_service = PricingService(repository)
    return AvailabilityService(repository, pricing_service)


def get_reservation_service(db: DbSession) -> ReservationService:
    repository = BookingRepository(db)
    pricing_service = PricingService(repository)
    availability_service = AvailabilityService(repository, pricing_service)
    return ReservationService(repository, pricing_service, availability_service)


AvailabilityServiceDep = Annotated[AvailabilityService, Depends(get_availability_service)]
ReservationServiceDep = Annotated[ReservationService, Depends(get_reservation_service)]


@router.get("/public/availability", response_model=AvailabilityResponse)
def search_availability(
    availability_service: AvailabilityServiceDep,
    organization_id: str,
    check_in_date: date,
    check_out_date: date,
    guests: int = Query(default=1, ge=1),
    building_id: str | None = None,
    room_type_id: str | None = None,
):
    return availability_service.search(
        organization_id=organization_id,
        period=StayPeriod(check_in_date, check_out_date),
        guests=guests,
        building_id=building_id,
        room_type_id=room_type_id,
    )


@router.post(
    "/public/reservation-requests",
    response_model=ReservationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_reservation_request(
    payload: ReservationRequestCreate,
    reservation_service: ReservationServiceDep,
):
    return reservation_service.create_request(payload)


@router.get(
    "/admin/organizations/{organization_id}/reservation-requests",
    response_model=list[ReservationRequestRead],
)
def list_reservation_requests(
    reservation_service: ReservationServiceDep,
    workspace_access: WorkspaceAccessDep,
    reservation_status: str = Query(default="REQUESTED"),
):
    return reservation_service.list_requests(
        workspace_access.organization_id,
        reservation_status,
    )


@router.post("/admin/organizations/{organization_id}/reservations/expire-holds")
def expire_holds(
    reservation_service: ReservationServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
):
    return {
        "expired_count": reservation_service.expire_stale_holds(
            workspace_access.organization_id
        )
    }


@router.post(
    "/admin/organizations/{organization_id}/reservations/{reservation_id}/approve",
    response_model=ReservationRead,
)
def approve_reservation(
    reservation_id: str,
    payload: ApproveReservationRequest,
    reservation_service: ReservationServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
):
    return reservation_service.approve(
        organization_id=workspace_access.organization_id,
        reservation_id=reservation_id,
        actor_user_id=workspace_access.user.id,
        reason=payload.reason,
    )


@router.post(
    "/admin/organizations/{organization_id}/reservations/{reservation_id}/reject",
    response_model=ReservationRead,
)
def reject_reservation(
    reservation_id: str,
    payload: RejectReservationRequest,
    reservation_service: ReservationServiceDep,
    workspace_access: WorkspaceOperationAccessDep,
):
    return reservation_service.reject(
        organization_id=workspace_access.organization_id,
        reservation_id=reservation_id,
        actor_user_id=workspace_access.user.id,
        reason=payload.reason,
    )
