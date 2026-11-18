# Flexible Stay 계정·포털·워크스페이스 아키텍처

> 문서 상태: Accepted — 계정·포털·권한의 기준 문서
> 작성일: 2026-08-01
> 적용 범위: B2C 예약 웹, 개인·회사 운영자 앱, Flexible Stay 내부 운영 도구
> 구현 상태: 프론트 적용 완료 — Consumer·Operator·Ops 포털이 Mock Adapter로 동작

계정, 로그인, 포털, 워크스페이스, 역할, 상품 사용권에 관해 다른 문서와 충돌하면
이 문서를 우선한다. 기존 문서의 `/admin/**` 표기는 구현 경과를 설명하는 경우를
제외하고 목표 Route인 `/app/**`로 해석한다.

2026-11-18 개정한 운영자 메뉴와 화면별 책임은
[운영자 메뉴 구조와 화면별 역할](OPERATOR_INFORMATION_ARCHITECTURE.md)을 따른다.
메뉴 그룹 변경은 이 문서의 포털·테넌트·권한 경계를 바꾸지 않는다. 실제 Workspace
경로는 `/app/w/:workspaceSlug/**`이며 [라우트 정의](../frontend/app/routes/operator-routes.ts)를 기준으로 한다.

---

## 1. 결론

Flexible Stay는 장기적으로 다음 세 제품 영역을 지원한다.

1. 공간을 탐색하고 예약하는 **B2C 예약 서비스**
2. 개인 집주인과 회사 운영사가 객실·예약·건물을 관리하는 **운영자 SaaS**
3. Flexible Stay 직원이 고객사·검수·서비스 정책을 관리하는 **플랫폼 내부 운영 도구**

세 영역은 사용자 경험, 세션 문맥, 권한과 데이터 접근 경계를 분리한다. 다만 사람의
신원을 나타내는 계정과 이메일·비밀번호 자격증명은 공통으로 관리한다.

```text
공통 계정과 인증 기반
├─ B2C 예약 서비스          www.flexiblestay.com
├─ 개인·회사 운영자 SaaS    app.flexiblestay.com
└─ 플랫폼 내부 운영 도구    ops.flexiblestay.com
```

MVP에서는 하나의 Nuxt 프로젝트와 하나의 FastAPI 모듈러 모놀리스로 시작해도 된다.
대신 Route, Layout, 인증 문맥, API, 도메인 모듈은 처음부터 세 영역으로 나눈다.

---

## 2. 확정된 제품 원칙

### 2.1 계정과 제품 권한은 다르다

- `users`는 사람의 공통 신원이며 전역 `role`을 갖지 않는다.
- 개인회원 기능은 `customer_profiles`와 예약 소유권으로 판단한다.
- 운영자 기능은 현재 선택한 `workspace`의 멤버십으로 판단한다.
- Flexible Stay 내부 권한은 운영자 권한과 분리된 `platform_staff_roles`로 판단한다.
- 한 사람은 예약자이면서 개인 집주인일 수 있고, 여러 운영회사의 직원일 수도 있다.

### 2.2 운영자 앱은 회사 전용이 아니다

운영자 앱은 B2B 전용 관리 페이지가 아니다. 다음 두 고객 유형이 같은 제품을 사용한다.

| 워크스페이스 유형 | 사용자 | 기본 사용 형태 |
|---|---|---|
| `PERSONAL` | 개인 집주인, 1인 운영자 | 소유자가 직접 건물·객실·예약 관리 |
| `BUSINESS` | 운영회사, 숙박업체 | 대표가 직원을 초대하여 함께 운영 |

제품 화면에서는 개인과 회사를 모두 포괄하도록 `조직`보다 `운영 공간` 또는
`워크스페이스`라는 용어를 사용한다.

### 2.3 역할, 상품 사용권, 공개 승인은 분리한다

| 개념 | 답하는 질문 | 예시 |
|---|---|---|
| 역할(Role) | 이 사람이 워크스페이스 안에서 무엇을 할 수 있는가? | `OWNER`, `ADMIN`, `MANAGER` |
| 상품 사용권(Entitlement) | 이 워크스페이스가 어떤 기능을 구매했는가? | `DASHBOARD_CORE`, `ADVANCED_ANALYTICS` |
| 공개 승인(Publish approval) | 이 숙소를 B2C 예약 서비스에 노출해도 되는가? | `DRAFT`, `IN_REVIEW`, `APPROVED` |
| 데이터 소유권 | 이 데이터가 현재 워크스페이스 소유인가? | `building.workspace_id` 일치 |

