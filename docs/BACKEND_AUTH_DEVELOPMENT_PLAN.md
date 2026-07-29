🧭 [기본 모드] 결론부터 말하면, 1차는 **FastAPI 모듈러 모놀리스 + 자체 DB 계정 + Access JWT**로 시작하는 것이 좋습니다. 여기서 “로컬 로그인”은 localhost 전용이 아니라, Supabase·OAuth 없이 자체 DB의 이메일/비밀번호로 인증한다는 뜻으로 해석했습니다.

## Notion 확인 결과

[재설계 DB](https://app.notion.com/p/398e08a9c1a280ad8b24fdbf3324928f)에는 건물·룸타입·실호실 구조는 있지만 사용자·관리자·인증 세션 설계가 빠져 있습니다. 상위 [DB설계](https://app.notion.com/p/396e08a9c1a2800b9c1bd2828d951431)는 `Organization`, `OrganizationMember`를 유지한다고 명시하고 있습니다.

또한 기존 [기술 스펙](https://app.notion.com/p/3a3e08a9c1a280128895c99fdcfd04c1)은 NestJS·Prisma·Supabase Auth 기준입니다. 따라서 이번 요청을 최신 결정으로 보고, 개발 시작 전에 다음 내용을 ADR 또는 Notion 기술 스펙에 반영해야 합니다.

- Backend: Python 3.13 + FastAPI
- ORM: SQLAlchemy 2.0 stable
- Migration: Alembic
- Auth 1차: 자체 DB 계정 + JWT
- DB: PostgreSQL 17 유지
- Supabase Auth: 1차 범위 제외

현재 저장소는 [README.md](./README.md) 외에는 코드가 없는 초기 상태라 구조를 새로 잡아도 충돌은 없습니다.

## 권장 백엔드 구조

```text
backend/
├── pyproject.toml
├── alembic.ini
├── .env.example
├── app/
│   ├── main.py
│   ├── api/v1/router.py
│   ├── core/
│   │   ├── config.py
│   │   ├── security.py
│   │   ├── exceptions.py
│   │   └── logging.py
│   ├── db/
│   │   ├── base.py
│   │   ├── session.py
│   │   └── models.py
│   └── domains/
│       ├── identity/
│       │   ├── controller.py
│       │   ├── service.py
│       │   ├── repository.py
│       │   ├── models.py
│       │   ├── schemas.py
│       │   └── dependencies.py
│       ├── organizations/
│       └── property/
│           ├── room_types/
│           └── rooms/
├── alembic/versions/
└── tests/
    ├── unit/
    └── integration/
```

FastAPI의 `APIRouter`를 `controller.py`에서 사용하면 됩니다. 공식 문서도 큰 애플리케이션을 라우터별 파일로 분리하는 구성을 지원합니다. [FastAPI 다중 파일 구조](https://fastapi.tiangolo.com/tutorial/bigger-applications/)

책임은 명확히 제한합니다.

- Controller: HTTP 요청·응답과 상태 코드
- Service: 로그인 및 권한 비즈니스 규칙, 트랜잭션
- Repository: SQLAlchemy 쿼리
- Models: ORM 모델
- Schemas: 요청·응답 DTO
- Dependencies: `CurrentPrincipal`, 역할 검사

`AsyncSession`은 요청마다 하나씩 만들고 서비스가 트랜잭션 경계를 관리합니다. [SQLAlchemy 세션 원칙](https://docs.sqlalchemy.org/en/20/orm/session_basics.html)

## 로그인 DB 권장안

`admin_accounts` 하나로 시작하기보다 향후 입주자·직원 계정을 고려해 공통 `users` 구조를 권장합니다.

| 테이블 | 핵심 필드 |
|---|---|
| `organizations` | `id`, `name`, `slug`, `status`, timestamps |
| `users` | `id`, `email_normalized UNIQUE`, `display_name`, `status`, `last_login_at` |
| `local_credentials` | `user_id PK/FK`, `password_hash`, `failed_attempts`, `locked_until`, `password_changed_at` |
| `organization_members` | `organization_id`, `user_id`, `role`, `status`, `UNIQUE(org_id, user_id)` |
| `auth_refresh_sessions` | `id`, `family_id`, `user_id`, `organization_id`, `token_hash`, `expires_at`, `revoked_at`, `replaced_by_id`, `last_used_at` |

중요한 원칙은 다음과 같습니다.

- 역할은 `users`가 아니라 `organization_members`에 저장합니다.
- 이메일은 trim·소문자 정규화 후 DB에서 유일성을 보장합니다.
- 비밀번호는 `pwdlib[argon2]`의 Argon2id 해시만 저장합니다. [FastAPI JWT 가이드](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/), [OWASP 비밀번호 저장 기준](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- 관리자 공개 회원가입 API는 만들지 않습니다.
- 최초 관리자는 `python -m app.commands.create_admin` 같은 CLI로 생성합니다.
- 계정 삭제보다는 `DISABLED` 상태 전환을 사용합니다.

## JWT와 로그인 흐름

Access Token만 JWT로 하고 Refresh Token은 고강도 난수의 불투명 토큰으로 관리하는 방식을 추천합니다.

- Access JWT: 15분
- Refresh Session: 관리자 시스템 기준 8~12시간
- Refresh Token: HttpOnly·Secure·SameSite 쿠키
- 로컬 HTTP 환경에서만 `Secure=false`
- 브라우저 `localStorage`에는 토큰을 저장하지 않음
- Refresh 시 토큰 회전, 이전 토큰 재사용 시 같은 세션 묶음 전체 폐기

JWT에는 다음만 포함합니다.

```text
sub, org_id, sid, typ, iss, aud, iat, nbf, exp, jti
```

서버는 알고리즘·issuer·audience·token type을 고정 검증해야 합니다. [JWT 보안 권고 RFC 8725](https://datatracker.ietf.org/doc/html/rfc8725)

API는 다음 네 개면 1차 로그인이 완성됩니다.

```text
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

Nuxt 전용 API라면 로그인 요청은 JSON으로 통일하는 것이 편합니다. Swagger OAuth2의 자동 로그인 기능이 꼭 필요할 때만 form 방식으로 변경하고, JSON과 form을 중복 구현하지 않는 편이 좋습니다.

없는 사용자도 dummy Argon2 해시 검증을 수행하고, 틀린 비밀번호·없는 계정·비활성 계정은 모두 동일한 `401` 메시지를 반환해야 합니다.

## 구현 순서

1. **공통 결정 고정**
   - UUID, UTC `TIMESTAMPTZ`, API prefix, 오류 포맷, 역할 이름 확정
   - FastAPI 전환 ADR 작성

2. **기반 PR**
   - FastAPI 골격, 설정, PostgreSQL, SQLAlchemy, Alembic
   - Docker Compose와 테스트 DB
   - 빈 DB에서 `alembic upgrade head` 검증

3. **인증 DB**
   - 5개 테이블 마이그레이션
   - 최초 관리자 생성 CLI
   - Argon2 비밀번호 처리

4. **로그인 핵심**
   - 로그인, Access JWT, `/me`
   - 활성 사용자와 조직 멤버십 확인
   - `CurrentPrincipal` dependency 고정

5. **세션 보안**
   - Refresh rotation, logout, 세션 폐기
   - 로그인 실패 잠금과 구조화 보안 로그

6. **테스트**
   - 정상·오류 로그인
   - 만료·변조·잘못된 issuer/audience 토큰
   - Refresh 재사용, logout 후 재사용
   - 비활성 사용자·조직 멤버십
   - 타 조직 데이터 접근 차단
   - 실제 PostgreSQL 기반 통합 테스트

로그인 1차 완성까지 한 명 기준 약 4~5 개발일이 현실적입니다.

## 이후 룸타입·실호실 작업

Notion 설계에 다음 제약을 추가하는 것이 좋습니다.

```text
room_types:
UNIQUE (organization_id, building_id, name)

rooms:
UNIQUE (organization_id, building_id, room_number)
```

- `room_number`는 `101`, `B01`, `1001-A`를 지원하도록 문자열로 저장합니다.
- `organization_id`는 요청 body가 아니라 JWT의 `CurrentPrincipal`에서 가져옵니다.
- 선택한 룸타입이 동일한 조직·건물에 속하는지 DB 제약과 서비스에서 모두 검사합니다.
- `floor` 숫자 컬럼을 쓸지 별도 `floors` 테이블을 쓸지는 룸 작업 전에 확정해야 합니다.

## 두 명 개발 분담

- 본인: `identity/auth` → `room_types` → `rooms`
- 다른 개발자: `organizations/buildings` 또는 자신의 업무 도메인
- 첫 기반 PR이 병합된 뒤 병렬 개발
- 다른 도메인은 JWT를 직접 해석하지 않고 `CurrentPrincipal`만 사용
- Alembic 통합 담당자를 한 명 정해 migration 다중 head를 방지

추천 PR 순서는 `기반 및 인증 DB` → `로그인/JWT` → `Refresh/Logout/보안` → `RoomType` → `Room`입니다.
