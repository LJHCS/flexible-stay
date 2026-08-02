# Flexible Stay 백엔드 인증·권한 개발 계획

> 문서 상태: 계정·포털 기준 반영 개발안
> 최종 개정일: 2026-08-01
> 상위 기준: [계정·포털·워크스페이스 아키텍처](IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md)

## 1. 결론

1차 백엔드는 **FastAPI 모듈러 모놀리스 + PostgreSQL + 자체 DB 이메일·비밀번호
계정 + 짧은 Access JWT + 회전형 Refresh Session**으로 구성한다.

여기서 로컬 회원가입과 로컬 로그인은 브라우저 `localStorage`에 계정과 비밀번호를
저장한다는 뜻이 아니다. Supabase Auth나 소셜 OAuth 없이 Flexible Stay 서버와
DB가 이메일·비밀번호 자격증명을 관리한다는 뜻이다.

사람의 계정은 `users`로 통합하고 세 제품 포털의 인증 문맥과 권한은 분리한다.

```text
CONSUMER    B2C 예약·개인 계정
OPERATOR    개인·회사 Workspace 운영자 SaaS
PLATFORM    Flexible Stay 내부 운영 도구
```

---

## 2. 현재 구현과 목표

| 구분 | 현재 구현 | 목표 |
|---|---|---|
| 프론트 | Nuxt 4 공개 웹과 `/admin/**` 운영 Mock | `/`, `/app/**`, `/ops/**` 포털 분리 |
| 로그인 | `/login`의 운영자 Mock 계정 1개 | Consumer 로컬 가입과 포털별 로그인 |
| 역할 | `AuthUser.role = manager | admin` | Workspace 역할과 Platform 역할 분리 |
| Route Guard | Client에서 로그인 여부만 확인 | UX Guard + 서버 API 권한 검사 |
| 세션 | Mock principal ID를 `localStorage`에 저장 | 서버 Access JWT + HttpOnly Refresh Cookie |
| 백엔드 | 없음 | FastAPI 모듈러 모놀리스 |
| DB | 없음 | PostgreSQL + SQLAlchemy + Alembic |

현재 `frontend/app/adapters/auth/fastapi-auth-contract.ts`는 경로와 타입 선언일 뿐
실행되는 API Client가 아니다. `frontend/app/plugins/01.auth-adapter.client.ts`는
항상 Mock Adapter를 설치한다. 실제 DB·API·JWT가 연결될 때까지 현재 인증을 운영
보안 경계로 사용하면 안 된다.

---

## 3. 제품 포털과 인증 문맥

### 3.1 Consumer

```text
/signup
→ 자체 이메일·비밀번호 계정 생성
→ Consumer 세션
→ 진행 중이던 예약 또는 /account/bookings
```

Consumer가 운영자 멤버십을 보유해도 B2C 로그인에서 자동으로 `/app`으로 보내지
않는다. 계정 메뉴에 운영 대시보드 전환 링크만 제공한다.
기존 Operator 계정이 Consumer 기능을 처음 사용하면 계정을 중복 생성하지 않고
필수 동의와 `customer_profiles`만 추가한다.

### 3.2 Operator

```text
/app/login 또는 /app/signup
→ 공통 User 인증
→ 활성 WorkspaceMembership 조회

0개   /app/onboarding
1개   /app/dashboard
2개+  /app/workspaces에서 선택 후 /app/dashboard
```

개인 집주인과 운영회사는 모두 공개 가입할 수 있다. 개인은 `PERSONAL`, 회사는
`BUSINESS` Workspace를 만들고 생성자는 `OWNER` 멤버십을 얻는다.

### 3.3 Platform

```text
/ops/login
→ 공통 User 인증
→ 활성 PlatformStaffRole과 MFA 확인
→ /ops/dashboard
```

Platform 직원은 공개 가입을 허용하지 않는다. 최초 `PLATFORM_SUPER_ADMIN`만 CLI
또는 별도 Bootstrap Command로 생성하고 이후에는 내부 초대 절차를 사용한다.

---

## 4. 권장 백엔드 구조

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
│       ├── consumers/
│       ├── workspaces/
│       │   ├── memberships/
│       │   ├── invitations/
│       │   └── authorization/
│       ├── subscriptions/
│       ├── entitlements/
│       ├── platform_ops/
│       └── property/
│           ├── buildings/
│           ├── room_types/
│           └── rooms/
├── alembic/versions/
└── tests/
    ├── unit/
    └── integration/