`OWNER`이더라도 구매하지 않은 기능은 사용할 수 없다. 반대로 유료 기능을 구매한
워크스페이스라도 해당 기능을 실행할 역할이 없는 멤버는 사용할 수 없다.

### 2.4 로그인 목적은 역할이 아니라 진입한 제품으로 결정한다

운영자 권한이 있는 사용자가 B2C 메인에서 로그인했다고 해서 운영 대시보드로 자동
이동시키지 않는다. 개인 예약을 하려는 상황일 수 있기 때문이다.

```text
B2C에서 로그인 시작
→ 예약 또는 개인 마이페이지로 이동

운영자 앱에서 로그인 시작
→ 워크스페이스 확인
→ 운영 대시보드로 이동
```

### 2.5 B2C, B2B, B2B2C는 상품 분류다

| 상품 관계 | Flexible Stay에서의 의미 | 가능한 수익 모델 |
|---|---|---|
| B2C | 예약자가 공간을 탐색·예약 | 예약 수수료·서비스 수수료 |
| 개인 운영자 SaaS | 개인 집주인이 운영 앱을 구독 | 개인용 월 구독·기능 과금 |
| B2B SaaS | 회사 운영사가 운영 앱을 구독 | 조직·좌석·기능 기반 구독 |
| B2B2C | 운영자의 숙소를 Flexible Stay 예약자에게 연결 | SaaS 구독 + 예약 수수료 |

이 분류를 `users.role`에 저장하지 않는다. 기술 권한은 동일한
`User + Workspace + Membership + Entitlement` 모델로 처리한다.

---

## 3. 용어

| 용어 | 정의 |
|---|---|
| Visitor | 로그인하지 않고 공개 숙소를 탐색하는 사용자 |
| Consumer | 회원가입 후 자신의 예약을 관리하는 개인회원 |
| Operator | 개인 또는 회사 워크스페이스에서 숙소를 운영하는 사용자 |
| Workspace | 개인 집주인 또는 운영회사의 데이터·권한·과금 경계 |
| WorkspaceMember | 사용자와 워크스페이스의 소속 관계 및 역할 |
| PlatformStaff | Flexible Stay 내부 운영자. 고객사 `ADMIN`과 별개 |
| Entitlement | 구독 상품에 따라 워크스페이스에 부여되는 기능 사용권 |
| PublishApproval | 숙소를 Flexible Stay B2C 채널에 공개하기 위한 검수 상태 |
| PortalRealm | `CONSUMER`, `OPERATOR`, `PLATFORM` 세션이 사용되는 제품 문맥 |

`Guest`는 로그인 역할 이름으로 사용하지 않는다. 예약 당시 투숙자·연락처 스냅샷과
혼동되기 때문이다. 개인회원은 `Consumer`, 예약자 데이터는 `ReservationGuest`로
구분한다.

---

## 4. 포털과 Route 경계

### 4.1 현재 MVP 목표 Route

초기에는 같은 도메인과 Nuxt 앱 안에서 경로로 분리한다.

```text
/
├─ /stays
├─ /book
├─ /login
├─ /signup
├─ /account
│  └─ /bookings
│
├─ /host
│
├─ /app
│  ├─ /login
│  ├─ /signup
│  ├─ /onboarding
│  ├─ /workspaces
│  └─ /w/:workspaceSlug
│     ├─ /dashboard
│     ├─ /reservations
│     ├─ /rooms
│     ├─ /buildings
│     ├─ /room-types
│     ├─ /listings
│     ├─ /members
│     ├─ /settings
│     └─ /billing
│
└─ /ops
   ├─ /login
   ├─ /dashboard
   ├─ /workspaces
   ├─ /users
   └─ /listing-reviews
```

| 영역 | 기본 Layout | 접근 조건 |
|---|---|---|
| 공개 예약 서비스 | `default` | 공개 |
| 개인 마이페이지 | `default` | 활성 Consumer 세션 |
| 운영자 앱 | `operator` | 활성 Operator 세션과 Workspace 문맥 |
| 내부 운영 도구 | `ops` | 활성 Platform 세션과 내부 직원 권한 |

