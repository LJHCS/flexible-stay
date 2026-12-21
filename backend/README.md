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

## Operator records

Apply the PostgreSQL migration before enabling the operations endpoints.

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f app/db/migrations/20261217_operations.sql
```

Use GET `/api/v1/admin/organizations/{organization_id}/operations` with an optional
`buildingId` UUID to load tasks, conversations, charges and settlements. Creation
requires a real building ID even in the all-properties view. The server derives
the building name and generates IDs and timestamps.

| Relative path | Method | Purpose |
| --- | --- | --- |
| /tasks | POST | Create a task, optionally linking conversationId |
| /tasks/{id} | PATCH | Change status, assignee, priority or dueDate |
| /tasks/{id}/notes | POST | Append text |
| /conversations | POST | Start a conversation with initial inbound text |
| /conversations/{id} | PATCH | Update flags, assignee or reservationId |
| /conversations/{id}/messages | POST | Record text with direction in, out or note |
| /charges | POST | Create rent or deposit charge |
| /charges/{id}/payments | POST | Record amount in whole won and optional note |
| /settlements | POST | Create settlement or expense in review |
| /settlements/{id} | PATCH | Edit note or advance to approved and then paid |

These endpoints record activity only. They do not deliver messages or move funds.
Reload after a 409 conflict before deciding whether to resubmit.

## Cash dashboard and bank statements

Deploy the API before the frontend. The finance features reuse the operation_record,
payment and reservation_charge tables. The operations migration above is required
for databases that predate those tables. Install the Python dependencies in
pyproject.toml when rebuilding the API.

The receivables view lists manual entries together with confirmed, checked-in and
checked-out KRW reservation bills. When a reservation total includes a deposit,
payments cover lodging first and the remaining amount counts towards the deposit.
Cancelled reservations with previous payments remain visible for review. A monthly
schedule creates all installments immediately, up to 12 per submission. Missing
days roll to the end of the month.

Workspace owners, administrators and managers can import a CSV or the first sheet
of an XLSX file under Operations Home. Use the supplied bank-template.csv header
and integer KRW values. Use a stable, unique alias per account, one property per
account, and a bank reference whenever possible. Without a reference, duplicate
detection uses date and time, counterparty, signed amount and balance. Never submit
account credentials. Only submit transactions the workspace is allowed to store.

The account balance uses the latest imported entry per alias. It remains unknown
when that entry lacks a balance or the last timestamp is ambiguous. No live banking
connection or money transfer is performed. An operator must confirm every receipt.
Mark previously recorded receipts as reviewed without applying them again. Outgoing
bank entries require separate expense or settlement records. The dashboard uses
Seoul payment dates and excludes undated historical entries from monthly totals.
