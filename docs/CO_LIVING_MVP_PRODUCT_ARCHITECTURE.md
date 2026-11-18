# Co-living MVP 제품·프론트·예약 아키텍처

> 문서 상태: MVP 1차 기준
> 작성일: 2026-07-28
> 최종 개정일: 2026-11-18 (운영자 정보구조·화면 책임 개정)
> 기준 자료: Notion `재설계 DB`, `design-md/airbnb`, 맹그로브·아일라·이지램스 참고 방향

계정·로그인·포털·워크스페이스·권한의 기준은
[계정·포털·워크스페이스 아키텍처](IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md)를
우선한다.

운영자 메뉴와 화면별 역할은
[운영자 메뉴 구조와 화면별 역할](OPERATOR_INFORMATION_ARCHITECTURE.md)을 우선한다.
이번 정보구조 개정은 목표 설계이며 화면·라우트·API의 구현 완료를 의미하지 않는다.

---

## 1. 문서 목적

이 문서는 Co-living 서비스를 웹앱으로 먼저 구축하고 향후 모바일 앱으로 확장하기 위한 MVP 기준 문서다.

Flexible Stay는 다음 세 제품 영역을 갖는다.

1. 사용자가 건물과 객실 상품을 탐색하고 견적을 확인한 뒤 예약하는 공개 웹
2. 개인 집주인과 회사 운영사가 건물, 객실 상품, 가격, 재고와 예약을 관리하는 운영자 SaaS
3. Flexible Stay 직원이 고객사와 숙소 공개 승인을 관리하는 플랫폼 내부 운영 도구

핵심 제품 원칙은 다음과 같다.

> 운영자는 `RoomType`이라는 객실 상품 템플릿을 커스텀하고, `Room`은 해당 템플릿을 상속받는 실제 예약 재고로 관리한다.

MVP에서 운영자가 커스텀하는 것은 DB 컬럼이나 자유로운 화면 자체가 아니라 다음 항목이다.

- 객실 타입의 기본 정보
- 침실·욕실·주방·거실 등 공간 구성
- 전용 공간과 공용 공간 구분
- 가구와 시설
- 객실 사진과 평면도
- 공개 페이지에 노출되는 콘텐츠 순서
- 연결되는 실제 호실
- 요금제와 숙박 규칙

---

## 2. 주요 용어

| 용어 | 의미 |
|---|---|
| Building | 사용자에게 공개되는 건물 또는 지점 |
| RoomType | 사용자가 보고 선택하는 객실 상품 템플릿 |
| Room | 예약 시 실제 배정되는 물리적 호실 |
| RatePlan | 객실 타입에 적용되는 기본 가격 |
| StayRule | 최소 숙박, 최대 숙박, 장기 체류 할인 등의 규칙 |
| CalendarDay | 특정 날짜의 가격 또는 판매중지 예외 |
| ScheduleBlock | 특정 Room을 일정 기간 사용할 수 없게 하는 홀드·예약·정비 블록 |
| Quote | 날짜·인원·요금규칙을 반영한 만료형 견적 |
| Hold | 예약 진행 중 실제 Room 하나를 일정 시간 임시 확보한 상태 |
| Reservation | 고객에게 확정되거나 진행 중인 예약 |
| User | 세 포털이 공유하는 자연인 기준 계정. 전역 역할을 갖지 않음 |
| Consumer | 공개 웹에서 공간을 예약하고 자신의 예약을 관리하는 사용자 문맥 |
| Workspace | 개인 집주인 또는 운영회사의 데이터·권한·과금 경계 |
| WorkspaceMember | User와 Workspace 사이의 소속 관계 및 역할 |
| Operator | Workspace에서 숙소와 예약을 운영하는 사용자 |
| PlatformStaff | Flexible Stay 내부 직원. Workspace 관리자와 별개 |
| Entitlement | 구독 상품에 따라 Workspace에 부여되는 기능 사용권 |

---

## 3. 서비스 접근과 역할

서비스는 공통 계정 기반을 사용하지만 B2C 예약 서비스, 운영자 SaaS, 플랫폼 내부
운영 도구를 서로 다른 제품 영역으로 구분한다.

```text
flexible-stay.com/             B2C 공개 메인
flexible-stay.com/stays/...    건물·객실 검색과 상세
flexible-stay.com/book/...     예약
flexible-stay.com/login        Consumer 로그인
flexible-stay.com/signup       Consumer 로컬 회원가입
flexible-stay.com/account/...  개인 예약 관리
flexible-stay.com/host         운영자 SaaS 소개
flexible-stay.com/app/...      개인·회사 운영자 SaaS
flexible-stay.com/ops/...      Flexible Stay 내부 운영 도구
```

독립 배포 단계에서는 `app.flexiblestay.com`, `ops.flexiblestay.com`으로 분리한다.
MVP의 `/app`, `/ops` Route 경계는 이 분리를 준비하는 계약이다.

### 3.1 비로그인 사용자

비로그인 사용자도 다음 내용을 모두 확인할 수 있다.

- 메인 페이지
- 지역·입주일·퇴실일·인원 검색
- 건물 목록과 건물 상세
- RoomType별 객실 구조
- 객실 사진·평면도·가구·시설
- 예상 가격
- 선택 날짜의 예약 가능 여부

로그인 또는 본인정보 입력은 `예약하기` 이후에 요구한다.

### 3.2 Consumer

Consumer는 자체 이메일·비밀번호로 로컬 회원가입하고 다음 작업을 할 수 있다.

- 예약자 정보 입력
- 예약 확정
- 예약 완료 확인
- 내 예약 조회 및 취소
- 개인 프로필과 동의 정보 관리

비로그인 상태에서도 탐색과 견적은 가능하지만 개인 예약 관리 기능은 로그인을
요구한다. Reservation은 수기·외부 채널·비회원 예약도 수용해야 하므로
`consumer_user_id`를 nullable로 두고 예약 당시 연락처 스냅샷을 별도로 저장한다.

### 3.3 운영자와 Workspace

운영자 SaaS는 회사 전용이 아니다. 개인 집주인은 `PERSONAL`, 운영회사는
`BUSINESS` Workspace를 사용한다.

```text
/app/login 또는 /app/signup
→ 공통 User 인증
→ 활성 WorkspaceMembership 조회
→ Workspace 선택 또는 Onboarding
→ /app/dashboard
```

멤버십 수에 따른 기본 이동:

| 상태 | 로그인 후 이동 |
|---|---|
| Workspace 없음 | `/app/onboarding`에서 개인 또는 회사 Workspace 생성 |
| Workspace 1개 | 해당 Workspace 기준 `/app/dashboard` |
| Workspace 여러 개 | `/app/workspaces`에서 선택 후 `/app/dashboard` |

Workspace 역할은 `OWNER | ADMIN | MANAGER | STAFF | VIEWER`다. 역할은 전역
`users.role`이 아니라 `workspace_memberships.role`에 저장한다. 개인 Workspace도
필요하면 관리인을 초대할 수 있다.

메뉴를 숨기는 것만으로 권한을 처리하지 않는다. 모든 운영자 API에서 활성 멤버십,
역할·Permission, Entitlement, Workspace/Building 소유권을 서버가 검사해야 한다.

### 3.4 PlatformStaff

Flexible Stay 내부 운영 도구는 `/ops/**`에 둔다. Workspace의 `OWNER` 또는
`ADMIN`은 플랫폼 내부 직원이 아니며 `/ops/**`에 접근할 수 없다. Platform 계정은
공개 회원가입으로 만들지 않고 내부 초대·프로비저닝과 별도 MFA 정책을 적용한다.

### 3.5 전체 제품 흐름

```mermaid
flowchart TD
    Main["B2C 메인"] --> Search["공간 탐색 · 견적"]
    Search --> Book["예약하기"]
    Book --> ConsumerAuth{"Consumer 로그인?"}
    ConsumerAuth -- 아니요 --> Login["/login 또는 /signup"]
    Login --> Booking["예약 정보 입력"]
    ConsumerAuth -- 예 --> Booking
    Booking --> Account["예약 완료 · /account/bookings"]

    Main --> Host["공간 운영하기 · /host"]
    Host --> AppAuth["/app/login 또는 /app/signup"]
    AppAuth --> WorkspaceCheck{"활성 Workspace?"}
    WorkspaceCheck -- 없음 --> Onboarding["개인·회사 Workspace 생성"]
    WorkspaceCheck -- 있음 --> Dashboard["/app/dashboard"]
    Onboarding --> Dashboard

    Dashboard --> ReviewRequest["B2C 공개 검토 요청"]
    ReviewRequest --> Ops["/ops/approvals"]
    Ops --> Published["승인된 숙소만 B2C에 공개"]
```

