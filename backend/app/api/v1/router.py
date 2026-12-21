from fastapi import APIRouter

from app.domains.auth.router import router as auth_router
from app.domains.booking.router import router as booking_router
from app.domains.catalog.router import router as catalog_router
from app.domains.dashboard.router import router as dashboard_router
from app.domains.exceptions.router import router as exceptions_router
from app.domains.listing_reviews.router import router as listing_reviews_router
from app.domains.operations.bank import router as bank_router
from app.domains.operations.bank_links import router as bank_links_router
from app.domains.operations.router import router as operations_router
from app.domains.room_operations.router import router as room_operations_router
from app.domains.workspace.router import router as workspace_router
from app.domains.workspace.platform import router as platform_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(catalog_router)
api_router.include_router(booking_router)
api_router.include_router(exceptions_router)
api_router.include_router(listing_reviews_router)
api_router.include_router(dashboard_router)
api_router.include_router(room_operations_router)
api_router.include_router(workspace_router)
api_router.include_router(platform_router)
api_router.include_router(operations_router)
api_router.include_router(bank_router)
api_router.include_router(bank_links_router)
