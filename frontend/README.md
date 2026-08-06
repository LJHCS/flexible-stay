# Flexible Stay Frontend

Nuxt 4 + TypeScript 기반의 단일 프론트엔드입니다. 하나의 코드베이스 안에서
서로 다른 URL과 권한 경계를 가진 세 포털을 운영합니다.

- Consumer (`/`): 숙소 탐색, 예약, 일반회원 계정
- Operator (`/app/**`): 개인 집주인·회사 운영자의 워크스페이스형 SaaS
- Ops (`/ops/**`): Flexible Stay 내부 직원용 운영 도구

기본값은 Mock Adapter이며 `NUXT_PUBLIC_AUTH_MODE=api`로 실행하면 FastAPI와
PostgreSQL 기반 로그인·회원가입을 사용합니다. 화면은 `pages`에서 URL만 담당하고,
제품 로직은 `features`에, 데이터 교체 경계는 `adapters`에 둡니다.

Consumer 회원가입은 1차 프로토타입 요구사항에 맞춰 현재 브라우저의
`localStorage`에만 저장됩니다. 비밀번호 원문 대신 salt를 포함한 Mock 해시를
보관하지만, 이 방식은 실제 서비스 인증을 대신하지 않습니다.

## 실행

```bash
cd /Users/igeonho/Desktop/flexible-stay/frontend
pnpm install
pnpm dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

포털별 데모 계정:

```text
일반회원  guest@flexiblestay.co.kr   / demo1234
운영자    manager@flexiblestay.co.kr / demo1234
내부직원  ops@flexiblestay.co.kr     / demo1234
```

## 주요 경로

- `/` 공개 홈
- `/stays` 공간 검색
- `/login` 일반회원 로그인
- `/account` 일반회원 마이페이지
- `/host` 운영자 상품 소개
- `/app/login` 운영자 로그인
- `/app/w/jinsung-stay/dashboard` 운영 홈
- `/app/w/jinsung-stay/reservations` 예약 관리
- `/app/w/jinsung-stay/rooms?view=calendar` 객실 운영
- `/app/w/jinsung-stay/buildings` 건물 관리
- `/app/w/jinsung-stay/listings` 공개 심사 요청
- `/ops/login` 내부 직원 로그인
- `/ops/dashboard` 서비스 운영 현황

기존 `/admin`과 `/admin/**` 주소는 북마크 호환을 위해 새 `/app` 주소로만
리다이렉트합니다. 기존 관리자 구현은 중복으로 유지하지 않습니다.

## 운영자 화면 Query 계약

운영 홈의 카드와 그래프는 아래 Query를 사용해 필터가 적용된 업무 화면으로
이동합니다. 날짜는 `YYYY-MM-DD` 형식만 허용하며 유효하지 않은 값은 적용하지
않습니다.

| 화면 | Query |
|---|---|
| 객실 운영 공통 | `view`, `date`, `floor`, `room_type`, `status`, `sellable`, `q`, `sort` |
| 예약 달력 전용 | `range` (`month` 기본, `14d`, `60d`) |
| 예약 목록 필터 | `reservation_id`, `activity_date`, `arrival_date`, `departure_date` |
| 예약 등록 사전 입력 | `room_id`, `check_in`, `check_out` |

예약 등록 화면은 Query로 전달된 객실과 날짜를 초기값으로 사용합니다. 현재는
프론트엔드 Mock 단계이므로 입력값 검증까지만 수행하며 예약을 DB에 저장하지
않습니다. 예약 목록과 객실 운영 화면도 새로고침 가능한 URL 상태를 시연하지만
실제 운영 데이터는 아닙니다.

예약 달력의 월간 보기는 일~토 7열 날짜 Grid입니다. 예약의 입주일·퇴소일은
독립 일정으로 표시하고, 진행 중인 예약은 날짜 Agenda에서 확인합니다. 활성
HOLD와 정비는 기간 Bar, 판매 중지는 날짜 단위 일정으로 표시합니다. 날짜를
선택하면 Agenda가 열리고 일정 또는 Agenda 항목을 선택하면 Room Drawer가
열립니다. 월간 툴바의 표시 일정 수는 원본 레코드 수가 아니라 입주일·퇴소일과
날짜 단위 Block으로 분해된 화면 엔트리 수입니다. `range=14d|60d`에서는 객실별
기간 Timeline으로 전환하며, Timeline의 빈 셀에서는 객실과 입주일이 채워진 예약
등록 화면으로 이동할 수 있습니다.

객실 상태와 판매 가능 필터는 `date`를 기준으로 대상 객실을 먼저 정한 뒤 그
객실의 기간 일정을 표시합니다. 따라서 월 안의 모든 날짜에 필터를 각각 다시
적용하는 방식은 아니며, 날짜 Agenda에도 현재 필터에 포함된 객실만 표시됩니다.

`status`는 선택 날짜의 대표 운영 상태를 필터링합니다. 반면
`sellable=true`는 `[입실일, 퇴실일)` 재고 기준으로 예약·HOLD·판매 제한이 없는
객실을 조회합니다. 따라서 퇴실 당일 객실은 대표 상태가 `move_out`이어도 당일
판매 가능 재고에는 포함될 수 있습니다.

## 인증 경계

Mock 어댑터는 JWT를 만들지 않습니다. access token 역할의 opaque 값은
클라이언트 어댑터 메모리에만 두고, localStorage에는 데모 principal ID만
저장합니다.

API 모드의 `FastApiIdentityAdapter`는 `csrf`, `login`, `signup`, `refresh`,
`me`, `logout` endpoint를 사용합니다. Access JWT는 브라우저 메모리에만 두고,
refresh token은 HttpOnly 쿠키, 변경 요청은 double-submit CSRF 토큰으로
보호합니다. JWT 서명과 비밀번호 검증은 서버에서만 수행합니다.

일반 사용자·운영자·내부 직원은 같은 Identity를 사용할 수 있지만 권한은 사용자
전역 `role`로 결정하지 않습니다. 운영자 접근은 `workspaceMemberships`, 내부
직원 접근은 `opsAccess`로 각각 검사합니다.

## 검증

```bash
pnpm test
pnpm typecheck
pnpm build
```




## 프로젝트 구조
frontend/
│
├─ package.json                         # 프론트 의존성, 개발·빌드·테스트 명령어
├─ nuxt.config.ts                       # Nuxt 설정, CSS, 런타임 환경값, SEO 기본값
├─ tsconfig.json                        # TypeScript 검사 설정
│
├─ public/                              # 빌드 과정 없이 그대로 제공하는 정적 파일
│  ├─ favicon.ico                       # 브라우저 파비콘
│  ├─ og.png                            # SNS 공유 이미지
│  └─ images/                           # 로고·숙소 이미지 등 정적 이미지
│
├─ app/                                 # Nuxt 프론트엔드 소스 루트
│  │
│  ├─ app.vue                           # 모든 페이지가 시작되는 최상위 컴포넌트
│  ├─ error.vue                         # 404·500 등 전역 오류 화면
│  │
│  ├─ assets/                           # Nuxt가 빌드할 CSS·폰트·이미지
│  │  └─ css/
│  │     ├─ main.css                    # 모든 CSS를 불러오는 진입 파일
│  │     ├─ tokens.css                  # 색상·간격·폰트·반경 등 디자인 토큰
│  │     ├─ reset.css                   # 브라우저 기본 스타일 초기화
│  │     ├─ public.css                  # 일반 예약 웹 전용 스타일
│  │     ├─ operator.css                # 운영자 대시보드 전용 스타일
│  │     └─ ops.css                     # 내부 운영 화면 전용 스타일
│  │
│  ├─ pages/                            # 파일 경로를 실제 URL로 만드는 폴더
│  │  │
│  │  │  # ─────────────────────────────────
│  │  │  # 일반 사용자 B2C 예약 웹
│  │  │  # ─────────────────────────────────
│  │  │
│  │  ├─ index.vue                      # / 메인 랜딩·숙소 검색 시작
│  │  ├─ login.vue                      # /login 일반회원 로그인
│  │  ├─ signup.vue                     # /signup 일반회원 회원가입
│  │  │
│  │  ├─ stays/
│  │  │  ├─ index.vue                   # /stays 숙소 검색 결과
│  │  │  └─ [buildingSlug]/
│  │  │     ├─ index.vue                # /stays/:slug 숙소 상세
│  │  │     └─ rooms/
│  │  │        └─ [roomTypeSlug].vue    # 객실 타입 상세
│  │  │
│  │  ├─ book/
│  │  │  └─ [buildingId]/
│  │  │     └─ [roomTypeId].vue         # 예약 날짜·인원·고객정보 입력
│  │  │
│  │  ├─ booking/
│  │  │  └─ [publicToken]/
│  │  │     └─ confirmation.vue         # 예약 완료·예약번호 안내
│  │  │
│  │  ├─ account/
│  │  │  ├─ index.vue                   # /account 마이페이지 홈
│  │  │  ├─ bookings/
│  │  │  │  ├─ index.vue                # 내 예약 목록
│  │  │  │  └─ [bookingId].vue          # 예약 상세·취소 요청
│  │  │  └─ profile.vue                 # 이름·연락처 등 개인 정보 관리
│  │  │
│  │  ├─ host/
│  │  │  └─ index.vue                   # 운영자 상품 소개·/app 가입 유도
│  │  │
│  │  ├─ terms.vue                      # 이용약관
│  │  ├─ privacy.vue                    # 개인정보 처리방침
│  │  └─ cancellation-policy.vue        # 예약 취소 정책
│  │
│  │  │  # ─────────────────────────────────
│  │  │  # 개인 집주인·회사 운영자 SaaS
│  │  │  # URL: /app/**
│  │  │  # ─────────────────────────────────
│  │  │
│  │  ├─ app/
│  │  │  ├─ index.vue                   # /app 로그인·워크스페이스 상태별 이동
│  │  │  ├─ login.vue                   # /app/login 운영자 로그인
│  │  │  ├─ signup.vue                  # /app/signup 운영자 회원가입
│  │  │  ├─ onboarding.vue              # 개인·회사 워크스페이스 생성
│  │  │  ├─ workspaces.vue              # 소속 워크스페이스 선택
│  │  │  │
│  │  │  └─ w/
│  │  │     └─ [workspaceSlug]/          # 현재 관리 중인 운영 단위
│  │  │        │
│  │  │        ├─ dashboard/
│  │  │        │  └─ index.vue          # 운영 현황·오늘 할 일·핵심 지표
│  │  │        │
│  │  │        ├─ reservations/
│  │  │        │  ├─ index.vue          # 예약 목록·검색·필터
│  │  │        │  ├─ new.vue            # 수동 예약 등록
│  │  │        │  └─ [reservationId].vue # 예약 상세·수정
│  │  │        │
│  │  │        ├─ buildings/
│  │  │        │  ├─ index.vue          # 운영 건물·숙소 목록
│  │  │        │  ├─ new.vue            # 신규 건물 등록
│  │  │        │  └─ [buildingId].vue   # 건물 상세·운영 설정
│  │  │        │
│  │  │        ├─ room-types/
│  │  │        │  ├─ index.vue          # 객실 타입 목록
│  │  │        │  ├─ new.vue            # 객실 타입 생성
│  │  │        │  └─ [roomTypeId].vue   # 객실 타입 상세·수정
│  │  │        │
│  │  │        ├─ rooms/
│  │  │        │  ├─ index.vue          # 전체 객실 상태·달력
│  │  │        │  └─ [roomId].vue       # 개별 객실 상태·일정
│  │  │        │
│  │  │        ├─ listings/
│  │  │        │  ├─ index.vue          # 메인 사이트 공개 상태 확인
│  │  │        │  └─ submit.vue         # 숙소 공개 심사 요청
│  │  │        │
│  │  │        ├─ members/
│  │  │        │  └─ index.vue          # 회사 직원·운영 구성원 초대·관리
│  │  │        │
│  │  │        ├─ settings/
│  │  │        │  ├─ index.vue          # 워크스페이스 기본 설정
│  │  │        │  └─ notifications.vue  # 알림 설정
│  │  │        │
│  │  │        └─ billing.vue           # 요금제·결제·사용 기능 확인
│  │
│  │  │  # ─────────────────────────────────
│  │  │  # Flexible Stay 내부 운영 도구
│  │  │  # URL: /ops/**
│  │  │  # ─────────────────────────────────
│  │  │
│  │  ├─ ops/
│  │  │  ├─ login.vue                   # /ops/login 내부 직원 로그인
│  │  │  ├─ dashboard.vue               # 전체 서비스 운영 현황
│  │  │  │
│  │  │  ├─ workspaces/
│  │  │  │  ├─ index.vue                # 가입한 개인·회사 목록
│  │  │  │  └─ [workspaceId].vue        # 워크스페이스 상세·이용 상태
│  │  │  │
│  │  │  ├─ users/
│  │  │  │  ├─ index.vue                # 일반회원·운영자 검색
│  │  │  │  └─ [userId].vue             # 사용자 상세·지원 이력
│  │  │  │
│  │  │  └─ listing-reviews/
│  │  │     ├─ index.vue                # 숙소 공개 심사 요청 목록
│  │  │     └─ [requestId].vue          # 검토·승인·수정 요청
│  │  │
│  │  │  # 기존 주소 호환용
│  │  │
│  │  └─ admin/
│  │     ├─ index.vue                   # /admin → /app 리다이렉트
│  │     └─ [...path].vue               # /admin/** → 대응하는 /app/** 이동
│  │
│  ├─ layouts/                          # 페이지의 공통 외곽 화면
│  │  ├─ default.vue                    # 일반 웹 헤더·본문·푸터
│  │  ├─ booking.vue                    # 예약 단계 전용 간소화 레이아웃
│  │  ├─ auth.vue                       # 로그인·회원가입 공통 레이아웃
│  │  ├─ operator.vue                   # 운영자 사이드바·상단바·본문
│  │  └─ ops.vue                        # 내부 직원용 사이드바·본문
│  │
│  ├─ middleware/                       # 페이지를 열기 전 실행하는 프론트 검사
│  │  ├─ consumer-auth.ts               # 일반회원 로그인 여부 확인
│  │  ├─ operator-auth.ts               # 운영자 로그인 여부 확인
│  │  ├─ workspace-context.ts           # 현재 워크스페이스 선택 상태 확인
│  │  ├─ ops-auth.ts                    # 내부 직원 화면 진입 확인
│  │  └─ safe-redirect.ts               # 외부 주소로 강제 이동하는 공격 방지
│  │
│  ├─ components/                       # 여러 페이지에서 공통 사용하는 UI
│  │  │
│  │  ├─ ui/                            # 업무 의미가 없는 기초 UI
│  │  │  ├─ UiButton.vue                # 공통 버튼
│  │  │  ├─ UiInput.vue                 # 공통 입력창
│  │  │  ├─ UiSelect.vue                # 공통 선택창
│  │  │  ├─ UiModal.vue                 # 공통 모달
│  │  │  ├─ UiTable.vue                 # 공통 테이블
│  │  │  ├─ UiBadge.vue                 # 상태 배지
│  │  │  ├─ UiPagination.vue            # 페이지 이동
│  │  │  ├─ UiLoadingState.vue          # 로딩 화면
│  │  │  ├─ UiEmptyState.vue            # 데이터가 없을 때
│  │  │  └─ UiErrorState.vue            # 오류·재시도 화면
│  │  │
│  │  ├─ brand/
│  │  │  ├─ BrandLogo.vue               # 브랜드 로고
│  │  │  └─ BrandWordmark.vue           # Flexible Stay 문자 로고
│  │  │
│  │  ├─ public/
│  │  │  ├─ PublicHeader.vue            # 일반 웹 상단 내비게이션
│  │  │  └─ SiteFooter.vue              # 일반 웹 푸터
│  │  │
│  │  ├─ operator/
│  │  │  ├─ OperatorSidebar.vue         # 운영자 전용 사이드바
│  │  │  ├─ OperatorHeader.vue          # 운영자 상단바
│  │  │  └─ WorkspaceSwitcher.vue       # 운영 워크스페이스 전환
│  │  │
│  │  └─ ops/
│  │     ├─ OpsSidebar.vue              # 내부 운영 전용 사이드바
│  │     └─ OpsHeader.vue               # 내부 운영 상단바
│  │
│  ├─ features/                         # 실제 제품 기능과 화면 로직
│  │  │
│  │  ├─ identity/                      # 세 포털이 공유하는 계정 기능
│  │  │  ├─ components/
│  │  │  │  ├─ LoginForm.vue            # 로그인 입력 폼
│  │  │  │  ├─ SignupForm.vue           # 회원가입 입력 폼
│  │  │  │  └─ PasswordField.vue        # 비밀번호 표시·숨김
│  │  │  ├─ composables/
│  │  │  │  ├─ useLoginForm.ts          # 로그인 폼 상태·제출
│  │  │  │  └─ useSignupForm.ts         # 회원가입 폼 상태·검증
│  │  │  ├─ validators/
│  │  │  │  └─ credentials.ts           # 이메일·비밀번호 검증
│  │  │  └─ types.ts                    # 로그인·가입 입력 타입
│  │  │
│  │  ├─ consumer/                      # 일반 예약 사용자 기능
│  │  │  ├─ stays/                      # 검색·숙소 목록·상세
│  │  │  ├─ booking/                    # 예약 입력·요약·완료
│  │  │  └─ account/                    # 내 예약·프로필
│  │  │
│  │  ├─ operator/                      # 개인·회사 운영자 기능
│  │  │  ├─ dashboard/                  # 운영 홈과 핵심 지표
│  │  │  ├─ reservations/               # 예약 관리
│  │  │  ├─ buildings/                  # 건물·숙소 관리
│  │  │  ├─ room-types/                 # 객실 타입 관리
│  │  │  ├─ rooms/                      # 객실 상태·달력 관리
│  │  │  ├─ listings/                   # 메인 사이트 공개 요청
│  │  │  ├─ members/                    # 구성원 초대·역할 표시
│  │  │  ├─ workspace/                  # 워크스페이스 생성·선택
│  │  │  └─ billing/                    # 요금제·결제 UI
│  │  │
│  │  └─ ops/                           # Flexible Stay 내부 기능
│  │     ├─ listing-review/              # 숙소 공개 심사
│  │     ├─ workspace-management/        # 운영 고객 관리
│  │     └─ user-support/                # 사용자 조회·지원
│  │
│  │  # 각 Feature 내부의 기본 구성 예시
│  │
│  │  # reservations/
│  │  # ├─ components/                  화면 컴포넌트
│  │  # ├─ composables/                 목록·필터·입력 상태
│  │  # ├─ mappers/                     원본 데이터를 화면 데이터로 변환
│  │  # ├─ mocks/                       백엔드 전 임시 데이터
│  │  # ├─ types.ts                     해당 기능 전용 타입
│  │  # └─ constants.ts                 상태·선택 옵션
│  │
│  ├─ composables/                      # 여러 Feature가 함께 사용하는 상태
│  │  ├─ useIdentity.ts                 # 현재 로그인 사용자·세션
│  │  ├─ useOperatorWorkspace.ts        # 현재 선택한 워크스페이스
│  │  ├─ usePortalNavigation.ts         # /, /app, /ops 간 화면 전환
│  │  └─ useBreakpoint.ts               # 반응형 화면 크기 상태
│  │
│  ├─ adapters/                         # Mock과 미래 API 연결을 분리하는 경계
│  │  │
│  │  ├─ identity/
│  │  │  ├─ auth-adapter.ts             # 로그인 기능의 공통 인터페이스
│  │  │  ├─ mock-auth-adapter.client.ts # 현재 프론트 Mock 로그인
│  │  │  └─ mock-auth-config.ts         # 데모 사용자 설정
│  │  │
│  │  ├─ consumer/
│  │  │  ├─ stay-adapter.ts             # 숙소 조회 기능 계약
│  │  │  ├─ booking-adapter.ts          # 예약 기능 계약
│  │  │  └─ mock-consumer-adapter.ts    # 일반 웹 Mock 데이터
│  │  │
│  │  ├─ operator/
│  │  │  ├─ reservation-adapter.ts      # 운영 예약 기능 계약
│  │  │  ├─ property-adapter.ts         # 건물·객실 기능 계약
│  │  │  └─ mock-operator-adapter.ts    # 운영자 Mock 데이터
│  │  │
│  │  └─ ops/
│  │     ├─ review-adapter.ts            # 숙소 심사 기능 계약
│  │     └─ mock-ops-adapter.ts          # 내부 운영 Mock 데이터
│  │
│  ├─ plugins/                          # Nuxt가 시작될 때 기능 등록
│  │  ├─ 01.auth-adapter.client.ts      # 인증 Adapter를 앱에 주입
│  │  └─ 02.data-adapters.client.ts     # Consumer·Operator Mock Adapter 등록
│  │
│  ├─ routes/                           # URL을 문자열로 흩뿌리지 않고 통합 관리
│  │  ├─ consumer-routes.ts             # 일반 웹 URL 생성
│  │  ├─ operator-routes.ts             # 운영자 URL 생성
│  │  └─ ops-routes.ts                  # 내부 운영 URL 생성
│  │
│  ├─ types/                            # 여러 기능에서 공유하는 공통 타입
│  │  ├─ identity.ts                    # 사용자·로그인 세션 타입
│  │  ├─ portal.ts                      # consumer·operator·ops 구분
│  │  ├─ workspace.ts                   # 워크스페이스·멤버십 타입
│  │  ├─ pagination.ts                  # 목록 페이지 공통 타입
│  │  └─ async-state.ts                 # loading·success·error 상태
│  │
│  └─ utils/                            # UI와 독립적인 순수 함수
│     ├─ format-date.ts                 # 날짜·시간 표시
│     ├─ format-currency.ts             # 금액 표시
│     ├─ normalize-email.ts             # 이메일 입력 정리
│     └─ safe-redirect.ts               # 허용된 내부 경로인지 검사
│
└─ tests/                               # 프론트 자동 테스트
   ├─ auth-flow.test.mjs                # 포털별 로그인 이동 테스트
   ├─ route-guards.test.mjs             # 미들웨어 접근 테스트
   ├─ workspace-routing.test.mjs        # 워크스페이스 선택 흐름
   └─ adapters.test.mjs                 # Mock Adapter 동작 테스트