---

## 4. 전체 시스템 아키텍처

MVP는 단일 PostgreSQL을 사용하는 모듈러 모놀리스로 구성한다.

마이크로서비스, 이벤트 버스, 별도의 가격 서비스·재고 서비스는 현재 MVP 범위에 필요하지 않다. 코드 내부의 모듈 경계만 명확히 나누고 하나의 API 서버로 배포한다.

```mermaid
flowchart TB
    subgraph Channel["사용 채널"]
        Public["B2C 예약 웹<br/>검색 · 상세 · 견적 · 예약"]
        Operator["운영자 SaaS<br/>객실 빌더 · 가격 · 재고 · 예약관리"]
        Ops["플랫폼 내부 운영 도구<br/>고객사 · 공개 승인 · 지원"]
        Mobile["향후 모바일 앱"]
    end

    subgraph Shared["프론트 공유 영역"]
        Tokens["design-md 기반<br/>디자인 토큰"]
        Domain["Building · RoomType · Quote<br/>Reservation 타입"]
        Schema["RoomType Builder Schema<br/>검증 · 렌더링 규칙"]
        Client["API Client"]
    end

    Gateway["API v1 / BFF"]

    subgraph Backend["MVP API 서버 · 모듈러 모놀리스"]
        Identity["Identity · Portal Session"]
        Workspace["Workspace · Membership<br/>Subscription · Entitlement"]
        Catalog["Catalog Builder<br/>Building · RoomType · Room"]
        Publish["검증 · 미리보기<br/>공개 요청 · 승인"]
        Pricing["가격 · 견적"]
        Inventory["가용성 · Hold · Block"]
        Booking["Guest · Reservation"]
        Audit["Activity Log"]
    end

    DB[("PostgreSQL")]
    Storage[("이미지 스토리지 · CDN")]
    Worker["Background Worker<br/>홀드 만료 · 상태 정리"]

    Public --> Gateway
    Operator --> Gateway
    Ops --> Gateway
    Mobile -. 향후 연결 .-> Gateway

    Tokens -. 공유 .-> Public
    Tokens -. 공유 .-> Operator
    Domain -. 공유 .-> Public
    Domain -. 공유 .-> Operator
    Schema -. 공유 .-> Public
    Schema -. 공유 .-> Operator
    Client -. 공유 .-> Public
    Client -. 공유 .-> Operator

    Gateway --> Identity
    Gateway --> Workspace
    Gateway --> Catalog
    Gateway --> Publish
    Gateway --> Pricing
    Gateway --> Inventory
    Gateway --> Booking
    Gateway --> Audit

    Catalog --> DB
    Publish --> DB
    Pricing --> DB
    Inventory --> DB
    Booking --> DB
    Audit --> DB
    Publish --> Storage
    Worker --> DB
```

### 4.1 백엔드 모듈 책임

| 모듈 | 주요 책임 | 주요 데이터 |
|---|---|---|
| Identity | 공통 계정, 로컬 자격증명, Portal Session | User, LocalCredential, AuthRefreshSession |
| Workspace | 개인·회사 운영 단위, 멤버십, 구독·기능 권한 | Workspace, WorkspaceMembership, Entitlement |
| Catalog | 건물, 객실 타입, 실제 호실 | Building, RoomType, Room |
| Publish | 입력 검증, 미리보기, 게시 요청·플랫폼 승인 | RoomType 공개 상태, Snapshot, PublishApproval |
| Pricing | 기본 요금, 날짜별 예외, 숙박 규칙 | RatePlan, StayRule, CalendarDay |
| Inventory | 실제 Room 가용성, 홀드, 판매중지 | RoomScheduleBlock |
| Booking | 게스트, 예약 생성과 상태 변경 | Guest, Reservation |
| Billing | 금액 스냅샷과 결제 | ReservationCharge, Payment |
| Audit | 운영자·플랫폼 직원 변경 이력 | ActivityLog |

MVP 구현은 `Identity`, `Workspace`, `Catalog`, `Publish`, `Pricing`, `Inventory`,
`Booking`, `Audit`에 집중한다.

---

## 5. 프론트엔드와 모바일 확장 구조

권장 모노레포 구조:

```text
apps/
├─ consumer-web/     B2C 예약 웹
├─ operator-web/     개인·회사 운영자 SaaS
├─ platform-ops/     Flexible Stay 내부 운영 도구
└─ mobile/           향후 모바일 앱

packages/
├─ design-tokens/    색상, 타이포, 간격, radius
├─ domain/           Building, RoomType, Quote, Reservation 타입
├─ room-schema/      객실 구조 JSON Schema와 검증
├─ api-client/       공통 API 호출
├─ pricing-rules/    가격 명세와 표시 로직
└─ ui/               공유 가능한 기본 UI
```

웹과 모바일에서 공유할 대상:

- API 타입과 API Client
- 가격·예약·가용성 계산 계약
- RoomType 구조 스키마
- 입력 검증 규칙
- 디자인 토큰
- Headless UI 로직

웹 DOM 컴포넌트 자체를 모바일과 억지로 공유하지 않는다.

---

## 6. DB 도메인 아키텍처

```mermaid
flowchart LR
    Workspace["Workspace<br/>PERSONAL · BUSINESS"] --> Building["Building<br/>건물 · 지점"]

    Building --> RoomType["RoomType<br/>공개 객실 상품 템플릿"]
    RoomType --> Room["Room<br/>실제 호실 재고"]

    RoomType --> Content["room_info · furniture<br/>facility · floor_plan · gallery"]

    RoomType --> RatePlan["RatePlan"]
    RatePlan --> StayRule["Stay Rule"]
    RatePlan --> Calendar["Calendar Day<br/>날짜별 가격 예외"]
    RoomType --> Utility["Utility Rule<br/>관리비 · 공과금"]

    Room --> Block["Room Schedule Block<br/>HOLD · 예약 · 정비"]

    Guest["Guest"] --> Reservation["Reservation"]
    Room --> Reservation
    RatePlan --> Reservation
    Reservation --> Block
    Reservation --> Charge["Reservation Charge<br/>가격 스냅샷"]
    Reservation --> Payment["Payment<br/>결제 적용 시"]
```

### 6.1 데이터 책임

| 데이터 | 책임 |
|---|---|
| Building | 주소, 지점 소개, 공용공간, 주변 정보, 입주 정책 |
| RoomType | 상품명, 정원, 면적, 구조, 가구, 시설, 평면도, 사진 |
| Room | 호수, 층, 현재 운영상태, 판매 가능 여부 |
| RatePlan | 기본 요금 |
| StayRule | 최소·최대 숙박과 체류기간별 할인 |
| CalendarDay | 특정 날짜의 가격과 판매중지 예외 |
| ScheduleBlock | 실제 Room의 홀드·예약·정비 기간 |
| Reservation | 고객, 배정 Room, 요금제, 예약 상태 |
| ReservationCharge | 예약 당시 항목별 가격 스냅샷 |

---

## 7. RoomType과 Room의 상속 구조

```mermaid
flowchart TB
    RT["RoomType<br/>Studio A"]

    RT --> Structure["공간 구조<br/>침실 · 욕실 · 주방 · 거실"]
    RT --> Amenity["가구 · 시설"]
    RT --> Media["사진 · 평면도"]
    RT --> Policy["정원 · 면적 · 상품 안내"]

    RT --> R101["Room 101<br/>1층 · 판매 가능"]
    RT --> R102["Room 102<br/>1층 · 정비 중"]
    RT --> R201["Room 201<br/>2층 · 판매 가능"]

    R101 --> I1["호수 · 층 · 운영상태만 관리"]
    R102 --> I2["호수 · 층 · 운영상태만 관리"]
    R201 --> I3["호수 · 층 · 운영상태만 관리"]
```