### 4.2 현재 구현과 목표 Route의 관계

운영자 기능은 `frontend/app/pages/app/w/[workspaceSlug]/**`로 이동했다. 기존
`frontend/app/pages/admin/**`에는 북마크 호환용 리다이렉트 두 개만 남긴다.

| 현재 구현 | 목표 Route | 비고 |
|---|---|---|
| `/login` 운영자 Mock 로그인 | `/app/login` | `/login`은 Consumer 로그인으로 전환 |
| `/admin/dashboard` | `/app/w/:workspaceSlug/dashboard` | 기존 URL은 Redirect |
| `/admin/reservations` | `/app/w/:workspaceSlug/reservations` | 기능 유지·Feature로 이동 |
| `/admin/rooms` | `/app/w/:workspaceSlug/rooms` | 기능 유지·Feature로 이동 |
| `/admin/buildings` | `/app/w/:workspaceSlug/buildings` | 기능 유지·Feature로 이동 |
| `/admin/room-types/**` | `/app/w/:workspaceSlug/room-types/**` | 기능 유지·Feature로 이동 |

`/admin`을 Flexible Stay 내부 운영 도구로 재사용하지 않는다. 기존 링크와 의미가
섞일 수 있으므로 내부 운영 도구는 `/ops`를 사용한다.

### 4.3 장기 배포 경계

운영자 SaaS를 독립 판매하기 시작하면 프론트 배포를 분리한다.

```text
www.flexiblestay.com    B2C 예약 서비스
app.flexiblestay.com    개인·회사 운영자 SaaS
ops.flexiblestay.com    Flexible Stay 내부 운영 도구
```

서브도메인이 분리되어도 공통 Identity 서비스와 `users`를 공유한다. 각 포털은 별도
클라이언트·세션 문맥을 사용하며 중앙 인증을 통해 SSO를 제공할 수 있다.

---

## 5. 계정과 워크스페이스 데이터 모델

```mermaid
erDiagram
    USERS ||--o| LOCAL_CREDENTIALS : authenticates_with
    USERS ||--o| CUSTOMER_PROFILES : may_have
    USERS ||--o{ WORKSPACE_MEMBERSHIPS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : contains
    WORKSPACES ||--o| WORKSPACE_BILLING_PROFILES : billed_as
    WORKSPACES ||--o{ WORKSPACE_SUBSCRIPTIONS : subscribes
    WORKSPACES ||--o{ WORKSPACE_ENTITLEMENTS : receives
    WORKSPACES ||--o{ BUILDINGS : owns
    USERS ||--o{ PLATFORM_STAFF_ROLES : may_have
```

### 5.1 핵심 테이블

| 테이블 | 주요 필드 | 책임 |
|---|---|---|
| `users` | `id`, `email_normalized`, `email_verified_at`, `display_name`, `status` | 공통 신원. 전역 역할 저장 금지 |
| `local_credentials` | `user_id`, `password_hash`, 잠금 정보 | 자체 이메일·비밀번호 로그인 |
| `customer_profiles` | `user_id`, 연락처, 동의 정보 | B2C 개인회원 정보 |
| `workspaces` | `id`, `type`, `name`, `status` | 개인·회사 운영 데이터의 테넌트 경계 |
| `workspace_memberships` | `workspace_id`, `user_id`, `role`, `status` | 워크스페이스별 역할 |
| `workspace_billing_profiles` | `workspace_id`, `legal_type`, 정산·세금 정보 | 개인·사업자 과금 정보 |
| `workspace_subscriptions` | `workspace_id`, `plan_code`, `status`, 기간 | 구매한 요금제 |
| `workspace_entitlements` | `workspace_id`, `feature_code`, `status` | 실제 기능 사용권 |
| `platform_staff_roles` | `user_id`, `role`, `status` | Flexible Stay 내부 권한 |
| `auth_refresh_sessions` | `user_id`, `realm`, `workspace_id`, 회전 정보 | 포털별 Refresh Session |

### 5.2 Workspace 규칙

- 기존 Notion의 `Organization`은 이 문서의 `Workspace`로 이름과 의미를 통합한다.
  `organizations`와 `workspaces`를 별도 테이블로 중복 생성하지 않는다.