```

책임은 다음처럼 제한한다.

- Controller: HTTP 요청·응답, Cookie와 상태 코드
- Service: 가입·로그인·권한 비즈니스 규칙과 트랜잭션
- Repository: SQLAlchemy Query와 Workspace Scope
- Models: ORM 모델과 DB 제약
- Schemas: 요청·응답 DTO
- Dependencies: 현재 Principal, Portal, Workspace, Permission 검사

권장 Dependency 경계:

```text
CurrentPrincipal
CurrentPortalRealm
CurrentWorkspace
RequireWorkspacePermission
RequireEntitlement
RequirePlatformRole
```

다른 도메인은 JWT를 직접 해석하지 않고 검증된 Dependency 결과만 사용한다.

---

## 5. 인증·권한 DB

### 5.1 공통 Identity

| 테이블 | 핵심 필드 |
|---|---|
| `users` | `id`, `email_normalized UNIQUE`, `email_verified_at`, `display_name`, `status`, `last_login_at`, timestamps |
| `local_credentials` | `user_id PK/FK`, `password_hash`, `failed_attempts`, `locked_until`, `password_changed_at` |
| `customer_profiles` | `user_id PK/FK`, 연락처, 약관·마케팅 동의 정보 |

`users`에는 `role`, `is_admin`, `workspace_id`를 저장하지 않는다.

### 5.2 Workspace

기존 Notion 설계의 `Organization`은 이 계획에서 `Workspace`로 통합한다.
`organizations`와 `workspaces`를 별도 테이블로 동시에 만들지 않는다.

| 테이블 | 핵심 필드 |
|---|---|
| `workspaces` | `id`, `type`, `name`, `slug`, `status`, timestamps |
| `workspace_memberships` | `workspace_id`, `user_id`, `role`, `status`, `joined_at`, `UNIQUE(workspace_id, user_id)` |
| `workspace_invitations` | `workspace_id`, `email_normalized`, `role`, `token_hash`, `expires_at`, `accepted_at` |
| `workspace_billing_profiles` | `workspace_id`, `legal_type`, 사업자·정산 필드 |
| `workspace_subscriptions` | `workspace_id`, `plan_code`, `status`, 기간, 외부 결제 참조 |
| `workspace_entitlements` | `workspace_id`, `feature_code`, `status`, 한도, 유효기간 |

```text
workspaces.type:
PERSONAL | BUSINESS

