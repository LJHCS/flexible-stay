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
cd backend
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

The example connects to the Compose PostgreSQL through host port `5433`. Set
`DATABASE_URL` to the existing PostgreSQL database when running against another
instance.

Apply the PostgreSQL stability migration before using the new reservation flow
against an existing database:

```powershell
psql "$env:DATABASE_URL" -f app/db/migrations/20260804_reservation_stability.sql
```

Apply the identity migration before enabling API authentication:

```powershell
psql "$env:DATABASE_URL" -f app/db/migrations/20260806_auth_identity.sql
```

For the explicitly opted-in local `admin` / `admin` account, configure
`APP_ENV=development` and `ALLOW_ADMIN_AUTH_BOOTSTRAP=true`, then run:

```powershell
python -m app.scripts.bootstrap_admin_auth --reset-password
```

The account stores `admin@flexiblestay.local` as its real email and treats
`admin` only as a development login alias. It owns workspace
`00000000-0000-0000-0000-000000000001`. Platform `SUPER_ADMIN` is separate and
requires either `ADMIN_AUTH_PLATFORM_SUPER_ADMIN=true` or the command's
`--platform-super-admin` flag. Production startup rejects the development JWT
secret, insecure auth cookies, and any enabled `admin/admin` bootstrap setting.

All `/admin/organizations/{organization_id}/**` routes validate the operator
JWT, active workspace, and active membership before querying tenant data.
Catalog writes require `OWNER`, `ADMIN`, or `MANAGER`; reservation and exception
operations additionally allow `STAFF`. Audit actor IDs always come from the JWT,
not from request bodies.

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

- `GET /api/v1/auth/csrf`
- `POST /api/v1/auth/signup`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`
- `POST /api/v1/admin/organizations/{organization_id}/buildings`
- `GET /api/v1/admin/organizations/{organization_id}/buildings`
- `POST /api/v1/admin/organizations/{organization_id}/catalog/initial-setup`
- `GET /api/v1/admin/organizations/{organization_id}/dashboard/overview`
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