### 7.1 MVP 상속 원칙

- `Building`은 모든 객실 타입이 공유하는 건물 정보를 소유한다.
- `RoomType`은 사용자가 보고 선택하는 판매 상품이다.
- `Room`은 예약 시 배정되는 실제 재고다.
- `Room`은 RoomType의 면적·구조·가구·시설을 덮어쓰지 않는다.
- 고객의 선택에 영향을 줄 정도로 구조·면적·시설이 다르면 별도 RoomType을 만든다.
- 층·방향을 고객에게 보장해야 한다면 해당 조건도 별도 RoomType으로 분리한다.
- 미래 예약이 있는 Room은 타입 변경이나 삭제를 금지하고 비활성·보관 처리한다.
- `room.building_id`와 연결된 `room_type.building_id`는 항상 같아야 한다.

### 7.2 MVP에서 제외하는 것

- 운영자가 DB 컬럼 자체를 만드는 기능
- 자유 HTML 편집
- 범용 EAV/custom-field 시스템
- 개별 Room마다 구조를 무제한 override하는 기능
- 가구를 도면 위에 자유롭게 배치하는 CAD형 편집기
- 침대 단위 판매
- 복층·여러 층에 걸친 단일 호실
- 공용공간 시간 예약

침대 단위 판매가 필요해지면 `Room` 아래에 별도의 판매 가능한 `Bed/Space Inventory` 엔터티가 필요하다.

---

## 8. 객실 타입 구조 스키마

`room_info`는 자유 HTML이나 무검증 JSON이 아니라 버전이 있는 제한형 문서로 사용한다.

예시:

```json
{
  "schema_version": 1,
  "spaces": [
    {
      "id": "bedroom-1",
      "type": "bedroom",
      "label": "개인 침실",
      "privacy": "private",
      "count": 1,
      "area_sqm": 8.5,
      "sort_order": 10
    },
    {
      "id": "bathroom-1",
      "type": "bathroom",
      "label": "전용 욕실",
      "privacy": "private",
      "count": 1,
      "sort_order": 20
    }
  ],
  "blocks": [
    {
      "id": "space-summary",
      "type": "space_summary",
      "source": "spaces",
      "visible": true,
      "sort_order": 10
    },
    {
      "id": "amenities",
      "type": "amenity_group",
      "source": "facility",
      "visible": true,
      "sort_order": 20
    },
    {
      "id": "plan",
      "type": "floor_plan",
      "source": "floor_plan",
      "visible": true,
      "sort_order": 30
    }
  ]
}
```

허용할 공간 유형 예시:

- bedroom
- bathroom
- kitchen
- living
- workspace
- balcony
- storage

허용할 콘텐츠 블록 예시:

- space_summary
- amenity_group
- floor_plan
- facts
- rich_text
- checklist
- notice

가구·시설·공간 정보는 한 번만 저장하고, 콘텐츠 블록은 공개 페이지의 노출 여부와 순서만 정의한다.

---

## 9. 운영자 UX 구조

운영자 앱은 `운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`의 네 영역으로 나눈다.

| 영역 | 구성과 책임 |
|---|---|
| 운영 홈 | 선택 지점 또는 전체 지점의 운영 상태 요약, 관련 화면으로 이동 |
| 운영 업무 | 예약 관리, 입주·퇴실, 요청·작업, 메시지·문의, 청구·수납, 정산·지출 |
| 객실 관리 | 지점·객실, 판매 상품·공개, 요금·재고, 운영 정책·자동화, 판매 채널·연동 |
| 분석·보고서 | 운영·금전·고객·작업 기록의 자동 집계, 추이·지점 비교, 보고서 |

`객실 관리`는 기존 `통합 관리`의 이름만 바꾼 것으로 기능 범위를 유지한다.
명칭 변경을 이유로 운영 정책·자동화·연동을 하단 설정으로 옮기지 않는다.
청소·수리는 운영 업무의 `요청·작업`에 속하는 작업 유형이며 객실 상태와 연결한다.
`메시지·문의` 안에는 `고객 메시지 / 업체 메시지 / 문의` 탭을 둔다.

실제 Room 생성·수정과 현황 조회는 `지점·객실`에서 담당하고, 처리할 작업은
같은 기록에 연결한다. 예약 달력과 요금·재고의 판매 일정은 목적을 구분하면서
같은 예약·HOLD·판매 제한 데이터를 사용한다. 기존 객실 보드·달력·Timeline의
표시 규칙은 재사용하되 새 메뉴의 책임과 기존 Route를 동일시하지 않는다.