- `workspaces.type`은 `PERSONAL | BUSINESS`다.
- 모든 Building, RoomType, Room, RatePlan, Reservation에는 최종적으로
  `workspace_id`가 연결되어야 한다.
- `PERSONAL`도 완전한 테넌트이며 다른 워크스페이스 데이터에 접근할 수 없다.
- 개인 집주인이 관리인을 초대할 수 있으므로 `PERSONAL`에도 복수 멤버를 허용한다.
- 회사 전환을 대비해 사용자 ID 자체를 데이터 소유권으로 사용하지 않는다.
- 한 사용자가 여러 워크스페이스에 가입할 수 있다.

### 5.3 Workspace 역할

| 역할 | 기본 권한 |
|---|---|
| `OWNER` | 소유권, 구독·정산, 멤버 관리, 전체 운영 |
| `ADMIN` | 멤버·설정·운영 관리. 소유권 이전 제외 |
| `MANAGER` | 담당 건물과 예약·객실 운영 |
| `STAFF` | 허용된 일상 업무 수행 |
| `VIEWER` | 읽기 전용 |

역할은 전역 `users.role`이 아니라 `workspace_memberships.role`에 둔다. 같은 사용자가
A 워크스페이스에서는 `OWNER`, B 워크스페이스에서는 `MANAGER`일 수 있다.
여기서 `OWNER`는 Workspace 소유자를 뜻하며 법적 부동산 소유자와 반드시 같은
사람이라는 의미는 아니다.

### 5.4 플랫폼 내부 역할

내부 직원 역할은 Workspace 역할과 별도다.

```text
PLATFORM_SUPER_ADMIN
PLATFORM_OPERATIONS
PLATFORM_REVIEWER
PLATFORM_SUPPORT
```

고객사 `OWNER`나 `ADMIN`이 `/ops/**`에 접근할 수 없어야 한다.

---

## 6. 회원가입과 로그인 흐름

### 6.1 Consumer 로컬 회원가입

1차는 OAuth 없이 자체 이메일·비밀번호 계정을 지원한다.
B2C 탐색과 견적은 공개하지만 Flexible Stay B2C 채널에서 예약을 확정하려면
Consumer 로그인을 완료해야 한다.

```text
/signup
→ 이메일 중복 확인
→ 비밀번호 정책 확인
→ PENDING users 생성
→ local_credentials 생성
→ 이메일 소유 확인
→ users ACTIVE 전환
→ customer_profiles 생성
→ Consumer 세션 발급
→ 진행 중이던 예약 또는 /account/bookings
```

같은 이메일의 기존 Operator 계정이 있으면 새 `users`를 만들지 않는다. 기존 계정으로
로그인한 뒤 필수 동의와 프로필을 완료하여 `customer_profiles`만 연결한다.

비밀번호 원문은 브라우저 저장소나 DB에 저장하지 않는다. 서버에서 Argon2id로
해시한다. Mock 단계의 `localStorage` 계정은 시연 용도로만 사용한다.

### 6.2 Consumer 로그인

```text
/login
→ 공통 계정 인증
→ Consumer 세션 발급
→ 허용된 redirect가 있으면 원래 예약 흐름으로 복귀
→ 없으면 /account/bookings
```

운영자 멤버십이 있어도 `/login`에서 로그인했다는 이유만으로 `/app`으로 자동
이동시키지 않는다. 계정 메뉴에서 `운영 대시보드` 전환 링크를 제공한다.

### 6.3 개인 집주인 운영자 가입

```text
/host
→ /app/signup
→ 공통 계정 생성 또는 기존 계정 로그인
→ /app/onboarding
→ PERSONAL 워크스페이스 생성
→ OWNER 멤버십 생성
→ 체험판 또는 요금제 설정
→ 첫 건물 등록
→ /app/w/:workspaceSlug/dashboard
```

대시보드 사용 시작과 B2C 숙소 공개 승인은 별개다. 개인 집주인은 공개 승인 전에도
수기 예약과 자체 운영 데이터를 관리할 수 있다.

### 6.4 회사 운영자 가입

