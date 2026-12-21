import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.domains.booking.jobs import HoldExpirationWorker
from app.domains.operations import bank_sync, h6s_bank, popbill_bank


@asynccontextmanager
async def lifespan(app: FastAPI):
    worker = HoldExpirationWorker(
        SessionLocal,
        settings.hold_expiration_worker_interval_seconds,
    )
    if settings.enable_hold_expiration_worker:
        await worker.start()
    bank_task = asyncio.create_task(bank_sync.worker()) if h6s_bank.configured() or popbill_bank.configured() else None
    try:
        yield
    finally:
        if bank_task:
            bank_task.cancel()
            with suppress(asyncio.CancelledError):
                await bank_task
        await worker.stop()


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, lifespan=lifespan)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        # FastAPI's default validation response can echo an entire credential payload.
        if request.url.path.startswith(f"{settings.api_v1_prefix}/auth/") or "/operations/bank/" in request.url.path:
            return JSONResponse(
                {"detail": "입력값을 다시 확인해 주세요."},
                status_code=422,
                headers={"Cache-Control": "no-store"},
            )
        return await request_validation_exception_handler(request, exc)

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    if settings.auto_create_tables:
        Base.metadata.create_all(bind=engine)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(api_router, prefix=settings.api_v1_prefix)
    return app


app = create_app()
