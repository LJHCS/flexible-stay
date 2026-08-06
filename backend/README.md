# Flexible Stay Backend

FastAPI backend for the first reservation and catalog flow.

## Scope

- Building, room type, rate plan, and room input APIs
- Public availability search by date and room schedule blocks
- Public reservation request with guest details
- Admin reservation approval with availability re-check
- Initial financial records for reservation charges and approval revenue

## Run

```powershell
cd C:\Users\SLEXN\AppData\Local\Temp\flexible-stay\backend
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set `DATABASE_URL` to the existing PostgreSQL database.

Apply the PostgreSQL stability migration before using the new reservation flow
against an existing database:

```powershell
psql "$env:DATABASE_URL" -f app/db/migrations/20260804_reservation_stability.sql
```

Enable the hold expiration worker in `.env` when the API server should expire
stale reservation holds automatically:

```env
ENABLE_HOLD_EXPIRATION_WORKER=true
HOLD_EXPIRATION_WORKER_INTERVAL_SECONDS=60
```

Frontend API mode:

```env
NUXT_PUBLIC_DATA_MODE=api
NUXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
NUXT_PUBLIC_ORGANIZATION_ID=<organization uuid>
```

## API

- `POST /api/v1/admin/organizations/{organization_id}/buildings`
- `GET /api/v1/admin/organizations/{organization_id}/buildings`
- `POST /api/v1/admin/organizations/{organization_id}/catalog/initial-setup`
- `POST /api/v1/admin/organizations/{organization_id}/buildings/{building_id}/room-types`
- `POST /api/v1/admin/organizations/{organization_id}/buildings/{building_id}/rooms`
- `GET /api/v1/public/availability`
- `POST /api/v1/public/reservation-requests`
- `GET /api/v1/admin/organizations/{organization_id}/reservation-requests`
- `POST /api/v1/admin/organizations/{organization_id}/reservations/expire-holds`
- `POST /api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/approve`
- `POST /api/v1/admin/organizations/{organization_id}/reservations/{reservation_id}/reject`
- `GET /api/v1/admin/organizations/{organization_id}/exceptions`
- `POST /api/v1/admin/organizations/{organization_id}/exceptions/refresh`
- `POST /api/v1/admin/organizations/{organization_id}/exceptions/{exception_id}/resolve`