```text
/app/signup
→ 공통 계정 생성 또는 기존 계정 로그인
→ BUSINESS 워크스페이스 생성
→ OWNER 멤버십 생성
→ 사업자·정산 정보 입력
→ 요금제 설정
→ 직원 초대
→ 건물 등록
→ /app/w/:workspaceSlug/dashboard
```

### 6.5 초대받은 직원

```text
초대 링크
→ 기존 계정이면 로그인, 없으면 계정 생성
→ 초대 토큰 검증
→ workspace_membership 활성화
→ /app/w/:workspaceSlug/dashboard
```

같은 이메일의 기존 사용자가 있으면 새 `users`를 만들지 않고 멤버십만 연결한다.

### 6.6 운영자 로그인 후 분기

```text
/app/login
→ 공통 계정 인증
→ 활성 멤버십 조회

멤버십 0개  → /app/onboarding
멤버십 1개  → 해당 Workspace의 /app/w/:workspaceSlug/dashboard
멤버십 여러 개 → /app/workspaces → 선택 → /app/w/:workspaceSlug/dashboard
```

### 6.7 플랫폼 내부 로그인

```text
/ops/login
→ Platform 세션 인증
→ 활성 platform_staff_roles 확인
→ /ops/dashboard
```

플랫폼 내부 계정은 공개 회원가입으로 만들지 않는다. 초대 또는 내부 관리 절차로만
생성하고 MFA를 필수로 적용하는 것을 목표로 한다.

---

## 7. 세션과 Redirect 정책

### 7.1 Portal Realm

| Realm | 사용 영역 | 기본 이동 |
|---|---|---|
| `CONSUMER` | `/account/**`, 예약 사용자 기능 | `/account/bookings` |
| `OPERATOR` | `/app/**` | `/app/w/:workspaceSlug/dashboard` |
| `PLATFORM` | `/ops/**` | `/ops/dashboard` |

- 공통 계정을 사용해도 Refresh Session은 Realm을 기록한다.
- 장기적으로 포털별 Cookie 이름과 Access Token audience를 분리한다.
- 한 포털의 토큰으로 다른 포털 API를 호출하면 거부한다.
- 로그아웃은 기본적으로 현재 포털 세션만 종료한다.

### 7.2 Redirect Allowlist

- Consumer 로그인: `/account/**`, `/book/**`, `/booking/**`만 허용
- Operator 로그인: `/app/**`만 허용
- Platform 로그인: `/ops/**`만 허용
- 절대 URL, 프로토콜 상대 URL, 다른 포털 경로는 거부

역할만 보고 Redirect하지 않고 로그인을 시작한 포털과 검증된 `redirect`를 사용한다.

---

## 8. 운영자 SaaS와 B2C 예약 채널의 독립성

운영자 SaaS는 Flexible Stay B2C 예약 사이트가 없어도 작동해야 한다.

### 8.1 예약 유입 경로

```text
FLEXIBLE_STAY_MARKETPLACE
DIRECT
MANUAL
CSV
API
CHANNEL_MANAGER
```

Reservation에는 다음 계약이 필요하다.

```text
workspace_id          필수
source                필수
reservation_guest     예약 당시 연락처 스냅샷
consumer_user_id      B2C 회원 예약일 때만 nullable FK
external_reference    외부 채널 예약일 때 선택
```

B2C 회원을 Reservation의 필수 소유자로 두면 비회원·수기·외부 채널 예약을 처리할
수 없다. 운영상 진실의 원천은 `reservation_guest` 스냅샷이고, 회원 계정 연결은
선택 사항이다.

### 8.2 숙소 공개

```text
운영자 앱에서 숙소 작성
→ 자체 운영에는 즉시 사용 가능
→ Flexible Stay 채널 공개 요청
→ /ops/listing-reviews에서 검수
→ 승인 후 B2C 검색 결과에 노출
```

워크스페이스 구독 상태, 숙소 검증 상태, 개별 RoomType 게시 상태를 각각 관리한다.

---

## 9. 서버 권한과 테넌트 격리

프론트 메뉴 숨김과 Route Middleware는 사용자 경험을 위한 보조 장치일 뿐 보안
경계가 아니다. 모든 보호 API에서 서버가 권한을 검사한다.

### 9.1 Operator API 검사 순서

