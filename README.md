# flexible-stay

Co-living operator frontend and backend repository.

## Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- Backend health: http://localhost:8000/health

The compose stack runs Postgres, FastAPI, and Nuxt. The frontend uses API mode
and waits for the identity migration and development administrator bootstrap to
finish before it starts.

- Operator login: http://localhost:3000/app/login
- Development credential: `admin` / `admin`
- Admin workspace ID: `00000000-0000-0000-0000-000000000001`
- PostgreSQL from the host: `127.0.0.1:5433`

Port `5433` avoids a collision with a locally installed PostgreSQL on `5432`.
Override it with `POSTGRES_HOST_PORT` when needed. The `admin/admin` alias is a
development-only application account, not a PostgreSQL role. It receives the
workspace `OWNER` role; platform `SUPER_ADMIN` is intentionally not granted.
