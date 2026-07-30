# 관리자 대시보드 UI/UX 설계

> 문서 상태: MVP 설계 초안  
> 작성일: 2026-07-30  
> 적용 대상: `/admin/dashboard`  
> 디자인 기준: `design-md/notion/DESIGN.md`의 운영 UI 적용 가능한 규칙

---

## 1. 문서 목적

현재 관리자 대시보드를 단순 KPI 요약 화면에서 다음 역할을 수행하는 운영
화면으로 확장한다.

1. 선택한 날짜의 객실 상태를 한눈에 파악한다.
2. 예약·입주·퇴실·청소·수리 상태를 객실 단위로 확인한다.
3. 객실 현황과 예약 캘린더를 같은 필터 조건으로 전환해서 본다.
4. 객실 또는 예약을 선택해 관련 업무를 바로 처리한다.

이 문서는 현재 MVP에서 구현할 UI/UX 기준을 정의한다. 예외 큐, 외부 채널,
마케팅, 정산 자동화 등 전체 운영 OS는 추후 확장 범위로 분리한다.

관련 상위 문서:

- [Co-living MVP 제품·프론트·예약 아키텍처](../CO_LIVING_MVP_PRODUCT_ARCHITECTURE.md)
- [Notion 재설계 DB](https://app.notion.com/p/398e08a9c1a280ad8b24fdbf3324928f)

관련 현재 코드:

- `frontend/app/pages/admin/dashboard/index.vue`
- `frontend/app/pages/admin/dashboard/dashboard.data.ts`
- `frontend/app/pages/admin/dashboard/dashboard.types.ts`
- `frontend/app/components/AdminMetric.vue`
- `frontend/app/components/AdminSidebar.vue`
- `frontend/app/layouts/admin.vue`

---

## 2. 핵심 UX 원칙

### 2.1 분석보다 운영

MVP 대시보드는 분석 차트를 많이 보여주는 화면이 아니다. 관리자가 지금
처리해야 하는 일과 객실 상태를 확인하고 관련 업무로 이동하는 화면이다.

### 2.2 선택 날짜가 화면의 기준

객실 상태, 예약 일정, 입주·퇴실 업무는 모두 사용자가 선택한 날짜를 기준으로
표시한다.

객실 현황과 예약 캘린더를 전환해도 다음 상태는 유지한다.

- 선택 날짜
- 층
- 객실 타입
- 객실 상태
- 객실 번호 검색어

### 2.3 중요한 기능은 숨기지 않는다

다음 기능은 자주 사용하므로 드롭다운 안에 숨기지 않는다.

- 객실 현황과 예약 캘린더 전환
- 이전 날짜·다음 날짜
- 오늘로 이동
- 예약 등록
- 긴급 알림과 오늘의 할 일

조건이 많거나 사용 빈도가 상대적으로 낮은 필터만 드롭다운으로 제공한다.

### 2.4 상태는 색상만으로 표현하지 않는다

모든 객실·예약 상태는 다음 세 가지를 함께 사용한다.

- 색상
- 아이콘
- 텍스트 라벨

---

## 3. DESIGN.md 적용 원칙

기준 문서:

- `design-md/notion/DESIGN.md`

Notion의 마케팅 화면을 그대로 복제하지 않는다. 운영 UI에 적합한 구조 규칙만
선별 적용한다.

### 3.1 적용할 규칙

| 구분 | 적용 기준 |
|---|---|
| 메인 배경 | `#f6f5f4` 계열의 회색 Surface |
| 카드 | 흰색, 1px Hairline, 12px Radius |
| 버튼·입력 | 8px Radius, 40~44px 높이 |
| 상태 배지 | Pill 형태 허용 |
| 기본 간격 | 4px 단위, 8px 중심 증분 |
| 카드 그림자 | 기본 카드에는 사용하지 않거나 매우 약하게 사용 |
| 드롭다운·모달 | 분명한 Elevation과 Shadow 사용 |
| 본문 | 14px 중심 |
| 보조 정보 | 12~13px |
| 제목 | 22~28px, Weight 600 |
| 탭 | 밑줄형 Segmented Tab 우선 |
| 포커스 | 2px Primary 색상 Outline |

### 3.2 적용하지 않을 규칙

- Notion 보라색을 Flexible Stay의 브랜드 색상으로 교체
- 네이비 Hero Band
- 48~80px 마케팅용 제목
- 장식용 점·와이어·일러스트
- 카드 전체에 강한 파스텔 배경 사용
- 대시보드 카드에 깊은 마케팅용 Shadow 사용

### 3.3 브랜드 색상 결정

Flexible Stay의 기존 색상을 유지한다.

| 역할 | 색상 |
|---|---|
| Primary | `#176b5b` |
| Primary Hover | `#0f584b` |
| Sidebar | `#123f37` |
| Brand Accent | `#f2c96d` |
| Canvas | `#ffffff` |
| Surface | `#f6f5f4` |
| Hairline | `#e5e3df` |
| Ink | `#1a1a1a` |
| Charcoal | `#37352f` |
| Muted | `#787671` |

상태 색상은 Notion 디자인의 Pastel Tint 개념만 가져와 사용한다.

---

## 4. 전체 화면 구조

### 4.1 App Shell

- 좌측: `224px` 고정 사이드바
- 우측: 회색 Surface의 메인 콘텐츠
- 메인 콘텐츠 좌우 여백: 데스크톱 `32px`
- 섹션 간 기본 간격: `24px`
- 카드 간격: `12~16px`
- 메인 콘텐츠는 달력 너비를 위해 고정 Max Width를 강제하지 않는다.

현재 `80px` 높이의 별도 상단 헤더는 제거하는 방향을 권장한다. 페이지 제목,
날짜, 주요 액션을 콘텐츠 내부의 Page Header로 이동한다.

사용자 정보와 로그아웃은 사이드바 하단에 유지한다. `고객 화면 보기`는
사이드바 하단의 보조 링크 또는 대시보드 Page Header의 Ghost Button으로
이동한다.

### 4.2 대시보드 콘텐츠 순서

| 순서 | 영역 | 목적 |
|---|---|---|
| 1 | Page Header | 건물·날짜·주요 작업 확인 |
| 2 | 긴급 알림 | 즉시 확인이 필요한 업무 |
| 3 | 오늘의 할 일 | 체크인·체크아웃·청소·수리 |
| 4 | 핵심 KPI | 점유율·판매 가능 객실·입주·매출 |
| 5 | View Tab과 필터 | 객실 현황·예약 캘린더 제어 |
| 6 | 객실 현황 또는 달력 | 선택한 View의 핵심 콘텐츠 |
| 7 | 빠른 작업 | 예약·고객·객실 등 등록 |

대시보드 첫 화면에서 객실 현황과 예약 캘린더를 동시에 세로로 쌓지 않는다.
사용자가 탭으로 전환하도록 하여 화면 밀도를 관리한다.

---

## 5. Page Header

### 5.1 표시 정보

왼쪽:

- 제목: `진성빌딩 운영 현황`
- 설명: `오늘의 객실과 예약 업무를 확인하세요.`

오른쪽:

- 이전 날짜 버튼
- 날짜 선택 버튼
- 다음 날짜 버튼
- `오늘` 버튼
- `예약 등록` Primary Button

### 5.2 건물 선택

MVP는 단일 건물을 기준으로 하므로 건물 드롭다운을 만들지 않는다.
`진성빌딩`을 제목에 고정 표시한다.

다건물 운영이 시작되면 제목의 건물명을 다음 형태의 드롭다운으로 전환한다.

- 현재 건물명
- 담당 건물 검색
- 최근 선택 건물
- `전체 건물`은 관리자 권한이 있을 때만 표시

### 5.3 날짜 선택

날짜는 일반 Select가 아니라 Date Picker Popover를 사용한다.

- 날짜 버튼을 누르면 월간 달력 Popover 표시
- 이전·다음 버튼은 하루 단위 이동
- `오늘` 버튼은 현재 날짜로 즉시 복귀
- 선택 날짜가 오늘이 아닐 때 `오늘` 버튼을 더 명확하게 표시

---

## 6. 긴급 알림과 오늘의 할 일

### 6.1 긴급 알림

다음처럼 즉시 판단이 필요한 항목만 표시한다.

- 예약 충돌
- 체크인 서류 미완료
- 연체 결제
- 청소 지연
- 수리로 인한 판매 불가

긴급 알림은 큰 카드 여러 개보다 한 줄 또는 두 줄의 Alert Strip으로 구성한다.

각 항목에는 다음 내용을 포함한다.

- 유형 아이콘
- 짧은 설명
- 건수
- 관련 화면으로 이동하는 링크

### 6.2 오늘의 할 일

다음 업무를 Compact Card 또는 Stat Button으로 표시한다.

- 오늘 체크인
- 오늘 체크아웃
- 청소 대기
- 수리 대기

각 항목을 선택하면 객실 현황과 달력이 해당 상태로 필터링된다.

---

## 7. 핵심 KPI

KPI는 현재처럼 4개 열을 유지하되 카드 높이와 여백을 줄인다.

MVP KPI:

1. 전체 점유율
2. 판매 가능 객실
3. 이번 달 입주
4. 이번 달 예상 매출

권장 스타일:

- 카드 Radius: `12px`
- 카드 Padding: `20px`
- Label: `13px / 600`
- Value: `28~32px / 600`
- 보조 정보: `12px`
- 기본 Shadow 없음
- 1px Hairline Border

숫자 전체에 Italic 스타일을 사용하지 않는다. 운영 수치는 동일한 숫자 폭을
지원하는 `font-variant-numeric: tabular-nums`를 적용한다.

KPI를 선택하면 관련 필터 또는 관리 화면으로 이동한다.

---

## 8. View 전환과 필터

### 8.1 View 전환

다음 두 View는 드롭다운이 아닌 밑줄형 Segmented Tab으로 표시한다.

- `객실 현황`
- `예약 캘린더`

활성 탭:

- Ink 색상
- Weight 600
- 하단 2px Primary 또는 Ink Border

비활성 탭:

- Muted 색상
- Border 없음

### 8.2 필터 UI 결정

| 필터 | UI 형태 | 기본값 |
|---|---|---|
| 층 | Filter Chip | 전체 |
| 객실 타입 | Single Select Dropdown | 전체 타입 |
| 객실 상태 | Checkbox Multi Select | 전체 상태 |
| 객실 번호 | Search Input | 빈 값 |
| 정렬 | Select Dropdown | 객실 번호순 |
| 달력 범위 | Segmented Control | 14일 |

층이 5개 이하일 때는 Filter Chip을 사용한다. 층이 많아지면 `층 선택`
드롭다운으로 전환한다.

선택된 필터는 제거 가능한 Filter Chip으로 표시한다.

- `4층 ×`
- `스탠다드 ×`
- `청소 중 ×`
- `필터 초기화`

모든 컨트롤의 높이는 `40~44px`, Radius는 `8px`로 통일한다.

---

## 9. 객실 현황 보드

### 9.1 그룹 구조

객실은 층별로 묶는다.

층 그룹 Header:

- 층 이름
- 전체 객실 수
- 재실
- 판매 가능
- 청소
- 수리

데스크톱에서는 한 줄에 3~4개 객실 카드를 배치한다.

### 9.2 객실 카드 정보

각 객실 카드에는 다음 정보만 표시한다.

- 객실 번호
- 객실 타입
- 현재 상태 배지
- 현재 입주자 또는 다음 예약자
- 현재 예약 기간
- 다음으로 처리할 업무

카드에서 너무 많은 계약·결제·고객 정보를 직접 보여주지 않는다. 상세 정보는
오른쪽 Drawer에서 제공한다.

### 9.3 객실 카드 스타일

- 흰색 Canvas
- 1px Hairline Border
- 12px Radius
- 16px Padding
- 기본 Shadow 없음
- Hover 또는 Keyboard Focus에서만 Level 1 Shadow
- 선택 시 2px Primary Border

상태는 카드 전체 색상 대신 다음 요소에만 적용한다.

- 카드 왼쪽의 3~4px 상태선
- 상태 아이콘
- 상태 배지
- 매우 옅은 배지 배경

### 9.4 객실 상태

| 상태 | 표시 의미 | 시각 처리 |
|---|---|---|
| 판매 가능 | 즉시 판매 가능 | Mint·Success |
| 예약 완료 | 미래 예약 존재 | Sky·Blue |
| 입주 예정 | 오늘 또는 가까운 날짜 입주 | Lavender |
| 재실 중 | 현재 투숙·거주 중 | Primary Green |
| 체크아웃 예정 | 선택 날짜에 퇴실 | Yellow·Warning |
| 청소 중 | 퇴실 후 청소 진행 | Purple·Lavender |
| 수리 중 | Maintenance 진행 | Rose·Error |
| 판매 중지 | 관리자 Block | Gray |

### 9.5 상태 우선순위

같은 날짜에 여러 상태가 겹치면 다음 순서로 대표 상태를 결정한다.

```text
수리·판매 중지
→ 청소 중
→ 체크아웃 예정
→ 재실 중
→ 입주 예정
→ 예약 완료
→ 판매 가능
```

대표 상태 외의 일정은 카드의 보조 라벨 또는 Drawer에서 확인한다.

---

## 10. 예약 캘린더

### 10.1 기본 구조

예약 캘린더는 객실별 가로 Timeline이다.

- 왼쪽 고정 열: 층, 객실 번호, 객실 타입
- 오른쪽: 날짜별 Grid
- 기본 범위: 14일
- 선택 범위: 7일, 14일, 월간
- 오늘 날짜: 세로 강조선
- 주말: 옅은 Surface 배경

### 10.2 일정 표시

다음 일정을 같은 Grid에 통합 표시한다.

- 예약 완료
- 입주 예정
- 재실
- 체크아웃
- 청소
- 수리
- 판매 중지
- 추후 외부 채널 예약

예약은 시작일부터 종료일까지 연결된 Bar로 표현한다.

Calendar Bar:

- 높이 `28~32px`
- Radius `6px`
- 일정 이름 또는 고객명
- 시작·종료 경계
- 상태 아이콘 또는 짧은 라벨

### 10.3 상호작용

- 객실명 선택: Room Drawer 열기
- 예약 Bar 선택: Reservation Drawer 열기
- 청소 Bar 선택: Cleaning Detail 열기
- 수리 Bar 선택: Maintenance Detail 열기
- 빈 날짜 셀 선택: 해당 객실과 날짜가 입력된 예약 등록 시작

MVP에서는 Drag & Drop으로 예약 기간을 변경하지 않는다. 기간 변경은 상세
Drawer 또는 예약 수정 화면에서 수행하며 충돌 검사를 거친다.

### 10.4 고정 영역

스크롤 시 다음 영역을 고정한다.

- 상단 날짜 Header
- 왼쪽 객실 정보 열
- 현재 날짜 Marker

---

## 11. 객실·예약 상세 Drawer

### 11.1 동작

객실이나 일정을 선택하면 화면 오른쪽에서 Drawer가 열린다.

- 데스크톱 폭: `400~440px`
- 모바일: 전체 화면 또는 Bottom Sheet
- 기존 필터와 스크롤 위치 유지
- 닫은 뒤 이전 선택 위치로 Focus 복귀

### 11.2 객실 Drawer

표시 정보:

- 객실 번호와 타입
- 현재 상태
- 현재 예약
- 다음 예약
- 입주자
- 체크인·체크아웃
- 청소 상태
- 수리 상태
- 최근 ActivityLog

상태별 주요 작업:

| 상태 | 주요 작업 |
|---|---|
| 판매 가능 | 예약 등록, 판매 중지 |
| 예약 완료 | 예약 보기, 체크인 준비 |
| 입주 예정 | 체크인 처리, 서류 확인 |
| 재실 중 | 예약·계약 보기, 체크아웃 처리 |
| 체크아웃 예정 | 체크아웃 완료, 청소 생성 |
| 청소 중 | 청소 상세, 청소 완료 |
| 수리 중 | 수리 상세, 수리 완료 |

### 11.3 예약 Drawer

표시 정보:

- 예약 상태
- 고객
- 객실
- 입주·퇴실 날짜
- 결제 상태
- 계약 상태
- 청소·점검 필요 여부

주요 작업:

- 예약 상세 보기
- 날짜 변경
- 객실 변경
- 체크인 처리
- 취소

취소처럼 되돌리기 어려운 작업은 확인 Dialog를 거친다.

---

## 12. 빠른 작업

빠른 작업은 하나의 드롭다운 안에 모두 숨기지 않는다.

다음 항목을 작은 Icon Button 또는 Action Tile로 제공한다.

- 예약 등록
- 입금 등록
- 고객 등록
- 객실 등록
- 청소 요청
- 수리 접수

단순 작업은 Modal 또는 Drawer를 사용하고, 입력 항목이 많거나 단계가 필요한
작업은 별도 페이지로 이동한다.

---

## 13. 빈 상태·로딩·오류

### 13.1 객실 없음

- 제목: `등록된 객실이 없습니다.`
- 설명: `객실을 등록하면 현황과 예약 일정을 확인할 수 있습니다.`
- 주요 작업: `객실 등록`

### 13.2 선택 조건에 결과 없음

- 제목: `조건에 맞는 객실이 없습니다.`
- 주요 작업: `필터 초기화`

### 13.3 예약 없음

- 빈 달력 Grid는 유지
- `예약 없음`이라는 큰 빈 상태로 Grid 전체를 대체하지 않음
- 빈 셀에서 예약 등록 가능

### 13.4 로딩

- KPI, 객실 카드, 달력 Row에 Skeleton 표시
- 전체 화면 Spinner 사용 금지
- 기존 Filter와 Header는 유지

### 13.5 오류

- 실패한 영역 안에서 Inline Error 표시
- `다시 시도` 버튼 제공
- 다른 정상 영역은 계속 사용 가능

---

## 14. 반응형 규칙

### 14.1 데스크톱

- 사이드바 `224px`
- 객실 카드 3~4열
- 오른쪽 Drawer
- 달력 가로 스크롤 허용

### 14.2 태블릿

- 사이드바를 축소하거나 상단 Navigation으로 전환
- 객실 카드 2열
- Filter 일부를 `필터` Popover에 통합
- Drawer 폭은 화면의 45~55%

### 14.3 모바일

- 객실 카드 1열
- 상세는 전체 화면 Sheet
- Filter는 Bottom Sheet
- 달력은 가로 스크롤
- 왼쪽 객실 열 고정
- 모든 Touch Target 최소 `44px`

---

## 15. 접근성 기준

- 주요 본문 최소 `14px`
- 보조 정보 최소 `12px`
- 텍스트와 배경 대비 WCAG AA 수준 확보
- 상태를 색상만으로 구분하지 않음
- 모든 객실 카드와 Calendar Bar를 Keyboard로 선택 가능
- `Enter` 또는 `Space`로 Drawer 열기
- `Escape`로 Popover·Drawer 닫기
- Drawer가 열리면 Focus Trap 적용
- Drawer가 닫히면 기존 Trigger로 Focus 복귀
- 날짜 이동 버튼에 명확한 `aria-label` 제공
- Calendar Bar에 고객명·객실·기간·상태를 포함한 Accessible Name 제공
- `prefers-reduced-motion`에서 Drawer Transition 최소화

---

## 16. Vue 컴포넌트 구조

권장 구조:

```text
app/components/admin/dashboard/
├─ DashboardPageHeader.vue
├─ DashboardAlertStrip.vue
├─ DashboardTaskSummary.vue
├─ DashboardMetricCard.vue
├─ DashboardViewTabs.vue
├─ RoomFilters.vue
├─ RoomStatusBoard.vue
├─ RoomStatusCard.vue
├─ RoomCalendar.vue
├─ RoomCalendarRow.vue
├─ RoomCalendarBar.vue
├─ RoomDetailDrawer.vue
├─ ReservationDetailDrawer.vue
├─ DashboardQuickActions.vue
└─ StatusBadge.vue
```

상태와 필터:

```text
app/composables/
├─ useDashboardFilters.ts
├─ useDashboardDate.ts
└─ useDashboardSelection.ts
```

대시보드 데이터:

```text
app/pages/admin/dashboard/
├─ dashboard.types.ts
├─ dashboard.data.ts
├─ dashboard.mapper.ts
└─ index.vue
```

페이지 컴포넌트는 배치와 데이터 연결만 담당한다. 객실 카드, 달력, 필터,
Drawer의 세부 스타일과 동작은 전용 컴포넌트로 분리한다.

---

## 17. 디자인 토큰 구현

현재 MVP에서는 Tailwind CSS 도입을 필수로 하지 않는다. 디자인 일관성을 위해
먼저 CSS Variable을 정의하고 Vue 컴포넌트에서 재사용한다.

권장 토큰:

```css
:root {
  --admin-primary: #176b5b;
  --admin-primary-hover: #0f584b;
  --admin-sidebar: #123f37;
  --admin-accent: #f2c96d;

  --admin-canvas: #ffffff;
  --admin-surface: #f6f5f4;
  --admin-surface-soft: #fafaf9;
  --admin-border: #e5e3df;
  --admin-border-strong: #c8c4be;

  --admin-ink: #1a1a1a;
  --admin-charcoal: #37352f;
  --admin-muted: #787671;

  --admin-radius-control: 8px;
  --admin-radius-card: 12px;
  --admin-radius-status: 9999px;

  --admin-space-1: 4px;
  --admin-space-2: 8px;
  --admin-space-3: 12px;
  --admin-space-4: 16px;
  --admin-space-5: 20px;
  --admin-space-6: 24px;
  --admin-space-8: 32px;
}
```

Tailwind CSS는 관리자 화면 전체를 동일한 Utility 규칙으로 재구성할 때 별도
결정한다. 대시보드 한 화면만을 위해 먼저 도입하지 않는다.

아이콘은 숫자 박스나 텍스트 기호 대신 `lucide-vue-next` 사용을 권장한다.

---

## 18. 프런트엔드 데이터 계약

MVP Mock 데이터도 실제 API 응답 형태를 고려해 구성한다.

```ts
type RoomOperationalStatus =
  | "available"
  | "reserved"
  | "move_in"
  | "occupied"
  | "move_out"
  | "cleaning"
  | "maintenance"
  | "blocked";

interface DashboardRoom {
  id: string;
  buildingId: string;
  roomTypeId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  status: RoomOperationalStatus;
  currentReservation?: DashboardReservationSummary;
  nextReservation?: DashboardReservationSummary;
  cleaningTask?: DashboardTaskSummary;
  maintenanceTask?: DashboardTaskSummary;
}

interface DashboardCalendarItem {
  id: string;
  roomId: string;
  kind:
    | "reservation"
    | "cleaning"
    | "maintenance"
    | "block";
  status: string;
  startAt: string;
  endAt: string;
  label: string;
}
```

추후 API 후보:

- `GET /api/v1/admin/dashboard/summary`
- `GET /api/v1/admin/dashboard/rooms?building_id=&date=`
- `GET /api/v1/admin/calendar?building_id=&from=&to=`
- `GET /api/v1/admin/rooms/{room_id}/operations`

프런트에서는 Mock과 실제 API를 교체할 수 있도록 Adapter 또는 Service 경계를
둔다.

---

## 19. MVP 구현 순서

### Phase 1 — 디자인 기반

- 관리자 디자인 토큰
- 사이드바 `224px`
- Page Header
- Button, Input, Select, Tab, Badge 공통 규칙

### Phase 2 — 객실 상태 모델

- Dashboard Room 타입
- 예약·Block·청소·수리 Mock 데이터
- 선택 날짜 기준 상태 계산
- 상태 우선순위

### Phase 3 — 객실 현황

- 공통 필터
- 층별 객실 그룹
- 객실 카드
- 빈 상태·로딩·오류

### Phase 4 — 예약 캘린더

- 7일·14일·월간 범위
- 고정 날짜 Header
- 고정 객실 열
- 예약·청소·수리·Block Bar

### Phase 5 — 상세 상호작용

- 객실 Drawer
- 예약 Drawer
- 상태별 작업 버튼
- 예약 등록 연결

### Phase 6 — 검증

- 데스크톱·태블릿·모바일
- Keyboard 탐색
- 색상 대비
- 긴 텍스트와 많은 객실
- 겹치는 예약·Block
- 시간대와 날짜 경계

---

## 20. MVP 제외 범위

다음 항목은 대시보드 MVP에서 제외한다.

- 실제 건물 평면도 좌표 기반 배치
- Calendar Drag & Drop 예약 변경
- 외부 채널 양방향 동기화
- 예외 큐와 SLA 자동화
- 실시간 WebSocket 갱신
- 고급 매출 분석 차트
- 다건물 전체 통합 Dashboard
- 사용자별 Dashboard Widget 편집

실제 평면도 UI가 필요해지면 다음 데이터가 추가로 필요하다.

- `floor_plan_id`
- `x`
- `y`
- `width`
- `height`
- `rotation`

MVP에서는 층별 객실 카드가 실제 평면도 역할을 대신한다.

---

## 21. 완료 기준

- 관리자가 선택 날짜의 모든 객실 상태를 확인할 수 있다.
- 객실 현황과 예약 캘린더가 같은 필터 상태를 공유한다.
- 예약·청소·수리·판매 중지를 서로 구분할 수 있다.
- 객실 또는 일정을 선택해 상세 Drawer를 열 수 있다.
- 주요 작업 화면으로 이동할 수 있다.
- 빈 상태·로딩·오류 상태가 존재한다.
- 데스크톱과 모바일에서 핵심 업무를 수행할 수 있다.
- 색상 없이도 상태를 구분할 수 있다.
- 현재 Mock 데이터가 추후 API 데이터로 교체 가능한 구조다.