```text
유효한 OPERATOR 세션
→ 활성 사용자
→ 활성 Workspace
→ 활성 WorkspaceMembership
→ 작업에 필요한 Role/Permission
→ 필요한 Entitlement
→ 요청 데이터의 workspace_id 소유권
```

- `workspace_id`와 역할을 요청 Body 값만으로 신뢰하지 않는다.
- URL의 Building/Room/Reservation ID로 레코드를 조회할 때 현재 Workspace 조건을
  같은 Query에 포함한다.
- 멤버십 정지, 역할 회수, 구독 종료 시 세션과 캐시된 권한을 갱신한다.
- 민감 변경은 Workspace와 Actor가 포함된 감사 로그를 남긴다.

### 9.2 Consumer API 검사

- 현재 사용자와 예약의 `consumer_user_id` 소유권을 확인한다.
- Public Token으로 접근하는 예약 완료 화면은 짧은 수명·충분한 엔트로피·노출 필드
  제한을 적용한다.
- 연속적인 내부 ID를 공개 URL에 노출하지 않는다.

### 9.3 Platform API 검사

- `PLATFORM` Realm과 내부 직원 역할을 모두 확인한다.
- 고객사의 Workspace `OWNER` 또는 `ADMIN` 역할은 Platform 권한으로 승격되지 않는다.
- 고객 데이터 열람과 승인·거절·대리 작업은 별도 감사 로그를 남긴다.

---

## 10. 프론트엔드 목표 구조

MVP에서는 한 Nuxt 앱 안에서 경계를 유지한다.

```text
frontend/app/
├─ pages/
│  ├─ index.vue
│  ├─ login.vue
│  ├─ signup.vue
│  ├─ account/
│  ├─ host/
│  ├─ app/
│  └─ ops/
├─ layouts/
│  ├─ default.vue
│  ├─ booking.vue
│  ├─ auth.vue
│  ├─ operator.vue
│  └─ ops.vue
├─ middleware/
│  ├─ consumer-auth.ts
│  ├─ operator-auth.ts
│  ├─ workspace-context.ts
│  ├─ ops-auth.ts
│  └─ safe-redirect.ts
├─ features/
│  ├─ identity/
│  ├─ consumer/
│  ├─ operator/
│  └─ ops/
├─ adapters/
│  ├─ identity/
│  ├─ consumer/
│  ├─ operator/
│  └─ ops/
└─ routes/
   ├─ consumer-routes.ts
   ├─ operator-routes.ts
   └─ ops-routes.ts
```

독립 판매 단계에서는 프론트만 먼저 분리한다.

```text
apps/
├─ consumer-web/
├─ operator-web/
└─ platform-ops/

packages/
├─ auth-client/
├─ api-client/
├─ domain/
├─ design-tokens/
└─ ui/
```

백엔드는 초기부터 마이크로서비스로 나누지 않는다. 하나의 모듈러 모놀리스 안에서
Identity, Workspace, Entitlement, Consumer Booking, Operator Operations,
Platform Operations 모듈 경계를 유지한다.

---

## 11. API 경계 초안

```text
/api/v1/auth/consumer/**
/api/v1/auth/operator/**
/api/v1/auth/platform/**

/api/v1/public/**
/api/v1/account/**
/api/v1/workspaces/{workspace_id}/**
/api/v1/ops/**
```

인증 Controller는 포털별 세션 정책과 Redirect 문맥을 담당하지만, 이메일 정규화,
비밀번호 검증, 실패 잠금, Refresh 회전 같은 Identity 핵심 로직은 공유한다.

---

## 12. 단계별 적용 순서

### Phase 1 — 용어와 Route 경계

- `/login`을 Consumer 로그인으로 정의
- 기존 운영자 Mock 로그인의 목표 위치를 `/app/login`으로 정의
- 기존 `/admin/**`와 목표 `/app/**`의 Redirect 표 확정
- `admin`을 Platform 관리자와 운영자 양쪽 의미로 사용하지 않기

### Phase 2 — 공통 Identity와 Consumer 회원가입

- `users`, `local_credentials`, `customer_profiles`
- `/signup`, `/login`, `/account/bookings`
- Consumer 세션과 Redirect Allowlist

### Phase 3 — Workspace 기반 운영자 앱

