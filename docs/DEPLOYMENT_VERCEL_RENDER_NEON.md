# Deployment: Vercel frontend + Render backend + Neon Postgres

This deployment path keeps the long-running FastAPI backend intact while using
free-friendly services for internal testing:

- `frontend`: Nuxt app on Vercel
- `backend`: FastAPI Docker web service on Render Free
- Database: Neon Free Postgres

Render Free web services can sleep when idle, so the first request after a quiet
period can be slow. That is acceptable for this internal test environment.

## Backend on Render

Use the root-level `render.yaml` Blueprint.

1. Create a Neon Postgres database.
2. Copy the Neon pooled or direct connection string.
3. In Render, create a new Blueprint from this repository.
4. Select the repo branch `main`.
5. Render will detect `render.yaml` and create `flexible-stay-api`.
6. When prompted for secret values, enter:

```env
DATABASE_URL=postgresql+psycopg://<neon-user>:<password>@<host>/<database>?sslmode=require
CORS_ORIGINS=["https://<vercel-project-domain>"]
```

Render generates `AUTH_JWT_SECRET` from the Blueprint. The API exposes:

```text
GET https://<render-service-domain>/health
GET https://<render-service-domain>/api/v1/auth/csrf
```

The Blueprint sets `AUTO_CREATE_TABLES=true` for internal testing so an empty
Neon database can initialize from the SQLAlchemy models. For a later production
environment, run migrations explicitly and set `AUTO_CREATE_TABLES=false`.

## Frontend on Vercel

Import the same GitHub repository into Vercel and configure:

- Root Directory: `frontend`
- Framework Preset: Nuxt.js
- Install Command: `pnpm install --frozen-lockfile`
- Build Command: `pnpm build`

Environment variables:

```env
NUXT_PUBLIC_AUTH_MODE=api
NUXT_PUBLIC_DATA_MODE=api
NUXT_PUBLIC_API_BASE_URL=https://<render-service-domain>/api/v1
NUXT_PUBLIC_ORGANIZATION_ID=00000000-0000-0000-0000-000000000001
```

After Vercel creates or changes the frontend domain, update the Render backend
`CORS_ORIGINS` value to include that exact origin and redeploy the backend.
