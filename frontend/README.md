# Flexible Stay Frontend

Nuxt 4 + TypeScript로 만든 Flexible Stay 프론트엔드 프로토타입입니다.

- 실제 DB/API 연결 없음
- 실제 JWT 생성·서명 없음
- 공개 탐색·견적·예약은 Mock 데이터로 동작
- 관리자 로그인은 `MockAuthAdapter` 사용
- FastAPI 연동을 위한 인증 타입·경로 계약만 정의

## 실행

```bash
cd /Users/igeonho/Desktop/flexible-stay/frontend
pnpm install
pnpm dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

관리자 데모 계정:

```text
manager@flexiblestay.co.kr
demo1234
```

## 주요 경로

- `/` 공개 홈
- `/stays` 공간 검색
- `/login` 운영자 Mock 로그인
- `/admin/dashboard` 관리자 대시보드
- `/admin/room-types/room-standard-seongsu` 객실 타입 빌더

## 인증 경계

현재 Mock 어댑터는 JWT를 만들지 않습니다. access token 역할의 opaque 값은
클라이언트 어댑터 메모리에만 두고, localStorage에는 데모 principal ID만
저장합니다.

향후 FastAPI가 준비되면 `AuthAdapter` 계약을 구현한 실제 어댑터를 추가합니다.
서버는 `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`,
`POST /api/v1/auth/logout`, `GET /api/v1/auth/me`를 제공하고, JWT 서명은
서버에서만 수행해야 합니다.

## 검증

```bash
pnpm test
pnpm typecheck
pnpm build
```