- `workspaces`, `workspace_memberships`
- 개인·회사 Workspace Onboarding
- Workspace 선택과 `OWNER | ADMIN | MANAGER | STAFF | VIEWER`
- 운영 데이터에 `workspace_id` 강제
- `/admin/**`에서 `/app/**`로 Route 이전

### Phase 4 — 구독·기능 사용권

- `workspace_subscriptions`, `workspace_entitlements`
- 초기에는 수동 Entitlement 부여 가능
- 유료화 시 Billing Webhook과 내부 Entitlement 동기화

### Phase 5 — 플랫폼 내부 운영과 공개 승인

- `/ops/**`, `platform_staff_roles`
- 숙소 검수와 공개 승인
- 고객사 지원과 감사 로그

### Phase 6 — 독립 배포

- `consumer-web`, `operator-web`, `platform-ops` 분리
- `www`, `app`, `ops` 서브도메인 적용
- 중앙 Identity와 포털별 세션 유지

---

## 13. 필수 테스트 시나리오

- 이메일 미인증 계정이 보호 기능을 사용하지 못하고 인증 후 정상 활성화된다.
- Consumer가 `/app/**`의 Workspace 데이터에 접근할 수 없다.
- Workspace A 멤버가 Workspace B의 Building·Room·Reservation을 조회할 수 없다.
- Workspace `ADMIN`이 `/ops/**`에 접근할 수 없다.
- Platform Reviewer가 허용되지 않은 고객사 변경 작업을 수행할 수 없다.
- 운영자 멤버십이 없는 사용자는 `/app/onboarding`으로 이동한다.
- 복수 Workspace 사용자는 Workspace 선택 후에만 운영 API를 호출한다.
- Consumer 로그인 Redirect로 `/app/**`, `/ops/**`, 외부 URL을 사용할 수 없다.
- 운영자 로그인 Redirect로 `/account/**`, `/ops/**`를 사용할 수 없다.
- 구독이 종료되면 유료 Entitlement가 회수되지만 데이터는 보존 정책에 따라 유지된다.
- 공개 승인을 받지 않은 숙소는 B2C 검색 결과에 노출되지 않는다.
- 비회원·수기·외부 채널 예약은 `consumer_user_id` 없이 생성할 수 있다.

---

## 14. 현재 결정과 추후 결정

### 확정

- 공통 `users`와 자체 이메일·비밀번호 인증
- B2C 탐색·견적은 공개하고 예약 확정과 내 예약 관리는 Consumer 로그인 요구
- B2C, 운영자 앱, 내부 운영 도구의 포털 경계 분리
- 개인·회사 모두 Workspace로 모델링
- 전역 `users.role` 금지
- Workspace 역할과 Platform 역할 분리
- 역할, Entitlement, 공개 승인 분리
- 운영자 SaaS가 B2C 예약 채널 없이도 동작

### 추후 확정

- 운영자 앱의 최종 사용자 노출 명칭
- 개인·회사별 요금제와 무료 체험 정책
- 플랫폼 내부 MFA 방식
- Workspace 전환 UX와 기본 Workspace 선택 정책
- 유료화 시 Billing 공급자와 Entitlement 동기화 방식
- 엔터프라이즈 고객의 SSO·SCIM·전용 데이터 격리 범위

---

## 15. 관련 문서

- [운영자 메뉴 구조와 화면별 역할](OPERATOR_INFORMATION_ARCHITECTURE.md)
- [Co-living MVP 제품·프론트·예약 아키텍처](CO_LIVING_MVP_PRODUCT_ARCHITECTURE.md)
- [백엔드 인증 개발 계획](BACKEND_AUTH_DEVELOPMENT_PLAN.md)
- [운영 홈·객실 운영 UI/UX 설계](dashboard/DASHBOARD_UI_UX_DESIGN.md)
- [관리 대시보드 벤치마크 조사](dashboard/DASHBOARD_BENCHMARK_RESEARCH.md)

외부 참고:

- [Auth0 B2B Authentication Architecture](https://auth0.com/docs/get-started/architecture-scenarios/business-to-business/authentication)
- [Auth0 Multiple Organization Architecture](https://auth0.com/docs/get-started/architecture-scenarios/multiple-organization-architecture)
- [AWS Tenant Isolation](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html)
- [Stripe Billing Entitlements](https://docs.stripe.com/billing/entitlements)
