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
with `NUXT_PUBLIC_ORGANIZATION_ID=00000000-0000-0000-0000-000000000001`.