전체 트리와 각 메뉴의 세부 기능은
[정보구조 기준](OPERATOR_INFORMATION_ARCHITECTURE.md#2-전체-메뉴-구조)을 따른다.

### 9.1 운영자 운영 홈

`/app/w/:workspaceSlug/dashboard`는 로그인·워크스페이스 진입 후 기본 화면이다.
지점이 없으면 등록 안내를, 등록 이후에는 선택 지점 또는 전체 지점의 운영 요약을 제공한다.
전체 구성은 [운영 홈 기준](OPERATOR_INFORMATION_ARCHITECTURE.md#3-운영-홈)을 따른다.
다음 항목은 기존 MVP 데이터로 제공하는 운영 요약의 기반이다.

- 긴급 조치와 오늘의 할 일
- 현재 재실률과 오늘 판매 가능 객실
- 오늘 입주·퇴실
- 향후 30일 확정 예약·가용 재고
- 향후 7일 입주·퇴실 추이
- 현재 객실 상태 요약

`OTB`는 현재 확정 예약 스냅샷이며 통계적 수요 예측이 아니다. 매출·회수율·계약
갱신 위험은 실제 결제·계약 데이터가 준비된 후속 단계에서 추가한다.

MVP의 긴급 조치와 오늘의 할 일은 `Reservation`, 활성 `HOLD`,
`RoomScheduleBlock`에서 판정할 수 있는 항목으로 한정한다. 청소·수리 Task,
체크인 서류, 결제, 계약 관련 조치는 각 도메인이 구현된 뒤 추가한다. 정비 상태는
MVP에서 ScheduleBlock 기반 재고 제한으로만 다루며 Task 대기·지연·완료 상태를
추정하지 않는다.

전체 객실 보드와 예약 달력은 운영 홈에 중복 배치하지 않는다. 운영 홈의 카드와
그래프는 지점·날짜·대상 필터를 유지해 운영 업무 또는 객실 관리로 이동한다.
금전 현황·고객 요청·미응답·계약 등 요약은 실제 데이터가 준비된 순서대로 연결한다.

운영 홈, 객실 운영, 필터, 상세 Drawer의 구체적인 UI/UX 기준은
[운영자 운영 홈·객실 운영 UI/UX 설계](dashboard/DASHBOARD_UI_UX_DESIGN.md)를
따른다.

운영 홈은 기본 랜딩과 현황 요약 역할을 유지한다. 기존 예외 큐·공유 업무함은
`운영 업무 > 요청·작업`으로 확장하며, 업무 처리 상세는
[28. 운영 업무 확장과 데이터 계약](#28-운영-업무-확장과-데이터-계약)을 참고한다.

### 9.2 객실 타입 빌더

권장 화면 구조:

```text
┌────────────────┬───────────────────────────┬──────────────────────┐
│ 왼쪽 단계 메뉴 │ 가운데 편집 영역          │ 오른쪽 공개 미리보기 │
├────────────────┼───────────────────────────┼──────────────────────┤
│ 기본 정보      │ 이름, 정원, 면적          │ 사용자 카드          │
│ 공간 구성      │ 공간 추가·정렬            │ 공간 구성 섹션        │
│ 가구·시설      │ 코드 선택·수량            │ 시설 목록             │
│ 사진·평면도    │ 업로드·정렬               │ 갤러리·도면           │
│ 가격           │ 요금제·관리비             │ 예약 카드             │
│ 게시           │ 검증 결과                 │ 전체 상세 페이지      │
└────────────────┴───────────────────────────┴──────────────────────┘
```

운영자 미리보기와 실제 공개 페이지는 동일한 `RoomType Renderer`를 사용한다.

---

## 10. 운영자 객실 제작·공개 요청 흐름

```mermaid
flowchart LR
    Start["Building 생성"] --> BuildingInfo["건물 소개 · 위치<br/>공용시설 · 정책"]
    BuildingInfo --> Draft["RoomType 초안 생성"]
    Draft --> Basic["기본 정보<br/>이름 · 정원 · 면적"]
    Basic --> Space["공간 구조 빌더<br/>침실 · 욕실 · 주방"]
    Space --> Amenity["가구 · 시설 구성"]
    Amenity --> Media["사진 · 평면도"]
    Media --> Rooms["실제 Room 생성<br/>호실 일괄 연결"]
    Rooms --> Rates["요금제 · 숙박규칙<br/>관리비 설정"]
    Rates --> Preview["공개 페이지 미리보기"]

    Preview --> Validation{"게시 조건 검증"}

    Validation -- 실패 --> Error["누락된 섹션 표시"]
    Error --> Basic

    Validation -- 통과 --> ReviewRequest["플랫폼 공개 검토 요청"]
    ReviewRequest --> PlatformReview{"/ops 검토"}
    PlatformReview -- 변경 요청 --> Error
    PlatformReview -- 승인 --> Snapshot["Published Snapshot vN"]
    Snapshot --> PublicPage["B2C 예약 웹에 공개"]

    PublicPage --> Edit["수정 시 새 Draft vN+1"]
    Edit --> Preview
```

### 10.1 게시 검증 조건

```text
Building 활성
AND RoomType 필수정보 입력 완료
AND 대표 이미지와 갤러리 존재
AND 판매 가능한 Room 1개 이상
AND 유효한 RatePlan 존재
AND RoomType JSON Schema 검증 통과
```

만실은 게시 해제 사유가 아니다. 상품은 계속 공개하고 `선택한 날짜 예약 마감`을 표시한다.

운영자 앱 내부에서 사용하는 것과 Flexible Stay B2C 예약 채널에 공개하는 것은
별개다. 운영자는 검토 전에도 숙소와 수기·직접 예약을 관리할 수 있지만, 승인된
Snapshot만 B2C 검색과 예약 대상이 된다.

게시된 상품을 수정할 때는 현재 공개 버전을 바로 바꾸지 않고 새 초안을 만든다.

```text
Published v1 유지
→ Draft v2 편집
→ 검증
→ 재게시
→ Published v2
```

---

## 11. 공개 사용자 UX 구조

공개 웹은 맹그로브처럼 공간의 분위기와 경험을 전달하되, 검색과 예약 과정은 Airbnb 방식처럼 명확하게 구성한다.

### 11.1 메인

- 지역
- 입주일
- 퇴실일 또는 체류기간
- 인원
- 추천 Building
- 대표 RoomType

### 11.2 검색 결과

검색 결과의 카드 단위는 실제 Room이 아니라 `Building + RoomType`이다.

카드 정보:

- 대표 이미지
- Building 이름과 지역
- RoomType 이름
- 정원
- 면적
- 주요 시설
- 선택 기간 총액 또는 월 환산 금액
- 예약 가능 여부

### 11.3 건물 상세

권장 표시 순서:

```text
건물 Hero와 스토리
→ 공용공간
→ 동네와 교통
→ 주요 시설
→ RoomType 목록
→ 운영 정책
→ 유의사항
```

### 11.4 RoomType 상세

권장 표시 순서:

```text
객실 갤러리
→ 기본 사양
→ 개인/공용 공간 구성
→ 가구와 시설
→ 평면도
→ 콘텐츠 블록
→ 가격과 예약 카드
→ 취소·입주 정책
```

---

## 12. 공개 라우트

```text
/
├─ /stays?location=&checkIn=&checkOut=&guests=
├─ /stays/:buildingSlug
├─ /stays/:buildingSlug/rooms/:roomTypeSlug
├─ /book/:buildingId/:roomTypeId
├─ /booking/:publicToken/confirmation
├─ /login
├─ /signup
├─ /account/bookings
├─ /account/profile
├─ /host
├─ /terms
├─ /privacy
└─ /cancellation-policy
```

실제 `room_id`, `room_number`, 순차적인 내부 예약 ID는 공개 URL과 공개 API 응답에 노출하지 않는다.

검색 조건은 URL에 유지한다. 최종 가격과 재고는 서버가 발급한 만료형 Quote/Hold를 진실의 원천으로 사용한다.

---

## 13. 운영자 SaaS 라우트

아래 `/app/...` 트리는 초기 MVP의 기능 경로 표기다. 현재 운영자 Workspace
기능은 `/app/w/:workspaceSlug/...` 아래에 있으며, 실제 경로는
`frontend/app/routes/operator-routes.ts`와 계정·포털 문서를 따른다.
새 메뉴와 현재 경로의 관계는 [이행 참고표](OPERATOR_INFORMATION_ARCHITECTURE.md#8-현재-소스와-적용-단계)에 정리한다.
메뉴 이름 변경만으로 신규 Route나 Redirect를 추가한 것으로 간주하지 않는다.

```text
/app
├─ /login
├─ /signup
├─ /onboarding
├─ /workspaces
├─ /dashboard
├─ /reservations
│  ├─ /new
│  └─ /:reservationId
├─ /rooms
│  ├─ ?view=status
│  └─ ?view=calendar
├─ /buildings
│  ├─ /new
│  └─ /:buildingId
│     ├─ /overview
│     ├─ /content
│     ├─ /room-types
│     │  ├─ /new
│     │  └─ /:roomTypeId
│     │     ├─ /basic
│     │     ├─ /spaces
│     │     ├─ /amenities
│     │     ├─ /media
│     │     ├─ /rates
│     │     └─ /preview
│     ├─ /rooms
│     ├─ /rooms/:roomId
│     ├─ /rates
│     └─ /calendar
```

`/app/rooms`는 일상 객실 운영 Route이고, `/app/buildings/:buildingId/rooms`는
실제 Room 재고의 생성·수정 Route다. `/app/rooms`의 두 탭은 `view`, `date`,
`floor`, `room_type`, `status`, `q`, `sort` Query를 공유한다. 예약 달력의 `range`는
`month`(기본), `14d`, `60d`만 허용한다. 다중 `status`는 정렬된 쉼표 구분값이며
두 탭 모두 `date` 시점의 파생 객실 상태로 대상 객실을 필터링한다. 건물 하위
`/calendar`는 요금·판매 설정용으로 유지하며 운영용 예약 달력과 구분한다.

운영 홈의 입주·퇴실 Deep Link는 `/app/reservations`에서 `activity_date`,
`arrival_date`, `departure_date` Query를 사용한다. 예약 등록은
`/app/reservations/new`이며 예약 달력에서 진입하면 `room_id`, `check_in`,
선택 범위가 있을 때 `check_out`을 미리 채운다.

MVP에서는 Guest 전용 관리 메뉴를 별도로 만들지 않고 Reservation 상세 안에서 게스트 정보를 확인·수정한다.

기존 `/admin/**`와 초기 `/app/...` 표기를 새 코드의 경로 근거로 사용하지 않는다.
신규 Workspace 기능 링크는 현재 Route helper의 `/app/w/:workspaceSlug/...`를 사용한다.

플랫폼 내부 운영 Route는 별도 `/ops/**`를 사용한다.

```text
/ops
├─ /login
├─ /dashboard
├─ /customers
└─ /approvals
```

---

## 14. 사용자 검색·예약 흐름

```mermaid
flowchart LR
    Home["홈<br/>지역 · 날짜 · 인원"] --> Search["검색"]
    Search --> Result["Building / RoomType 결과"]
    Result --> Building["Building 상세"]
    Building --> Detail["RoomType 상세"]
    Detail --> Quote["서버 견적 요청"]

    Quote --> Check{"가격 · 규칙 · 재고 유효?"}

    Check -- 재고 없음 --> Other["다른 날짜 안내"]
    Check -- 가격 변경 --> Requote["변경된 가격 재확인"]
    Requote --> Quote

    Check -- 유효 --> AuthCheck{"Consumer 로그인?"}
    AuthCheck -- 아니요 --> Login["/login 또는 /signup<br/>완료 후 예약으로 복귀"]
    Login --> Hold["실제 Room 1개<br/>10~15분 HOLD"]
    AuthCheck -- 예 --> Hold
    Hold --> Form["게스트 · 계약정보 입력"]
    Form --> Payment["결제 또는 예약 승인"]
    Payment --> Confirm["HOLD를 예약 Block으로 전환"]
    Confirm --> Reservation["Reservation CONFIRMED"]
    Reservation --> Complete["예약 완료"]

    Hold -. 시간 만료 .-> Release["HOLD EXPIRED<br/>객실 자동 반환"]
```

핵심 규칙:

- 검색 결과는 객실을 보장하지 않는다.
- 사용자는 RoomType을 선택한다.
- B2C 예약 확정 전 Consumer 로그인을 완료한다.
- 예약 단계에서 서버가 가능한 실제 Room 하나를 배정한다.
- 실제 Room을 일정 시간 HOLD한 뒤 예약 정보를 입력한다.
- 가격이나 재고가 변경되면 사용자에게 재확인을 요청한다.
- 예약 확정 시 HOLD를 새 블록으로 복사하지 않고 동일 블록을 예약 블록으로 전환한다.

---

## 15. 가격 계산 흐름

```mermaid
flowchart TB
    Input["RoomType · 입퇴실일 · 인원"]

    Base["RatePlan 기본 일일 요금"]
    Override["CalendarDay 가격 우선 적용"]
    Sum["숙박일별 요금 합산"]
    Discount["StayRule<br/>체류기간 할인"]
    Fee["관리비 · 공과금<br/>청소비 · 세금 · 보증금"]
    Quote["Quote<br/>항목별 금액 · 총액 · 만료시간"]

    Input --> Base
    Base --> Override
    Override --> Sum
    Sum --> Discount
    Discount --> Fee
    Fee --> Quote
```

고정 계산 순서:

```text
기본 일일요금
→ 날짜별 Calendar override
→ 숙박일수 할인
→ 관리비·공과금
→ 청소비·세금·보증금
→ 최종 견적
```

가격 계산 조건:

- 숙박 구간은 `[check_in, check_out)`으로 통일한다.
- 날짜 판단은 브라우저 시간이 아닌 `building.timezone`을 사용한다.
- CalendarDay 가격이 있으면 기본 일일요금보다 우선한다.
- 적용 가능한 할인 규칙의 선택 우선순위를 고정한다.
- 견적은 `quote_id`, 항목별 금액, 총액, 통화, 적용 규칙, `expires_at`을 반환한다.
- 예약 직전 가격이 달라졌다면 자동으로 바꾸지 않고 `PRICE_CHANGED`를 반환한다.
- 확정된 가격은 ReservationCharge 등에 스냅샷으로 저장한다.
- 이후 RatePlan 변경으로 기존 예약 금액을 재계산하지 않는다.

---

## 16. 가용성 계산 흐름

```mermaid
flowchart TB
    Input["RoomType · 선택 기간"]
    Eligible["sales_enabled Room 조회"]
    Operating["OUT_OF_SERVICE · RETIRED 제외"]
    Overlap["기간과 겹치는 활성<br/>HOLD · 예약 · 정비 Block 제외"]
    Candidate["예약 가능한 실제 Room 후보"]
    Result["RoomType별 가용 수량"]

    Input --> Eligible
    Eligible --> Operating
    Operating --> Overlap
    Overlap --> Candidate
    Candidate --> Result
```

MVP의 가용 수량은 별도 컬럼으로 저장하지 않고 계산한다.

```text
판매 가능한 전체 Room 수
- 선택 기간과 겹치는 활성 Block 수
= 가용 Room 수
```

`room.status`는 현재 운영 상태다. 미래 날짜의 예약 가능 여부는 ScheduleBlock의 기간 중첩으로 판단한다.

현재 Room이 입주 중이어도 사용자가 검색한 미래 기간에 Block이 겹치지 않으면 예약 후보가 될 수 있다.

---

## 17. HOLD와 이중 예약 방지 흐름

```mermaid
sequenceDiagram
    participant U as 사용자 웹
    participant API as Booking API
    participant DB as PostgreSQL
    participant PAY as 결제 서비스
    participant W as 만료 Worker

    U->>API: quote_id로 예약 시작
    API->>DB: 후보 Room 조회 및 잠금
    API->>DB: 가격·Block 중복 재검증
    API->>DB: HOLD Block 생성
    DB-->>API: hold_id, expires_at
    API-->>U: 홀드 완료

    U->>PAY: 결제 또는 승인
    PAY-->>API: 결제 결과 Webhook
    API->>DB: HOLD 재잠금 및 유효성 확인
    API->>DB: 같은 HOLD를 RESERVATION으로 전환
    API->>DB: Reservation CONFIRMED
    API-->>U: 예약 완료

    W->>DB: 만료 HOLD 조회
    W->>DB: HOLD 상태를 EXPIRED로 변경
```

필수 동시성 규칙:

- 후보 Room 선택과 HOLD 생성은 한 DB 트랜잭션으로 처리한다.
- 트랜잭션 안에서 Room을 잠그고 Block 중복을 다시 검사한다.
- PostgreSQL에서도 동일 Room의 활성 기간 중복을 금지한다.
- HOLD 만료시간은 기본 10~15분으로 둔다.
- 만료된 HOLD는 삭제하지 않고 `EXPIRED`로 기록한다.
- 결제 API 호출을 DB 트랜잭션 안에서 기다리지 않는다.
- 결제 Webhook과 예약 재시도는 `idempotency_key`로 중복 처리하지 않는다.
- 취소 시 Reservation 상태와 Block 해제를 같은 트랜잭션에서 처리한다.

---

## 18. 상태 전이

```mermaid
flowchart TB
    subgraph Product["RoomType 게시 상태"]
        PD["DRAFT"] --> PR["READY"]
        PR --> PP["PUBLISHED<br/>승인된 Snapshot만"]
        PP --> PU["UNPUBLISHED"]
        PU --> PP
        PU --> PA["ARCHIVED"]
    end

    subgraph Review["B2C 공개 검토 상태"]
        RN["NOT_SUBMITTED"] --> RIW["IN_REVIEW"]
        RIW --> RCA["CHANGES_REQUESTED"]
        RCA --> RIW
        RIW --> RAP["APPROVED"]
        RIW --> RRJ["REJECTED"]
    end

    subgraph HoldState["재고 Block 상태"]
        HA["ACTIVE HOLD"] --> HC["CONSUMED<br/>예약 Block 전환"]
        HA --> HE["EXPIRED"]
        HA --> HR["RELEASED"]
    end

    subgraph ReservationState["예약 상태"]
        RP["PENDING"] --> RC["CONFIRMED"]
        RP --> RX["EXPIRED"]
        RP --> RCN["CANCELLED"]
        RC --> RI["CHECKED_IN"]
        RC --> RCN
        RI --> RO["CHECKED_OUT"]
    end

    subgraph RoomState["Room 운영 상태"]
        RA["ACTIVE"] --> RM["OUT_OF_SERVICE"]
        RM --> RA
        RA --> RR["RETIRED"]
    end
```

상태 원칙:

- `Room.status`에는 예약됨·입주 중을 저장하지 않는다.
- Room의 운영 상태와 특정 기간의 가용성을 분리한다.
- `Room.sales_enabled`와 운영 상태를 분리한다.
- `PENDING → EXPIRED/CANCELLED` 시 HOLD도 해제한다.
- `PENDING → CONFIRMED` 시 HOLD를 예약 블록으로 전환한다.
- `CHECKED_IN` 시 실제 입주 시각을 기록한다.
- `CHECKED_OUT` 시 실제 퇴실 시각을 기록한다.

---

## 19. 공개·예약 가능 판정

상품 공개 가능:

```text
building.status = ACTIVE
AND room_type.publish_status = PUBLISHED
AND listing_publish_review.status = APPROVED
AND 필수 콘텐츠와 사진 존재
AND sales_enabled Room 1개 이상 존재
AND 유효한 RatePlan 존재
```

선택 기간 예약 가능:

```text
상품 공개 가능
AND RoomType.capacity >= guests
AND StayRule 충족
AND 적용 가능한 가격 존재
AND 선택 기간과 겹치지 않는 Room 존재
AND 활성 판매중지·정비 Block 없음
```

이 판정 로직은 화면별로 복사하지 않고 백엔드의 하나의 `sellable/bookable` 정책으로 관리한다.

---

## 20. 현재 DB 필드의 MVP 계약

| DB 필드 | 저장 계약 | 운영자 UI | 공개 웹 |
|---|---|---|---|
| `Building.infra` | 코드가 있는 JSONB 배열 | 공용시설 추가·정렬 | 건물 공용시설 |
| `Building.spots` | 장소·거리·도보시간 배열 | 주변 장소 등록 | 동네 안내 |
| `room_types.furniture` | 코드·수량·연결 공간 배열 | 가구 선택·수량 | 객실 가구 |
| `room_types.facility` | 안정적인 시설 코드 배열 | 시설 선택 | 객실 시설 |
| `room_types.floor_plan` | 이미지/PDF URL과 설명 | 업로드·교체 | 평면도 |
| `room_types.room_info` | 버전형 공간·콘텐츠 문서 | 구조 빌더 | 객실 상세 |
| `room.floor_information` | 층·전망·접근 메모 | 호실 정보 | 특정 호실 보장 시만 표시 |

추가 계약:

- `area`는 숫자형 `m²`를 원본으로 저장한다.
- 평은 프론트에서 `m² / 3.305785`로 계산해 함께 표시할 수 있다.
- `furniture`, `facility`, `infra`에서 검색 필터에 사용하는 항목은 안정적인 `code`를 가져야 한다.
- 자유 입력 설명은 표시용이며 검색·가격 계산에 사용하지 않는다.
- `floor_plan`에 객실 갤러리 사진을 섞지 않는다.
- 내부 메모는 `room_info` 공개 블록에 저장하지 않는다.

---

## 21. 최소 스키마 보완

현재 DB를 최대한 활용하되 다음 항목은 추가하거나 의미를 확정해야 한다.

### 21.1 RoomType 게시 상태

```text
room_types.publish_status

DRAFT
READY
PUBLISHED
UNPUBLISHED
ARCHIVED
```

스키마를 바로 변경하기 어려우면 MVP 임시안으로 `room_info._meta.publish_state`에 저장할 수 있으나, 장기적으로는 명시적인 컬럼을 권장한다.

### 21.2 Workspace 숙소 공개 승인

대시보드 사용과 Flexible Stay B2C 채널 공개를 분리한다.

```text
listing_publish_reviews.status

NOT_SUBMITTED
IN_REVIEW
CHANGES_REQUESTED
APPROVED
REJECTED
```

승인 레코드는 `workspace_id`, 검토 대상 Building/RoomType, 요청자, 검토자,
사유와 시각을 보존한다. 승인된 Snapshot만 공개 API에 노출한다.

### 21.3 RoomType 갤러리

```json
[
  {
    "url": "https://...",
    "alt": "객실 전체 모습",
    "role": "cover",
    "sort_order": 10
  }
]
```

객실 사진과 평면도는 분리한다.

### 21.4 Room 판매 상태

콘텐츠 공개와 실제 재고 포함 여부를 분리한다.

```text
room.status          = ACTIVE | OUT_OF_SERVICE | RETIRED
room.sales_enabled   = true | false
```

기존 `room.is_published`를 `sales_enabled` 의미로 사용할 수도 있지만 명칭을 명확히 하는 것이 좋다.

### 21.5 예약 예정 기간

다음 중 하나를 명확히 선택한다.

1. `reservation.check_in_date/check_out_date`를 불변 스냅샷으로 추가
2. 연결된 예약 ScheduleBlock의 시작·종료를 예약 기간의 유일한 기준으로 사용

두 값을 동시에 변경 가능한 기준으로 사용하면 안 된다.

### 21.6 견적

MVP 구현 방식:

- `price_quote`, `price_quote_line` 테이블
- 또는 가격·조건·만료시간을 포함한 서버 서명 Quote Token

최소 Quote 정보:

- quote_id
- building_id
- room_type_id
- check_in
- check_out
- guests
- rate_plan_id 또는 version
- 금액 상세
- 총액
- 통화
- expires_at

### 21.7 Block 중복 방지

활성 ScheduleBlock은 동일 Room에서 기간이 겹칠 수 없다.

모든 기간은 `[start_at, end_at)` 형태로 통일한다.

---

## 22. 필수 데이터 불변식

- Room은 정확히 하나의 RoomType을 참조한다.
- `room.building_id = room_type.building_id`여야 한다.
- 연결된 Workspace가 서로 같아야 한다.
- 건물 안에서 실제 호실번호가 중복되면 안 된다.
- RoomType의 `capacity`는 1 이상 정수다.
- RoomType의 `area`는 0보다 큰 m² 숫자다.
- 공간 구성의 ID는 RoomType 안에서 고유해야 한다.
- 가구·시설 코드는 중복될 수 없다.
- `(rate_plan_id, date)`의 CalendarDay는 하나만 존재한다.
- 같은 기간에 적용되는 활성 기본 RatePlan은 하나만 존재한다.
- `min_stay <= max_stay`여야 한다.
- 동일 Room의 활성 ScheduleBlock 기간은 겹칠 수 없다.
- 예약의 RatePlan은 예약 당시 RoomType과 일치해야 한다.
- 미래 예약이 있는 Room은 RoomType 변경·삭제가 불가능하다.
- 금액은 부동소수점이 아닌 정수 KRW 또는 고정소수점으로 저장한다.
- DB 시각은 UTC로 저장하고 숙박일 계산은 Building timezone을 사용한다.
- 운영자 변경과 ActivityLog 기록은 같은 트랜잭션에서 처리한다.

---

## 23. 디자인 방향

### 23.1 사용자 웹

맹그로브·아일라의 공간 중심 브랜딩과 Airbnb의 탐색·예약 UX를 결합한다.

주요 특성:

- 큰 공간 사진
- 건물과 동네의 스토리
- 개인 공간과 공용 공간의 명확한 구분
- 날짜·인원·가격이 유지되는 예약 카드
- 가격 상세와 취소 정책의 명확한 표시
- 모바일에서 하단 고정 예약 CTA

### 23.2 운영자 웹

이지램스의 정보 범위는 참고하되 복잡한 팝업 중심 운영 UI는 사용하지 않는다.

주요 특성:

- 왼쪽 고정 내비게이션
- 운영 홈은 요약·기본 그래프 중심의 12열 Bento Grid
- 표·캘린더·상태 Badge 중심
- 건물 단위 Context 유지
- RoomType과 Room을 다른 메뉴로 분리
- Drawer 또는 상세 페이지 기반 편집
- 명시적인 저장·검증·게시 상태
- 미저장 변경 경고
- 일괄 생성·일괄 상태 변경 지원

### 23.3 design-md 사용 원칙

- 색상·타이포·간격·radius를 디자인 토큰으로 먼저 정의한다.
- 공개 웹과 운영자 웹은 브랜드 토큰을 공유한다.
- 공개 웹은 사진과 여백을 넓게 사용한다.
- 운영자 웹은 동일 브랜드를 유지하되 밀도를 높인다.
- Airbnb 레퍼런스는 검색·달력·예약 카드·가격 상세의 UX 패턴에 사용한다.
- 레퍼런스 화면을 그대로 복제하지 않고 제품의 데이터 구조에 맞게 재구성한다.

---

## 24. MVP 구현 범위

### 24.1 반드시 포함

- Consumer 로컬 회원가입·로그인과 최소 `/account/bookings`
- 운영자 인증과 Workspace 권한
- PERSONAL/BUSINESS Workspace Onboarding
- Workspace/Building 기준 접근 제어
- 수동 `DASHBOARD_CORE` Entitlement와 기능 접근 검사
- Building 생성·수정
- RoomType 생성·복제·수정
- 구조화된 공간 빌더
- 가구·시설 관리
- 이미지·평면도 관리
- 실제 Room 일괄 생성과 타입 연결
- RatePlan과 StayRule
- CalendarDay 가격 예외
- 운영자 미리보기
- 게시 검증, 플랫폼 공개 승인과 공개
- 공개 검색
- Building/RoomType 상세
- 서버 견적
- 가용성 재검증
- 실제 Room HOLD
- 예약 생성과 확정
- 운영자 예약 목록과 상세
- Bento 운영 홈의 긴급 조치·KPI·확정 예약 재고·입주·퇴실 그래프
- 객실 운영의 객실 현황·예약 달력과 공유 필터
- 운영 홈에서 필터링된 예약·객실 업무 화면으로 이동하는 Deep Link
- ActivityLog

### 24.2 이후 단계

- 개인 프로필 고급 설정과 계정 복구 UX 확장
- 예약 변경·취소 자동화
- 계약서 전자서명
- PG 결제·부분취소·환불
- 청소 업무
- 유지보수 업무
- 게스트 CRM
- 정산
- 고급 대시보드 분석·수요 예측
- 프로모션 코드
- 대기 예약
- 채널 매니저
- 모바일 앱

---

## 25. 구현 순서

### Phase 1 — 기반

- 프로젝트 구조
- 공통 Identity, Consumer 로컬 회원가입·로그인
- Portal별 Session과 Redirect 정책
- Workspace 멤버십과 권한
- PERSONAL/BUSINESS Workspace Onboarding
- Building CRUD
- RoomType/Room 데이터 계약
- RoomType Schema 검증
- 디자인 토큰

### Phase 2 — 운영자 상품 빌더

- `/app/**` 운영자 App Shell과 Workspace 선택
- Building 편집
- RoomType 목록
- RoomType 빌더
- 실제 Room 일괄 생성
- 가격·규칙
- 미리보기
- 게시 검증과 공개 검토 요청

### Phase 3 — 공개 탐색

- `/ops/approvals` 최소 공개 검토
- 메인 검색
- 검색 결과
- Building 상세
- RoomType 상세
- 공개 Renderer

### Phase 4 — 예약 엔진

- Quote
- Availability
- Hold
- Guest 입력
- Reservation
- 중복 방지
- Hold 만료 Worker

### Phase 5 — 운영자 운영

- Bento 운영 홈 집계와 기본 그래프
- 예약 목록·상세
- 객실 현황·예약 달력 탭
- 운영 홈에서 필터링된 상세 화면으로 이동하는 Deep Link
- 취소와 상태 전이
- Room 판매중지·정비 Block
- ActivityLog

---

## 26. 개발 체크리스트

### 데이터

- [ ] RoomType과 Room의 책임이 분리되어 있는가?
- [ ] RoomType 구조 JSON Schema 버전이 있는가?
- [ ] RoomType 공개 상태가 있는가?
- [ ] 객실 갤러리와 평면도가 분리되어 있는가?
- [ ] Room 운영 상태와 판매 가능 여부가 분리되어 있는가?
- [ ] 가격 계산 순서가 고정되어 있는가?
- [ ] 확정 가격이 스냅샷으로 저장되는가?
- [ ] ScheduleBlock의 기간 중복 DB 제약이 있는가?
- [ ] Building timezone 기준으로 숙박일을 계산하는가?

### 운영자

- [ ] RoomType과 실제 Room이 다른 화면에 있는가?
- [ ] 공간 구조를 추가·삭제·정렬할 수 있는가?
- [ ] 전용/공용 공간을 선택할 수 있는가?
- [ ] 실제 공개 Renderer로 미리보기 하는가?
- [ ] 게시 전 필수정보를 검증하는가?
- [ ] 미래 예약이 있는 Room 변경을 차단하는가?
- [ ] 운영자 변경이 ActivityLog에 남는가?

### 사용자

- [ ] 로그인하지 않아도 객실 상세와 견적을 볼 수 있는가?
- [ ] 자체 이메일·비밀번호로 가입하고 이메일 소유 확인을 완료할 수 있는가?
- [ ] 예약 확정 전 Consumer 로그인을 완료하는가?
- [ ] `/account/bookings`에서 본인 예약만 확인할 수 있는가?
- [ ] 검색 조건이 상세·예약 화면까지 유지되는가?
- [ ] 검색 결과가 RoomType 단위인가?
- [ ] 실제 Room 정보가 공개되지 않는가?
- [ ] 예약 직전 가격과 재고를 다시 검증하는가?
- [ ] 가격 변경을 사용자에게 재확인시키는가?
- [ ] HOLD 만료시간이 보이는가?
- [ ] 예약 완료 URL에 내부 예약 ID가 노출되지 않는가?

### 보안·동시성

- [ ] Consumer, Operator, Platform Session과 Redirect 범위가 분리되는가?
- [ ] 운영자 API가 역할·Entitlement와 Workspace 소유권을 검사하는가?
- [ ] Workspace A 사용자가 Workspace B 데이터에 접근할 수 없는가?
- [ ] Workspace `OWNER | ADMIN`이 `/ops/**`에 접근할 수 없는가?
- [ ] 승인되지 않은 숙소가 공개 API에 노출되지 않는가?
- [ ] Room 선택과 HOLD 생성이 한 트랜잭션인가?
- [ ] 동일 Room의 활성 기간 중복을 DB에서도 막는가?
- [ ] API 재시도에 idempotency_key가 적용되는가?
- [ ] 결제 API를 DB 트랜잭션 안에서 기다리지 않는가?
- [ ] 취소 시 예약과 Block이 함께 변경되는가?

---

## 27. 최종 MVP 정의

이 프로젝트의 MVP는 다음 한 문장으로 정의한다.

> 개인 또는 회사 운영자가 Workspace 안에서 RoomType 상품·실제 Room 재고·가격을
> 구성하고, 사용자는 로그인 없이 탐색·견적을 확인한 뒤 로컬 계정으로 예약과 내
> 예약을 관리하며, 운영자는 운영 홈과 객실 운영에서 확정 예약 재고·입퇴실·판매
> 제한을 확인하고 처리할 수 있는 Co-living 웹서비스다.

---

## 28. 운영 업무 확장과 데이터 계약

이 절은 [정보구조 기준](OPERATOR_INFORMATION_ARCHITECTURE.md)에 따른 확장 방향과
데이터 계약을 정리한다. 메뉴의 목표 위치와 각 기능의 구현 완료 여부는 구분한다.
운영 업무는 정상 예약·입퇴실·청구, 고객 요청, 자동 생성 작업과 사람이 판단해야 하는
예외를 함께 다룬다. `예외`는 작업의 조건·유형이며 독립 상위 메뉴 이름으로 쓰지 않는다.

### 28.1 전체 화면 구조

공통 App Shell 안에서 네 영역을 제공한다. `운영 업무`와 `객실 관리`는 동등한
그룹이며, 기능이 준비되는 순서대로 하위 메뉴를 연결한다. 지점 선택은 화면 이동
후에도 유지하고 권한 범위 안에서 특정 지점 또는 전체 지점을 조회한다.

객실 관리에는 정책·자동화·판매 채널·연동도 유지한다. 계정·워크스페이스·구성원·
권한·서비스 구독은 계정 설정에서 다룬다. 세부 레이아웃은 UI/UX 문서를 참고한다.

### 28.2 운영 홈 확장 구성

운영 홈의 역할·구성은 [운영 홈 기준](OPERATOR_INFORMATION_ARCHITECTURE.md#3-운영-홈)을,
기존 보드·필터·집계 UI는 [UI/UX 설계](dashboard/DASHBOARD_UI_UX_DESIGN.md)를 참고한다.

후속 도메인이 준비되면 현재 Bento 아래에 다음 순서로 확장 카드를 검토한다.

1. `ExceptionTask`: 열린 예외, SLA 위험, 최근 처리율
2. `Payment`: 매출, 회수율, 연체 미수금
3. 계약 도메인: 종료 예정, 갱신 대기·위험
4. 다건물 컨텍스트: 건물별 운영 상태 비교

각 카드는 실제 데이터 소유권, 계산식, 권한, 상세 이동 화면이 확정된 뒤에만
추가한다. 데이터가 준비되기 전에는 추정값이나 비활성 Placeholder로 노출하지 않는다.

### 28.3 운영 업무의 요청·작업

기본 랜딩은 운영 홈을 유지한다. 기존 `/exceptions` 화면은 요청·작업의 출발점으로
참고하되, 정상적인 고객 요청·입퇴실 준비·내부 작업까지 처리 범위를 확장한다.
도메인 이름 `ExceptionTask`와 사용자에게 표시하는 메뉴 이름은 구분한다.

- 발생 계기: 고객 요청, 입퇴실 연계, 내부 작업.
- 조회: 전체·내 업무·미배정, 유형·우선순위·기한·진행 상태.
- 작업 기록: 대상 예약·고객·객실·청구·대화, 담당자·업체, 사진·메모, 처리 이력.
- 청소·수리: 별도 상위 메뉴가 아닌 작업 유형으로 제공하고 객실 준비 상태에 연결.
- 실제 예약 승인·수납·환불은 해당 업무 기능에서 처리하고 그 결과를 작업에 반영.
- 읽음·답변 완료·업무 완료를 구분하고 고객·업체 대화를 같은 작업에 연결.

목록이 비어 있다는 이유만으로 모든 운영 영역이 정상이라고 추정하지 않는다.
조회 범위와 데이터 연결 상태를 표시한다. 작업 상태·SLA·자동 조치·완료 결과의
구체적인 데이터 계약은 구현 단계에서 정한다.

### 28.4 기능 모듈 구성

목표 메뉴의 세부 기능은 [정보구조 기준](OPERATOR_INFORMATION_ARCHITECTURE.md)을 따른다.

| 영역 | 기능의 위치 |
|---|---|
| 예약·입퇴실·고객·계약 | 운영 업무의 예약 관리·입주·퇴실과 예약 상세 |
| 현장 작업·고객 요청 | 운영 업무의 요청·작업 |
| 고객·업체 대화·예약 전 문의 | 운영 업무의 메시지·문의 |
| 청구·수납·정산·지출 | 운영 업무의 금전 처리 메뉴 |
| 지점·객실·상품·재고 | 객실 관리의 지점·객실, 판매 상품·공개, 요금·재고 |
| 정책·자동화·채널·연동 | 객실 관리의 운영 정책·자동화, 판매 채널·연동 |
| 성과·추이·비교 | 분석·보고서 |

이 중 계약, 결제, 청소, 수리, 정산은 Notion `재설계 DB`의
`contract_document`, `reservation_charge`, `payment`, `cleaning_task`,
`maintenance_task`, `building_monthly_settlement`을 기반으로 확장한다.
민원, 채널, 마케팅, 위탁계약, 외주업체, 구독 플랜은 추가 데이터 모델이
필요하다.

### 28.5 기존 객실 화면의 예약 달력 계약

아래는 기존 객실 화면의 달력·쿼리 설계다. 경로는 현재 Route helper를 따르고,
운영 업무의 예약 달력 진입점에서도 같은 예약·재고 기록과 조회 조건을 재사용한다.
기존 `view=calendar`는 객실 현황 탭과 날짜·층·객실 타입·상태 필터를 공유한다.
기본 `range=month`는 일요일부터 토요일까지의
7열 월간 운영 달력이다. 고정 6주가 아니라 해당 월에 필요한 4~6개 주만 만들고,
날짜별 일정 Lane 수에 맞춰 주 행 높이를 확장한다.

- 예약은 체류 기간 Bar 대신 입주일과 퇴소일을 독립 일정으로 표시
- 진행 중인 예약은 날짜 Agenda에서 확인
- 활성 HOLD와 정비는 기간 Bar로 표시
- 판매 중지는 날짜 단위 일정으로 분리
- 이전·다음 달 날짜는 옅게 표시하고 일정 레이어를 월 경계에서 마스킹
- 날짜 선택 시 해당 날짜 Agenda를 열고, 일정 선택 시 선택 날짜를 유지한 채 Room Drawer를 엶
- Agenda 일정 선택 시 Agenda를 유지하고 우측 Room Drawer를 겹쳐 엶
- `range=14d|60d`에서는 행을 실제 Room, 열을 날짜로 하는 객실 Timeline으로 전환
- Timeline에서는 예약·HOLD·정비·판매 중지를 시작일부터 종료일까지 기간 Bar로 표시

캘린더 표시 기준은 `Room`, `Reservation`, `RoomScheduleBlock`이며 건물의
timezone을 기준으로 날짜 경계를 계산한다.

### 28.6 운영 홈 데이터 원천

MVP 운영 홈의 기본 데이터 원천은 `Room`, `Reservation`, `RoomScheduleBlock`이다.
결제·계약·현장 업무 데이터는 해당 도메인이 구현된 뒤 확장한다.

| 데이터 | 운영 홈 사용처 | 도입 시점 |
|---|---|---|
| `Room` | 전체 객실, 판매 가능 재고 | MVP |
| `Reservation` | 오늘 입주·퇴실, 현재 재실, 30일 확정 예약·가용 재고 | MVP |
| `RoomScheduleBlock` | 판매 중지·정비 재고 | MVP |
| `Payment` | 매출, 회수율, 연체 미수금 | 결제 도메인 구현 후 |
| `ExceptionTask` 또는 확장 작업 도메인 | 처리 대기, 긴급도, 기한·SLA | 요청·작업 데이터 연결 후 |
| `ContractDocument` 또는 계약 도메인 | 활성 계약, 만료·갱신 예정 | 계약 도메인 구현 후 |
| `CleaningTask` | 청소 대기 | 현장 업무 구현 후 |
| `MaintenanceTask` | 수리 대기 | 현장 업무 구현 후 |

참고 구현의 메인 대시보드는 별도의 대시보드 API를 호출하지 않고 서버
컴포넌트에서 Prisma 집계 쿼리 약 15개를 `Promise.all`로 동시에 실행한다.
목록 화면은 서버에서 Prisma를 직접 조회하고, 등록·처리 화면은 클라이언트에서
`/api/...`를 호출한다.

현재 프로젝트는 Nuxt 프론트엔드와 별도 백엔드 API 경계를 전제로 하므로,
위 구현 방식은 그대로 채택할 계약이 아니다. 홈 집계 API와 객실 운영 원시 데이터
API의 책임을 분리하고 실제 구현 시 다음 두 방식을 비교해 결정한다.

1. 화면에서 필요한 집계를 백엔드의 대시보드 전용 API가 반환
2. Nuxt 서버 계층에서 여러 도메인 API를 병렬 호출하여 화면 응답을 조합

어느 방식을 선택하더라도 KPI 계산식과 기준 timezone, 통화, 기간, 상태 필터는
서버에서 일관되게 관리해야 한다.

### 28.7 확장에 필요한 추가 데이터 계약

Notion `재설계 DB`에 정의된 테이블만으로 처리하기 어려운 확장 기능은 다음
데이터 계약을 추가로 검토한다.

- `ExceptionTask`: 예외 유형, 긴급도, SLA, 자동 조치, 담당자, 처리 결과
- `Complaint`: 민원 접수, 분류, 담당자, 응답·종결 이력
- `ChannelReservation`: 외부 채널, 외부 예약 ID, 동기화 상태, 충돌 상태
- `MarketingAutomation`: 자동화 조건, 실행 작업, 활성 상태
- `Campaign`, `Lead`: 캠페인과 리드 상태
- `Vendor`: 청소·수리 등 외주업체와 계약 정보
- `ManagementContract`: 건물 위탁계약과 수수료 규칙
- `SubscriptionPlan`: 조직별 구독 플랜과 사용 제한
- 운영비 원장: 청소 용역비, 현장관리자 인건비, 미화비 등 비용의 발생·승인·지급

### 28.8 참고 구현

외부 참고 프로젝트 루트:
`C:\Users\lenovo\Desktop\SLEXN\myp\flexible-stay-os`

- App Shell: `src/app/(dashboard)/layout.tsx`
- 사이드바: `src/components/layout/sidebar.tsx`
- 메인 대시보드: `src/app/(dashboard)/page.tsx`
- 예외 큐: `src/app/(dashboard)/exceptions/page.tsx`
- 예외 처리 카드: `src/app/(dashboard)/exceptions/exception-card.tsx`
- 운영 철학과 처리 규칙: `docs/OPERATIONS_LOGIC_v3.md`
