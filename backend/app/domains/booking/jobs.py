from __future__ import annotations

import asyncio
from collections.abc import Callable
from contextlib import suppress

from sqlalchemy.orm import Session

from app.domains.booking.repository import BookingRepository
from app.domains.booking.service import AvailabilityService, PricingService, ReservationService


class HoldExpirationWorker:
    def __init__(
        self,
        session_factory: Callable[[], Session],
        interval_seconds: int,
    ) -> None:
        self.session_factory = session_factory
        self.interval_seconds = interval_seconds
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()

    async def start(self) -> None:
        if self._task:
            return
        self._task = asyncio.create_task(self._run(), name="hold-expiration-worker")

    async def stop(self) -> None:
        if not self._task:
            return
        self._stop_event.set()
        self._task.cancel()
        with suppress(asyncio.CancelledError):
            await self._task
        self._task = None

    async def _run(self) -> None:
        while not self._stop_event.is_set():
            await asyncio.to_thread(expire_stale_holds_once, self.session_factory)
            try:
                await asyncio.wait_for(
                    self._stop_event.wait(),
                    timeout=self.interval_seconds,
                )
            except TimeoutError:
                continue


def expire_stale_holds_once(
    session_factory: Callable[[], Session],
    organization_id: str | None = None,
) -> int:
    db = session_factory()
    try:
        repository = BookingRepository(db)
        pricing_service = PricingService(repository)
        availability_service = AvailabilityService(repository, pricing_service)
        reservation_service = ReservationService(
            repository,
            pricing_service,
            availability_service,
        )
        return reservation_service.expire_stale_holds(organization_id)
    finally:
        db.close()