workspace_memberships.role:
OWNER | ADMIN | MANAGER | STAFF | VIEWER
```

`PERSONAL | BUSINESS`는 권한이 아니라 Onboarding·과금·검증에 사용되는 Workspace
유형이다. 개인 Workspace도 관리인을 초대할 수 있다.
`OWNER`는 Workspace 소유권을 뜻하며 법적 부동산 소유자를 의미하는 필드가 아니다.

### 5.3 Platform

| 테이블 | 핵심 필드 |
|---|---|
| `platform_staff_roles` | `user_id`, `role`, `status`, timestamps |
| `listing_publish_reviews` | `workspace_id`, 대상 숙소, `status`, reviewer, reason, timestamps |

```text
platform_staff_roles.role:
PLATFORM_SUPER_ADMIN | PLATFORM_OPERATIONS | PLATFORM_REVIEWER | PLATFORM_SUPPORT
```

Workspace `OWNER`와 Platform `SUPER_ADMIN`은 다른 권한이다.

### 5.4 Session

| 테이블 | 핵심 필드 |
|---|---|
| `auth_refresh_sessions` | `id`, `family_id`, `user_id`, `realm`, `workspace_id nullable`, `token_hash`, `expires_at`, `revoked_at`, `replaced_by_id`, `last_used_at` |

`realm`은 `CONSUMER | OPERATOR | PLATFORM`이다. Workspace를 바꿀 때는 기존
Membership을 서버에서 다시 확인하고 Operator Access Session을 재발급한다.

---

## 6. 비밀번호와 로그인 보안

- 이메일은 trim·소문자 정규화 후 DB Unique Constraint로 중복을 막는다.
- 회원가입 완료 전 이메일 소유 확인을 수행한다.
- 비밀번호는 `pwdlib[argon2]`의 Argon2id 해시만 저장한다.
- 없는 사용자도 Dummy Argon2 검증을 수행한다.
- 틀린 비밀번호, 없는 계정, 비활성 계정은 같은 `401` 메시지를 반환한다.
- 로그인 Rate Limit과 실패 잠금을 적용한다.
- 비밀번호 원문, Access Token, Refresh Token을 `localStorage`에 저장하지 않는다.
- 계정 비활성화·비밀번호 변경·Platform 권한 회수 시 관련 Session을 폐기한다.

참고:

- [FastAPI JWT 가이드](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/)
- [OWASP 비밀번호 저장 기준](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

---

## 7. Access JWT와 Refresh Session

### 7.1 기본 정책

- Access JWT: 15분
- Consumer Refresh Session: 제품 정책에 따라 장기 유지 가능
- Operator Refresh Session: 기본 8~12시간 또는 명시적 Remember Me 정책
- Platform Refresh Session: 짧은 수명, MFA와 재인증 적용
- Refresh Token: 고강도 난수의 Opaque Token
- Refresh Cookie: HttpOnly, Secure, 적절한 SameSite
- Refresh 시 Token Rotation
- 이전 Refresh Token 재사용 감지 시 같은 Session Family 전체 폐기
- Cookie 기반 Endpoint는 CSRF 방어 적용

### 7.2 Claim 최소안

```text
sub, sid, portal, typ, iss, aud, iat, nbf, exp, jti
```

선택한 `workspace_id`를 Claim에 포함할 수 있지만 서버의 활성 Membership 조회와
리소스 소유권 검사를 대체할 수 없다. 서버는 알고리즘, issuer, audience, token
type을 고정 검증한다.

[JWT 보안 권고 RFC 8725](https://datatracker.ietf.org/doc/html/rfc8725)

### 7.3 포털 분리

- Consumer 로그인 Redirect는 `/account/**`, `/book/**`, `/booking/**`만 허용한다.
- Operator 로그인 Redirect는 `/app/**`만 허용한다.
- Platform 로그인 Redirect는 `/ops/**`만 허용한다.
- 장기적으로 포털별 Refresh Cookie 이름과 JWT audience를 분리한다.
- 한 포털 로그아웃은 기본적으로 해당 포털 Session만 폐기한다.

---

## 8. API 계약 초안

### 8.1 Consumer Auth

```text
POST /api/v1/auth/consumer/register
POST /api/v1/auth/consumer/login
POST /api/v1/auth/consumer/refresh
POST /api/v1/auth/consumer/logout
GET  /api/v1/auth/consumer/me
```

### 8.2 Operator Auth

```text
POST /api/v1/auth/operator/register
POST /api/v1/auth/operator/login
POST /api/v1/auth/operator/refresh
POST /api/v1/auth/operator/logout
GET  /api/v1/auth/operator/me
```

두 Controller는 이메일 정규화, 비밀번호 검증, 실패 잠금, Refresh 회전 같은 Identity
서비스를 공유한다. 요청 Body의 `role`, `is_admin`, `workspace_id`를 신뢰해 권한을
발급하지 않는다.

### 8.3 Workspace

```text
GET  /api/v1/workspaces
POST /api/v1/workspaces
GET  /api/v1/workspaces/{workspace_id}
POST /api/v1/workspaces/{workspace_id}/invitations
POST /api/v1/workspace-invitations/{token}/accept
```

운영 리소스는 Workspace 문맥을 명시한다.

```text
/api/v1/workspaces/{workspace_id}/buildings
/api/v1/workspaces/{workspace_id}/reservations
/api/v1/workspaces/{workspace_id}/rooms
```

### 8.4 Platform

```text
POST /api/v1/auth/platform/login
POST /api/v1/auth/platform/refresh
POST /api/v1/auth/platform/logout
GET  /api/v1/auth/platform/me

/api/v1/ops/workspaces/**
/api/v1/ops/publish-reviews/**
```

Platform 회원가입 API는 제공하지 않는다.

---

## 9. 서버 권한 검사

### 9.1 Operator API

```text
유효한 OPERATOR 세션
→ 활성 User
→ 활성 Workspace
→ 활성 WorkspaceMembership
→ 필요한 Permission
→ 필요한 Entitlement
→ 대상 리소스의 workspace_id 일치
```

Workspace ID는 요청값만 신뢰하지 않는다. Repository Query에 현재 Workspace 조건을
함께 적용한다.

```sql
SELECT ...
FROM reservations
WHERE id = :reservation_id
  AND workspace_id = :current_workspace_id;
```

### 9.2 Consumer API

- 현재 User와 `reservation.consumer_user_id`를 비교한다.
- `consumer_user_id`가 없는 비회원·수기·외부 예약은 임의로 회원에게 노출하지 않는다.
- 공개 Token 접근은 수명, Entropy, 응답 필드를 제한한다.

### 9.3 Platform API

- `PLATFORM` Realm과 활성 `platform_staff_roles`를 모두 확인한다.
- Workspace `OWNER | ADMIN`을 Platform 권한으로 인정하지 않는다.
- 고객 데이터 조회, 공개 승인, 지원 목적 대리 작업을 감사 로그에 기록한다.

---

## 10. Property와 Reservation의 Workspace 계약

```text
room_types:
UNIQUE (workspace_id, building_id, name)

rooms:
UNIQUE (workspace_id, building_id, room_number)
```

- Building, RoomType, Room, RatePlan, Reservation은 Workspace에 귀속한다.
- 선택한 RoomType과 Room이 같은 Workspace와 Building에 속하는지 DB 제약과
  Service에서 모두 확인한다.
- `room_number`는 `101`, `B01`, `1001-A`를 지원하도록 문자열로 저장한다.
- Workspace 문맥은 서버가 Membership을 검증한 URL/Session Context에서 결정한다.
- 요청 Body의 Workspace ID가 권한의 진실의 원천이 되어서는 안 된다.

대시보드 단독 판매를 위해 Reservation은 다음을 지원한다.

```text
source:
FLEXIBLE_STAY_MARKETPLACE | DIRECT | MANUAL | CSV | API | CHANNEL_MANAGER

consumer_user_id: nullable
reservation_guest/contact snapshot: required
```

---

## 11. 구현 순서

1. **기반**
   - FastAPI, PostgreSQL, SQLAlchemy, Alembic, 테스트 DB
   - UUID, UTC `TIMESTAMPTZ`, 오류 포맷, API Prefix 확정

2. **공통 Identity와 Consumer 가입**
   - `users`, `local_credentials`, `customer_profiles`
   - Argon2id, Consumer Register/Login/Me

3. **세션 보안**
   - Access JWT, Refresh Rotation, Logout, CSRF, Rate Limit
   - Portal Realm과 Redirect Allowlist

4. **Workspace**
   - `workspaces`, `workspace_memberships`, Invitations
   - PERSONAL/BUSINESS Onboarding
   - 단일·다중 Workspace 선택

5. **Operator 전환**
   - 현재 운영자 로그인을 `/app/login`으로 이전
   - `/admin/**`를 `/app/**`로 이전하고 호환 Redirect
   - Workspace별 Role과 데이터 격리

6. **Subscription과 Entitlement**
   - 초기에는 수동 부여 가능
   - 이후 Billing Webhook과 동기화

7. **Platform Ops**
   - 최초 Platform 관리자 Bootstrap
   - Platform 로그인, MFA, 공개 검토, 감사 로그

8. **통합 테스트와 운영 전환**
   - Mock Adapter 제거 또는 명시적 Demo Mode로 격리
   - 실제 PostgreSQL 기반 통합 테스트

전체 계정·Workspace·포털 전환 일정과 순수 로그인 API 구현 일정을 같은 것으로
간주하지 않는다. 작업 추정은 각 Phase의 스키마와 UI 범위를 확정한 뒤 산정한다.

---

## 12. 필수 테스트

### 인증

- Consumer와 Operator 정상·오류 로그인
- 이메일 미인증 계정의 접근 차단과 인증 완료 후 활성화
- 없는 사용자·비활성 사용자·잘못된 비밀번호의 동일한 실패 응답
- 만료·변조·잘못된 issuer/audience/portal Token
- Refresh 재사용 탐지와 Session Family 폐기
- 로그아웃·비밀번호 변경·계정 정지 후 재사용 차단
- 외부 URL과 다른 Portal로의 Open Redirect 차단

### Workspace

- 멤버십 0개·1개·복수 개 로그인 분기
- PERSONAL과 BUSINESS Workspace 생성
- 초대 수락과 중복 Membership 방지
- Workspace A 사용자의 Workspace B 데이터 접근 차단
- 역할 회수·멤버십 정지 즉시 반영
- `OWNER`여도 Entitlement가 없으면 유료 기능 차단

### Portal

- Consumer 로그인 후 운영자라는 이유로 `/app`에 자동 이동하지 않음
- Workspace 관리자가 `/ops/**`에 접근하지 못함
- Platform 직원 권한별 승인·지원 작업 제한
- 현재 Portal 로그아웃의 Session 범위 확인

### 상품과 공개

- 대시보드 사용 권한과 B2C 공개 승인의 독립성
- 승인되지 않은 숙소가 Public API에 노출되지 않음
- `consumer_user_id`가 없는 수기·외부 예약 생성
- Subscription 종료 후 Entitlement 회수와 데이터 보존

---

## 13. 관련 자료

- [계정·포털·워크스페이스 아키텍처](IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md)
- [Co-living MVP 제품·프론트·예약 아키텍처](CO_LIVING_MVP_PRODUCT_ARCHITECTURE.md)
- [FastAPI 다중 파일 구조](https://fastapi.tiangolo.com/tutorial/bigger-applications/)
- [SQLAlchemy 세션 원칙](https://docs.sqlalchemy.org/en/20/orm/session_basics.html)
- [OWASP 비밀번호 저장 기준](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
