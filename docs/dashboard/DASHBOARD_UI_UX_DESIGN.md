# 운영자 운영 홈·객실 운영 UI/UX 설계

> 문서 상태: 기존 홈·객실 UI 상세 기준 및 2026-11-18 정보구조 반영
> 작성일: 2026-07-30
> 최종 개정일: 2026-11-18
> 적용 대상: `/app/w/:workspaceSlug/**` 운영자 화면
> 디자인 기준: `design-md/notion/DESIGN.md`의 운영 UI 적용 가능한 규칙

이 문서의 본문에 남아 있는 `/app/dashboard`, `/app/reservations`, `/app/rooms`는
초기 설계의 축약 경로다. 현재 Workspace 경로는 `/app/w/:workspaceSlug/...`이며
`frontend/app/routes/operator-routes.ts`를 따른다. 제품·계정·권한 기준은
[계정·포털·워크스페이스 아키텍처](../IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md)를
우선한다.

메뉴 이름·기능 책임·신규 화면의 범위는
[운영자 메뉴 구조와 화면별 역할](../OPERATOR_INFORMATION_ARCHITECTURE.md)을 우선한다.
아래의 보드·달력·드로어·Bento·데이터 계약은 기존 UI 상세 설계이며 현재 구현 완료의
증거가 아니다. 본문의 `객실 운영`은 현황·일정 기능을 지칭하며 독립 상위 메뉴 이름이 아니다.

---

## 1. 문서 목적

운영자 영역을 `운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`로 분리한다.

- 운영 홈: 최초 진입 화면. 지점이 없으면 등록 안내, 등록 이후에는 운영 현황 요약.
- 운영 업무: 예약 관리, 입주·퇴실, 요청·작업, 메시지·문의, 청구·수납, 정산·지출.
- 객실 관리: 지점·객실, 판매 상품·공개, 요금·재고, 운영 정책·자동화, 판매 채널·연동.
- 분석·보고서: 같은 운영 기록의 기간·지점별 자동 집계, 추이·비교와 보고서.

객실 관리는 기존 통합 관리의 새 이름이며 기능 범위를 유지한다. 명칭 변경을 이유로
정책·자동화·연동을 별도 설정으로 이동하지 않는다. 청소·수리는 요청·작업의 유형이고,
메시지·문의에는 고객 메시지·업체 메시지·문의 탭을 둔다.

운영 홈에는 전체 객실 카드 보드나 예약 달력을 직접 배치하지 않는다. 요약 카드와
그래프를 선택하면 해당 조건이 적용된 예약 관리 또는 객실 운영 화면으로 이동한다.

목표는 다음과 같다.

1. 로그인 직후 오늘의 긴급 조치와 업무량을 파악한다.
2. 기본 KPI와 운영 그래프로 현재 상태와 확정된 향후 흐름을 이해한다.
3. 요약 지표에서 필터링된 예약·객실 화면으로 이동한다.
4. 객실 현황과 예약 달력을 오갈 때 날짜·조회 조건을 유지한다.
5. 운영 현황·실제 처리·객실 관리·분석의 책임을 내비게이션에서 구분한다.

이 문서의 상세 UI·데이터 계약은 기존 MVP 범위를 중심으로 한다. 요청·작업,
메시지·문의, 정산·지출·연동의 목표 범위와 화면 간 연결은 정보구조 기준을 따른다.

관련 상위 문서:

- [운영자 메뉴 구조와 화면별 역할](../OPERATOR_INFORMATION_ARCHITECTURE.md)
- [계정·포털·워크스페이스 아키텍처](../IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md)
- [Co-living MVP 제품·프론트·예약 아키텍처](../CO_LIVING_MVP_PRODUCT_ARCHITECTURE.md)
- [Notion 재설계 DB](https://app.notion.com/p/398e08a9c1a280ad8b24fdbf3324928f)

초기 설계 당시 참고 코드(현재 경로로 사용하지 않음):

- `frontend/app/pages/admin/dashboard/index.vue`
- `frontend/app/pages/admin/dashboard/dashboard-home.data.ts`
- `frontend/app/pages/admin/dashboard/dashboard-home.types.ts`
- `frontend/app/components/AdminMetric.vue`
- `frontend/app/components/AdminSidebar.vue`
- `frontend/app/layouts/admin.vue`

현재 소스와 목표 메뉴의 대응은 정보구조 문서의 이행 참고표를 따른다.

---

## 2. 핵심 UX 원칙

### 2.1 분석보다 운영 판단

MVP 운영 홈은 BI 분석 화면이 아니다. 운영자가 지금 처리해야 할 일, 현재 객실
상태, 확정 예약으로 이미 결정된 향후 객실 흐름을 확인하고 관련 업무로 이동하는
화면이다. 아래 상세 설계에서는 30일 확정 예약·가용 재고와 7일 입주·퇴실의 두 그래프를
다룬다. 금전·계약·작업 등 추가 요약은 정보구조 기준과 실제 연결 데이터에 맞춰 확장한다.

각 단일 지표 카드와 그래프는 하나의 운영 질문에 답하고 하나의 다음 행동만
제공한다. 긴급 조치나 오늘의 할 일처럼 목록형 카드에서는 각 목록 항목이 하나의
Primary Action을 갖는다. 원인 분석이나 상세 편집은 예약 관리 또는 객실 운영으로
넘긴다.

### 2.2 페이지별 시간 기준을 분리한다

운영 홈은 `오늘`을 기준으로 하며 전역 날짜 탐색 컨트롤을 두지 않는다. 7일·30일
같은 기간은 해당 카드 제목과 툴팁에 명시한다.

객실 현황·일정 화면은 선택 날짜를 조회 컨텍스트로 사용한다. 분석·보고서는 별도의
기간·지점 조건을 사용한다. 객실 현황과 예약 달력 탭을
전환해도 다음 상태를 유지한다.

- 선택 날짜
- 층
- 객실 타입
- 객실 상태
- 객실 번호 검색어

상태는 URL Query에 보존하여 새로고침, 링크 공유, 뒤로 가기에서도 복원한다.

### 2.3 중요한 기능은 숨기지 않는다

다음 기능은 자주 사용하므로 드롭다운 안에 숨기지 않는다.

- 운영 홈의 예약 등록, 긴급 조치, 오늘의 할 일
- 객실 운영의 객실 현황·예약 달력 전환
- 객실 운영의 이전 날짜·다음 날짜·오늘로 이동

데스크톱에서 두 View를 드롭다운에 숨기지 않는다. 드롭다운은 건물, 객실 타입,
상태, 정렬처럼 값을 선택하는 필터에만 사용한다. 모바일에서는 공간 제약 때문에
두 탭을 Select로 축약할 수 있다.

### 2.4 상태는 색상만으로 표현하지 않는다

모든 객실·예약 상태는 다음 세 가지를 함께 사용한다.

- 색상
- 아이콘
- 텍스트 라벨

### 2.5 Bento는 장식이 아니라 우선순위다

Bento Grid는 순서와 강조로 업무 우선순위를, Span으로 정보 밀도를 표현한다.
큰 그래프가 긴급 업무보다 중요하다는 뜻은 아니다. 크기와 모양을 장식적으로
제각각 만들지 않고 다음 세 카드 계열만 사용한다.

- 작은 KPI 카드
- 큰 그래프 카드
- 업무·상태 목록 카드

카드 안에 다시 카드를 중첩하지 않는다. Radius, Border, Gap을 통일하고 강한
배경색은 긴급 알림과 상태 배지에만 사용한다.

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
| 운영 홈 Grid | 데스크톱 12열, 태블릿 6열, 모바일 1열 |
| 카드 Span | 알림 12열, KPI 각 3열, 주요 그래프 8열, 보조 영역 4~6열 |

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
- 운영 홈 콘텐츠: `max-width: 1440px` 안에서 12열 Bento Grid 사용
- 객실 운영의 예약 달력: 가로 공간을 최대한 사용하고 필요 시 가로 스크롤 허용

현재 `80px` 높이의 별도 상단 헤더는 제거하는 방향을 권장한다. 페이지 제목,
날짜, 주요 액션을 콘텐츠 내부의 Page Header로 이동한다.

사용자 정보와 로그아웃은 사이드바 하단에 유지한다. `고객 화면 보기`는
사이드바 하단의 보조 링크 또는 운영 홈 Page Header의 Ghost Button으로
이동한다.

사이드바의 목표 구조는 다음과 같다. 세부 기능은 정보구조 기준에 정의한다.

```text
운영 홈

운영 업무
├─ 예약 관리
├─ 입주·퇴실
├─ 요청·작업
├─ 메시지·문의  (고객 메시지 / 업체 메시지 / 문의)
├─ 청구·수납
└─ 정산·지출

객실 관리
├─ 지점·객실
├─ 판매 상품·공개
├─ 요금·재고
├─ 운영 정책·자동화
└─ 판매 채널·연동

분석·보고서

하단
├─ 계정·조직 설정  구현 시 노출
└─ 사용자·로그아웃
```

`운영 업무`와 `객실 관리`는 동등한 펼침 그룹이다. 그룹 제목은 펼침·접힘을,
하위 메뉴는 이동을 담당한다. 실제 기능이 준비되는 순서대로 노출하고, 지점 선택과
조회 조건을 화면 간 유지한다. 요청·작업은 기존 예외 큐·업무함의 역할을 모은다.

### 4.2 운영 홈 Bento 구성

| 순서 | 영역 | Desktop Span | 운영 질문 |
|---|---|---:|---|
| 1 | Page Header | 12/12 | 언제 갱신된 정보이며 주요 액션은 무엇인가? |
| 2 | 긴급 조치 Strip | 12/12 | 지금 바로 처리할 예외가 있는가? |
| 3 | 핵심 KPI 4개 | 각 3/12 | 오늘 상태를 숫자로 어떻게 요약할 수 있는가? |
| 4A | 향후 30일 확정 예약·가용 재고 | 8/12 | 확정 예약 기준으로 언제 객실이 부족하거나 남는가? |
| 4B | 오늘의 할 일 | 4/12 | 오늘 완료해야 할 업무는 무엇인가? |
| 6 | 향후 7일 입주·퇴실 추이 | 6/12 | 특정 날짜에 업무가 몰리는가? |
| 7 | 현재 객실 상태 요약 | 6/12 | 판매 가능·재실·정비 객실 구성은 어떤가? |

운영 홈에는 전체 객실 카드, 객실 필터, 예약 달력, 상세 Drawer를 배치하지 않는다.
각 영역은 올바른 필터 Query가 적용된 예약 관리 또는 객실 운영으로 연결한다.

Bento는 운영 홈에만 사용한다. 객실 현황 보드, 예약 달력, 예약 목록, 객실 타입
빌더는 반복 탐색과 편집 효율이 중요하므로 각각 Grid, `월간 Calendar + Timeline`,
Table, Form 패턴을 사용한다.

데스크톱 `1440×900` 기준 첫 Viewport에서 Page Header, 긴급 조치, KPI 4개,
오늘의 할 일과 30일 확정 예약 그래프의 주요 영역이 보여야 한다. 이를 위해
Header와 KPI 카드를 불필요하게 크게 만들지 않는다.

---

## 5. Page Header

### 5.1 운영 홈 Header

왼쪽:

- 제목: `운영 홈`
- 설명: `오늘 처리할 업무와 향후 객실 흐름을 확인하세요.`

오른쪽:

- 마지막 갱신 시각
- `새로고침` Secondary Button
- `예약 등록` Primary Button → `/app/reservations/new`

### 5.2 건물 선택

MVP는 단일 건물을 기준으로 하므로 건물 드롭다운을 만들지 않는다. 현재 건물
`진성빌딩`은 사이드바 하단에만 표시하고 Page Header에서 반복하지 않는다.

다건물 운영이 시작되면 사이드바 하단의 현재 건물 영역을 다음 형태의 드롭다운으로
전환한다.

- 현재 건물명
- 담당 건물 검색
- 최근 선택 건물
- `전체 건물`은 운영자 권한이 있을 때만 표시

### 5.3 객실 운영 Header의 날짜 선택

날짜 선택은 `/app/rooms`에서만 제공한다. 일반 Select가 아니라 Date Picker
Popover를 사용한다.

- 날짜 버튼을 누르면 월간 달력 Popover 표시
- 이전·다음 버튼은 하루 단위 이동
- `오늘` 버튼은 현재 날짜로 즉시 복귀
- 선택 날짜가 오늘이 아닐 때 `오늘` 버튼을 더 명확하게 표시

---

## 6. 긴급 조치와 오늘의 할 일

### 6.1 긴급 조치

다음처럼 즉시 판단이 필요한 항목만 표시한다.

- 확정 예약·HOLD·ScheduleBlock 충돌
- 오늘 미처리 입주·퇴실
- 만료가 임박했지만 해제되지 않은 활성 HOLD
- 종료 시각이 지났지만 활성 상태인 정비·판매 중지 Block

긴급 알림은 큰 카드 여러 개보다 한 줄 또는 두 줄의 Alert Strip으로 구성한다.

각 항목에는 다음 내용을 포함한다.

- 유형 아이콘
- 짧은 설명
- 건수
- 기한 또는 발생 시각
- 심각도
- 다음 행동과 관련 화면 링크

항목을 선택하면 업무 성격에 따라 이동한다.

- 예약·HOLD 충돌, 미처리 입주·퇴실 → 필터링된 예약 관리
- 비정상 중복·종료 시각 초과 Block → 필터링된 객실 운영

청소·수리 Task, 체크인 서류, 결제, 계약 도메인이 구현되면 각 소스에서 판정할 수
있는 긴급 조치를 추가한다. 필드가 없는 상태를 화면에서 추정해 만들지 않는다.

항목이 없으면 `현재 즉시 처리할 긴급 항목이 없습니다.`를 표시한다.

### 6.2 오늘의 할 일

다음 업무를 Compact Card 또는 Stat Button으로 표시한다.

- 오늘 입주
- 오늘 퇴실
- 오늘 시작하는 정비·판매 중지 Block
- 오늘 종료하는 정비·판매 중지 Block

각 항목을 선택하면 업무 성격에 따라 필터링된 예약 관리 또는 객실 운영으로
이동한다. 단순히 현재 페이지 아래의 객실 보드를 조작하지 않는다.

---

## 7. 핵심 KPI

KPI는 Bento Grid 안에 동일 크기의 Compact Metric 카드 4개로 배치한다.

MVP KPI:

1. 현재 재실률
2. 오늘 판매 가능 객실
3. 오늘 이동 건수(입주·퇴실 합계)
4. 향후 30일 평균 확정 점유율

점유율의 분자·분모를 툴팁이나 상세 설명에 표시한다.

- 현재 재실률 = 현재 `CHECKED_IN` 객실 / 오늘 운영 가능 객실
- 관리 대상 객실 = `RETIRED`를 제외한 실제 Room
- 오늘 운영 가능 객실 = 관리 대상 객실 - 오늘 판매 제한 객실
- 오늘 판매 가능 객실 = 운영 가능 객실 - 확정 점유 객실 - 활성 HOLD 객실
- 30일 평균 OTB 점유율 = 현재 확정 예약 객실박 / 향후 30일 운영 가능 객실박

`OTB(On The Books)`는 현재 확정된 예약 스냅샷이며 통계적 수요 예측이 아니다.
매출, 회수율, 계약 갱신 위험은 실제 결제·계약 데이터가 준비된 뒤 추가한다.

`현재 재실률`은 체크인 완료 객실만 포함하고, 30일 그래프의 오늘 막대는 아직
체크인하지 않은 `CONFIRMED` 예약까지 포함한다. 두 수치는 목적과 명칭이 다르며
동일한 값으로 맞추지 않는다.

기준 시각에 아직 `CHECKED_IN`인 당일 퇴실 객실은 현재 재실률에 포함한다.
반면 일별 재고는 `[입실일, 퇴실일)`을 사용하므로 같은 객실이 그날의 판매 가능
재고에도 포함될 수 있다. 현재 시점의 점유와 하루 단위의 판매 재고를 하나의
대표 객실 상태로 대신 집계하지 않는다.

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

숫자는 클릭 가능한 경우에만 링크 스타일을 사용한다. 선택하면 해당 Query가
적용된 예약 관리 또는 객실 운영으로 이동한다. 각 카드에는 기준일, 기간, 단위를
표시하고 API는 포맷된 문자열이 아닌 숫자 원값과 분자·분모를 반환한다.

`오늘 이동 건수` 카드의 Primary Action은 하나다.

```text
/app/reservations?activity_date=YYYY-MM-DD
```

카드 안에는 입주와 퇴실의 세부 건수를 비상호작용 보조 정보로 표시한다.

### 7.1 향후 30일 확정 예약·가용 재고

운영 홈의 가장 큰 그래프다. 오늘부터 30일 동안 날짜별 관리 대상 객실 수를 다음 네
상호 배타적 상태의 누적 막대로 표시한다.

1. 판매 제한: `sales_enabled=false`, `OUT_OF_SERVICE`, 정비·운영자 Block
2. 확정 점유: `CONFIRMED` 또는 `CHECKED_IN` 예약이 `[check_in, check_out)`에 포함
3. 활성 HOLD: 아직 확정 예약은 아니지만 현재 판매할 수 없는 객실
4. 판매 가능: 위 세 조건에 해당하지 않는 객실

`RETIRED` Room은 관리 대상 객실과 점유율 분모에서 제외한다. `PENDING`,
`CANCELLED`, `EXPIRED`, `CHECKED_OUT` 예약은 확정 점유에 포함하지 않는다.

날짜별 분류 우선순위는 `판매 제한 → 확정 점유 → 활성 HOLD → 판매 가능`이다.
네 상태의 합은 날짜별 관리 대상 객실 수와 같아야 한다. 예약·HOLD·Block이
비정상적으로 겹치면 우선순위로만 조용히 숨기지 않고 `conflictCount`와 긴급
조치에 별도로 노출한다.

확정 예약에 연결된 예약 ScheduleBlock은 같은 재고 점유를 나타내므로 중복이나
충돌로 세지 않는다. 연결 관계가 다른 활성 HOLD·정비·운영자 Block이 겹친 경우만
충돌로 판정한다.

30일 평균 OTB 점유율의 분자는 `확정 점유 객실박`, 분모는 `관리 대상 객실박 -
판매 제한 객실박`이다. 활성 HOLD는 확정 점유 분자에는 포함하지 않지만 운영 가능
분모에는 포함한다.

그래프 제목과 툴팁에는 `현재 확정 예약 기준`을 표시한다. `예측`, `수요 예측`,
`예상 점유율`이라는 표현을 사용하지 않는다. 날짜 막대를 선택하면 다음과 같이
이동한다.

```text
/app/rooms?view=calendar&date=YYYY-MM-DD
```

### 7.2 향후 7일 입주·퇴실 추이

날짜별 입주 건수와 퇴실 건수를 나란한 막대로 비교한다. 업무 집중일을 찾는 것이
목적이며 청소 완료 건수나 `턴오버`를 같은 지표로 합치지 않는다.

`CONFIRMED`, `CHECKED_IN`, `CHECKED_OUT` 예약의 `check_in`, `check_out` 날짜를
기준으로 집계하고 `PENDING`, `CANCELLED`, `EXPIRED`는 제외한다. Building
timezone과 `[check_in, check_out)` 규칙을 사용한다.

- 입주 막대 선택 → `/app/reservations?arrival_date=YYYY-MM-DD`
- 퇴실 막대 선택 → `/app/reservations?departure_date=YYYY-MM-DD`
- 범례, Tooltip, 화면 판독용 수치 요약을 함께 제공

### 7.3 현재 객실 상태 요약

판매 가능, 재실, 입주 예정, 체크아웃 예정, 정비·판매 중지의 현재 건수를
Compact List 또는 단일 분포 그래프로 표시한다. 상태를 선택하면 다음과 같이
객실 현황 탭으로 이동한다.

```text
/app/rooms?view=status&date=YYYY-MM-DD&status=blocked,maintenance
```

---

## 8. 객실 운영 화면의 View 전환과 필터

아래는 기존 객실 화면의 탭·쿼리 계약이다. 최신 메뉴에서 객실 현황은 객실 관리,
예약 달력은 운영 업무에서 연결하며 기존 컴포넌트·조회 조건을 재사용한다.
탭의 상세 설계가 별도의 상위 `객실 운영` 메뉴를 뜻하지 않는다.

### 8.1 View 전환

`객실 운영`은 `/app/rooms`에서 제공한다. 다음 두 View는 데스크톱에서
드롭다운이 아닌 밑줄형 Segmented Tab으로 표시한다.

- `객실 현황`
- `예약 달력`

권장 URL은 다음과 같다.

- `/app/rooms?view=status`
- `/app/rooms?view=calendar`

두 탭은 날짜, 층, 객실 타입, 상태, 검색어를 공유한다. URL Query에 상태를
보존하고 `view`가 없으면 `status`를 기본값으로 사용한다.

모바일에서 탭을 Native Select로 축약할 때는 `보기 방식` Label을 항상 제공하고
값 변경 시 같은 `view` Query를 갱신한다. 데스크톱 Tab과 모바일 Select를 동시에
접근성 트리에 노출하지 않는다.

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
| 달력 범위 | Select Dropdown | 월간 |

층이 5개 이하일 때는 Filter Chip을 사용한다. 층이 많아지면 `층 선택`
드롭다운으로 전환한다.

선택된 필터는 제거 가능한 Filter Chip으로 표시한다.

- `4층 ×`
- `스탠다드 ×`
- `정비 중 ×`
- `필터 초기화`

모든 컨트롤의 높이는 `40~44px`, Radius는 `8px`로 통일한다.

### 8.3 URL Query 계약

| Query | 값 | 적용 범위 |
|---|---|---|
| `view` | `status`, `calendar` | 두 탭 |
| `date` | `YYYY-MM-DD` | 두 탭의 선택 날짜 |
| `floor` | 층 코드 | 두 탭 |
| `room_type` | 객실 타입 ID | 두 탭 |
| `status` | 쉼표로 구분한 파생 상태 | 두 탭 |
| `sellable` | `true` | 두 탭 |
| `q` | 객실 번호 검색어 | 두 탭 |
| `sort` | `room_number`, `floor`, `status` | 두 탭 |
| `range` | `14d`, `month`, `60d` | 예약 달력만 |

다중 상태는 중복을 제거한 뒤 정렬하여 `status=blocked,maintenance`처럼 직렬화한다.
`status`는 두 탭 모두 `date` 시점에 계산한 객실 대표 상태로 객실 Row를 필터링한다.
`sellable=true`는 대표 상태와 별개로 `[입실일, 퇴실일)` 재고 규칙을 적용하여
예약·HOLD·판매 제한이 없는 객실만 필터링한다. 따라서 퇴실 당일 객실은
`status=move_out`이면서 동시에 판매 가능 재고일 수 있다. 운영 홈의 판매 가능
KPI는 `status=available`이 아니라 이 Query로 이동해야 상세 건수가 일치한다.
예약 달력의 기간 안에 존재하는 일정 종류를 거르는 필터가 필요해지면 별도
`event_kind` Query를 사용한다.

---

## 9. 객실 현황 보드

객실 현황은 `/app/rooms`의 기본 탭이다. 운영 홈의 요약 카드에서 진입한 경우
URL Query에 포함된 날짜와 상태 필터를 적용한다.

### 9.1 그룹 구조

객실은 층별로 묶는다.

층 그룹 Header:

- 층 이름
- 전체 객실 수
- 재실
- 판매 가능
- 정비·판매 중지

데스크톱에서는 한 줄에 3~4개 객실 카드를 배치한다.

### 9.2 객실 카드 정보

각 객실 카드에는 다음 정보만 표시한다.

- 객실 번호
- 객실 타입
- 현재 상태 배지
- 현재 입주자 또는 다음 예약자
- 현재 예약 기간
- 다음으로 처리할 업무

카드에서 예약 상세와 변경 이력을 모두 보여주지 않는다. 상세 정보는 오른쪽
Drawer에서 제공한다. 계약·결제 정보는 해당 도메인이 구현된 뒤 Drawer에 추가한다.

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
| 활성 HOLD | 예약 확정 전 일시 판매 제한 | Amber·Warning |
| 예약 완료 | 선택 날짜가 `CONFIRMED` 예약의 `[check_in, check_out)`에 포함 | Sky·Blue |
| 입주 예정 | 오늘 또는 가까운 날짜 입주 | Lavender |
| 재실 중 | 현재 투숙·거주 중 | Primary Green |
| 체크아웃 예정 | 선택 날짜에 퇴실 | Yellow·Warning |
| 정비 중 | 정비 ScheduleBlock 적용 | Rose·Error |
| 판매 중지 | 운영자 Block | Gray |

### 9.5 상태 우선순위

같은 날짜에 여러 상태가 겹치면 다음 순서로 대표 상태를 결정한다.

```text
정비·판매 중지
→ 체크아웃 예정
→ 재실 중
→ 입주 예정
→ 예약 완료
→ 활성 HOLD
→ 판매 가능
```

선택 날짜 이후에만 존재하는 예약은 대표 상태를 바꾸지 않고 카드의 `다음 예약`
보조 정보로 표시한다. 따라서 오늘 판매 가능한 객실이 단순히 미래 예약이 있다는
이유로 `reserved` 필터에 들어가지 않는다. 입주일과 퇴실일에는 각각 `move_in`,
`move_out` 상태가 일반 `reserved`보다 우선한다.

대표 상태 외의 일정은 카드의 보조 라벨 또는 Drawer에서 확인한다.

---

## 10. 예약 달력

예약 달력은 `/app/rooms`의 두 번째 탭이다. 객실 현황 탭과 날짜·층·객실
타입·상태·검색어를 공유한다.

### 10.1 기본 구조

기본값은 사용자가 익숙하게 날짜별 운영 밀도를 확인할 수 있는 7열 월간
달력이다.

- 일요일부터 토요일까지 7열
- 해당 월에 실제 필요한 주만 4~6행으로 생성
- 날짜별 일정 수에 따라 주 행 높이를 확장
- 이전·다음 달 날짜는 옅게 표시하고 일정 레이어는 월 경계에서 마스킹
- 선택 날짜와 오늘을 각각 구분
- 기본 범위: 월간
- 보조 범위: 14일 타임라인, 60일 타임라인

14일·60일을 선택한 경우에는 객실별 점유 기간을 비교하기 위한 가로
Timeline으로 전환한다. Timeline은 왼쪽에 객실 정보를 고정하고 오른쪽에 날짜별
Grid를 표시한다.

공통 `status`와 `sellable` 필터는 선택 날짜를 기준으로 대상 객실을 먼저 정한 뒤,
그 객실의 월간 또는 14일·60일 일정을 표시한다. 기간 안의 날짜마다 객실 상태를
다시 필터링하는 방식이 아니며, 날짜 Agenda에도 현재 필터에 포함된 객실 일정만
노출한다.

### 10.2 일정 표시

월간 달력에는 다음 일정을 같은 Grid에 통합 표시한다.

- 입주일
- 퇴소일
- 활성 HOLD
- 정비(수리) 일정
- 판매 중지
- 추후 외부 채널 예약

예약은 월간 달력에서 기간 전체를 채우지 않고 입주일과 퇴소일을 독립 일정으로
표시한다. 진행 중인 예약은 날짜 Agenda에서 확인한다. HOLD와 정비 일정은 기간
Bar로 이어서 표시하며, 판매 중지는 날짜 단위로 분리한다.

월간 툴바의 `표시 일정`은 원본 일정 레코드 수가 아니라 화면에 분해된 표시
엔트리 수다. 예약 한 건은 입주일·퇴소일 두 엔트리로, 여러 날의 판매 중지는
날짜별 엔트리로 계산한다.

14일·60일 Timeline에서는 객실 재고를 비교할 수 있도록 예약과 운영 일정을
시작일부터 종료일까지 연결된 Bar로 표현한다.

월간 일정 Chip:

- 높이 `20px`
- Radius `5px`
- `객실 번호 · 일정 이름` 또는 `객실 번호 · 고객명`
- 입주일·퇴소일·HOLD·정비·판매 중지를 색상과 텍스트로 함께 구분

Timeline Bar:

- 데스크톱 높이 `32px`, 모바일 Touch Target `44px`
- Radius `6px`
- 일정 이름 또는 고객명
- 시작·종료 경계
- 상태 아이콘 또는 짧은 라벨

### 10.3 상호작용

- 월간 날짜 선택: 해당 날짜 Agenda 열기
- 월간 일정 선택: 선택 날짜를 유지한 채 Room Drawer 열기
- Agenda 일정 선택: Agenda를 유지하고 우측 Room Drawer를 겹쳐 열기
- 이전·다음 달 날짜 선택: 선택 월을 이동하고 해당 날짜 Agenda 열기
- Timeline 날짜 Header 선택: 해당 날짜 Agenda 열기
- Timeline 일정 Bar 선택: Bar의 화면 내 시작 날짜를 선택하고 일정 종류가 반영된 Room Drawer 열기
- Timeline 빈 날짜 셀 선택: `/app/reservations/new?room_id={roomId}&check_in=YYYY-MM-DD`

날짜 Agenda는 입주일, 진행 중 예약, 퇴소일, HOLD, 정비, 판매 중지를 한 목록으로
보여준다. `예약·입퇴소`와 `현장 업무` 건수는 고유 예약 수가 아니라 Agenda에
표시된 엔트리 수다. 판매 가능한 객실은 `room_id`와 `check_in`이 채워진 예약 등록
화면으로 연결한다.

MVP에서는 Drag & Drop으로 예약 기간을 변경하지 않는다. 기간 변경은 상세
Drawer 또는 예약 수정 화면에서 수행하며 충돌 검사를 거친다.
MVP의 일정 선택은 하나의 객실·일정 Drawer Shell을 재사용하되, 선택한 Bar의
종류·이름·기간을 별도 영역에 고정한다. 예약 Bar의 주요 작업은
`/app/reservations?reservation_id={reservationId}`로 정확한 예약 한 건을
필터링한다. HOLD·정비·판매 중지의 주요 작업은 선택 날짜와 객실 번호 검색이
적용된 월간 달력으로 돌아간다.

### 10.4 스크롤과 잘림 방지

- 월간 달력은 최소 너비 `840px`를 유지하고 컨테이너 내부에서만 가로 스크롤
- 주별 일정 Lane 수에 맞춰 행 높이를 늘려 일정이 아래로 잘리지 않게 처리
- 일정 레이어에 `overflow: hidden`을 적용하고 인접 월 영역을 별도 Overlay로 마스킹
- Timeline에서는 상단 날짜 Header, 왼쪽 객실 정보 열, 현재 날짜 Marker를 고정

---

## 11. 객실·예약 상세 Drawer

### 11.1 동작

객실이나 일정을 선택하면 화면 오른쪽에서 Drawer가 열린다.

- 데스크톱 폭: `400~440px`
- 모바일: 전체 화면 또는 Bottom Sheet
- 기존 필터와 스크롤 위치 유지
- 닫은 뒤 이전 선택 위치로 Focus 복귀

Drawer는 객실 운영 화면 안에서 열며 활성 탭, 필터, 스크롤 위치를 유지한다.
운영 홈의 요약 카드는 Drawer를 직접 열지 않고 먼저 필터링된 객실 운영 화면으로
이동한다.

### 11.2 객실 Drawer

표시 정보:

- 객실 번호와 타입
- 현재 상태
- 현재 예약
- 다음 예약
- 입주자
- 체크인·체크아웃
- 활성 HOLD
- 정비·판매 중지 Block
- 최근 ActivityLog

상태별 주요 작업:

| 상태 | 주요 작업 |
|---|---|
| 판매 가능 | 예약 등록, 판매 중지 |
| 예약 완료 | 예약 보기, 체크인 준비 |
| 입주 예정 | 체크인 처리 |
| 재실 중 | 예약 보기, 체크아웃 처리 |
| 체크아웃 예정 | 체크아웃 완료 |
| 정비 중 | 정비 Block 보기·해제 |
| 판매 중지 | 판매 중지 Block 보기·해제 |

### 11.3 예약 Drawer

표시 정보:

- 예약 상태
- 고객
- 객실
- 입주·퇴실 날짜

결제 상태와 계약 상태는 각 도메인이 구현된 뒤 추가한다.

주요 작업:

- 예약 상세 보기
- 날짜 변경
- 객실 변경
- 체크인 처리
- 취소

취소처럼 되돌리기 어려운 작업은 확인 Dialog를 거친다.

---

## 12. 작업 진입점

운영 홈에는 사이드바와 중복되는 빠른 작업 타일 영역을 두지 않는다.

- `예약 등록`: 운영 홈 Page Header에서 `/app/reservations/new`로 이동
- 객실·건물·객실 타입 등록: `숙소 설정`의 해당 화면
- 정비·판매 중지 Block 조치: 선택한 객실의 Drawer
- 청소·수리 Task 조치: 해당 후속 도메인이 구현된 뒤 제공
- 예약 상태 변경: 예약 관리 목록 또는 예약 상세

드물게 사용하는 작업을 한 드롭다운에 모으기보다 업무가 발생하는 화면 가까이에
Contextual Action으로 배치한다.

---

## 13. 빈 상태·로딩·오류

운영 홈은 카드별 상태를 독립적으로 표시한다. 집계 응답의 한 영역이 실패해도
나머지 카드는 계속 사용할 수 있어야 하며, 데이터 미수신을 `0건`으로 표시하지
않는다.

- 정상 상태: `현재 즉시 처리할 긴급 항목이 없습니다.`
- 로딩: 카드별 Skeleton
- 오류: 카드 내부 Inline Error와 `다시 시도`
- 오래된 데이터: 마지막 갱신 시각과 Stale 상태 표시

다음 세부 빈 상태는 객실 운영에서 사용한다.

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
- 월간 빈 날짜는 Agenda를 열고, Agenda의 판매 가능 객실에서 예약 등록
- 14일·60일 Timeline의 빈 객실·날짜 셀에서는 바로 예약 등록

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
- 운영 홈 Bento `12열`
- 주요 조합: `12`, `3+3+3+3`, `8+4`, `6+6`
- 객실 카드 3~4열
- 오른쪽 Drawer
- 달력 가로 스크롤 허용

### 14.2 태블릿

- 운영 홈 Bento `6열`
- 주요 카드 6열, 보조 카드 3열
- 사이드바를 축소하거나 Navigation Drawer로 전환
- 객실 카드 2열
- Filter 일부를 `필터` Popover에 통합
- Drawer 폭은 화면의 45~55%

### 14.3 모바일

- 운영 홈은 1열이며 DOM 순서를 `긴급 조치 → 오늘의 할 일 → KPI → 30일 확정
  예약·가용 재고 → 7일 입주·퇴실 → 객실 상태 요약`으로 유지
- 사이드바는 Navigation Drawer로 전환
- 객실 현황·예약 달력 탭은 Select로 축약 가능
- 객실 운영의 날짜 컨트롤은 상단에 유지
- 30일 그래프는 최소 너비를 유지한 가로 스크롤 영역으로 제공하고 그래프 앞에
  핵심 수치 요약을 표시
- 객실 카드 1열
- 상세는 전체 화면 Sheet
- Filter는 Bottom Sheet
- 달력은 페이지가 아니라 달력 컨테이너 내부에서 가로 스크롤
- 14일·60일 Timeline에서는 왼쪽 객실 열 고정
- 주요 버튼과 Timeline Bar의 모바일 Touch Target 최소 `44px`
- 월간 일정 Chip은 `20px` 시각 높이를 유지하고 날짜 셀의 Agenda를 동일 상세 진입점으로 제공

---

## 15. 접근성 기준

- 주요 본문 최소 `14px`
- 보조 정보 최소 `12px`
- 텍스트와 배경 대비 WCAG AA 수준 확보
- Bento의 시각적 Span과 무관하게 DOM과 스크린리더 순서를 업무 우선순위와 동일하게 유지
- 전체 카드 Click Target과 카드 내부 Button을 중첩하지 않음
- 그래프에 핵심 수치 요약과 데이터 표 또는 목록 링크 제공
- 그래프 범례의 색상마다 텍스트·패턴·수치 중 하나를 함께 제공
- 데스크톱 탭은 `tablist`, `tab`, `tabpanel` 관계와 방향키 이동 지원
- 모바일 Native Select는 가시적 `보기 방식` Label과 Accessible Name 제공
- 30일 그래프는 날짜 그룹 단위 Roving `tabindex`를 사용하고 좌우 방향키로 날짜 이동,
  `Enter`로 예약 달력 Deep Link 실행
- 7일 입주·퇴실 막대는 날짜·종류·건수를 포함한 Accessible Name과 `Enter` 또는
  `Space` Deep Link 제공
- 상태를 색상만으로 구분하지 않음
- 모든 객실 카드, 월간 날짜·일정 Chip, Timeline 날짜·Bar를 Keyboard로 선택 가능
- `Enter` 또는 `Space`로 Drawer 열기
- `Escape`로 Popover·Drawer 닫기
- Drawer가 열리면 Focus Trap 적용
- Drawer가 닫히면 기존 Trigger로 Focus 복귀
- 날짜 이동 버튼에 명확한 `aria-label` 제공
- 월간 일정 Chip과 Timeline Bar에 고객명·객실·날짜 또는 기간·상태를 포함한 Accessible Name 제공
- `prefers-reduced-motion`에서 Drawer Transition 최소화

---

## 16. Vue 컴포넌트 구조

권장 구조:

```text
app/components/operator/home/
├─ OperationsHomeHeader.vue
├─ DashboardBentoGrid.vue
├─ EmergencyActionStrip.vue
├─ TodayTaskPanel.vue
├─ OperationsMetricGrid.vue
├─ ConfirmedInventoryChart.vue
├─ MoveActivityChart.vue
└─ RoomStateSummary.vue

app/components/operator/rooms/
├─ RoomOperationsHeader.vue
├─ RoomOperationsTabs.vue
├─ RoomFilters.vue
├─ RoomStatusBoard.vue
├─ RoomStatusCard.vue
├─ RoomMonthCalendar.vue      # 7열 월간 달력
├─ RoomCalendar.vue           # 14일·60일 객실 Timeline
├─ RoomDateAgendaDialog.vue
├─ RoomDetailDrawer.vue
├─ ReservationDetailDrawer.vue
└─ StatusBadge.vue
```

상태와 필터:

```text
app/composables/
├─ useWorkspaceBuildingContext.ts
├─ useRoomOperationsFilters.ts
├─ useRoomOperationsDate.ts
└─ useRoomOperationsSelection.ts
```

페이지와 데이터:

```text
app/pages/app/dashboard/
├─ dashboard.types.ts
├─ dashboard.data.ts
├─ dashboard.mapper.ts
└─ index.vue

app/pages/app/rooms/
├─ room-operations.types.ts
├─ room-operations.data.ts
├─ room-operations.mapper.ts
└─ index.vue
```

운영 홈 타입은 집계 데이터만 소유하고 객실 운영 타입은 Room·예약·Block 원시
데이터를 소유한다. 페이지 컴포넌트는 배치와 데이터 연결만 담당한다.

---

## 17. 디자인 토큰 구현

현재 MVP에서는 Tailwind CSS 도입을 필수로 하지 않는다. 디자인 일관성을 위해
먼저 CSS Variable을 정의하고 Vue 컴포넌트에서 재사용한다.

권장 토큰:

```css
:root {
  --operator-primary: #176b5b;
  --operator-primary-hover: #0f584b;
  --operator-sidebar: #123f37;
  --operator-accent: #f2c96d;

  --operator-canvas: #ffffff;
  --operator-surface: #f6f5f4;
  --operator-surface-soft: #fafaf9;
  --operator-border: #e5e3df;
  --operator-border-strong: #c8c4be;

  --operator-ink: #1a1a1a;
  --operator-charcoal: #37352f;
  --operator-muted: #787671;

  --operator-radius-control: 8px;
  --operator-radius-card: 12px;
  --operator-radius-status: 9999px;

  --operator-space-1: 4px;
  --operator-space-2: 8px;
  --operator-space-3: 12px;
  --operator-space-4: 16px;
  --operator-space-5: 20px;
  --operator-space-6: 24px;
  --operator-space-8: 32px;
}
```

Tailwind CSS는 운영자 화면 전체를 동일한 Utility 규칙으로 재구성할 때 별도
결정한다. 대시보드 한 화면만을 위해 먼저 도입하지 않는다.

아이콘은 숫자 박스나 텍스트 기호 대신 `lucide-vue-next` 사용을 권장한다.

---

## 18. 프런트엔드 데이터 계약

운영 홈 집계와 객실 운영 원시 데이터를 분리한다. MVP Mock도 실제 API와 같은
숫자형 계약을 사용하며 점유율이나 통화를 포맷된 문자열로 저장하지 않는다.

```ts
type DashboardMetricUnit = "count" | "percent" | "room_night";

type OperationalDisplayStatus =
  | "available"
  | "reserved"
  | "active_hold"
  | "move_in"
  | "occupied"
  | "move_out"
  | "maintenance"
  | "blocked";

interface DashboardDrilldown {
  path: "/app/reservations" | "/app/rooms";
  query: Record<string, string | string[]>;
}

interface DashboardMetric {
  key: string;
  label: string;
  value: number;
  unit: DashboardMetricUnit;
  numerator?: number;
  denominator?: number;
  breakdown?: Array<{ label: string; value: number }>;
  asOf: string;
  drilldown?: DashboardDrilldown;
}

interface DashboardConfirmedInventoryPoint {
  date: string;
  saleRestricted: number;
  confirmedOccupied: number;
  activeHolds: number;
  available: number;
  conflictCount: number;
  totalInventoryRooms: number;
}

interface DashboardActivityPoint {
  date: string;
  moveIns: number;
  moveOuts: number;
}

interface DashboardActionItem {
  id: string;
  label: string;
  count: number;
  severity?: "info" | "warning" | "critical";
  dueAt?: string;
  drilldown: DashboardDrilldown;
}

interface DashboardRoomState {
  status: OperationalDisplayStatus;
  count: number;
  drilldown: DashboardDrilldown;
}

type DashboardSection<T> =
  | { status: "ok"; data: T }
  | { status: "error"; errorCode: string };

interface DashboardOverview {
  buildingId: string;
  asOf: string;
  timezone: string;
  snapshotAt: string;
  generatedAt: string;
  dataVersion: string;
  sections: {
    alerts: DashboardSection<DashboardActionItem[]>;
    todayTasks: DashboardSection<DashboardActionItem[]>;
    metrics: DashboardSection<DashboardMetric[]>;
    confirmedInventory: DashboardSection<DashboardConfirmedInventoryPoint[]>;
    activity: DashboardSection<DashboardActivityPoint[]>;
    roomStateSummary: DashboardSection<DashboardRoomState[]>;
  };
}
```

객실 운영 계약은 별도 파일에 둔다.

```ts
interface RoomOperationsRoom {
  id: string;
  buildingId: string;
  roomTypeId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  displayStatusAtDate: OperationalDisplayStatus;
  displayStatusAsOf: string;
  currentReservation?: ReservationSummary;
  nextReservation?: ReservationSummary;
  activeBlocks: RoomScheduleBlockSummary[];
}

interface RoomCalendarItem {
  id: string;
  roomId: string;
  kind:
    | "reservation"
    | "hold"
    | "maintenance"
    | "block";
  status: OperationalDisplayStatus;
  startAt: string;
  endAt: string;
  label: string;
  startLabel?: string;
  endLabel?: string;
}
```

API 후보:

- `GET /api/v1/admin/organizations/{organization_id}/dashboard/overview?building_id=&as_of=`
- `GET /api/v1/workspaces/{workspace_id}/room-operations/rooms?building_id=&date=&floor=&room_type=&status=&q=&sort=`
- `GET /api/v1/workspaces/{workspace_id}/room-operations/calendar?building_id=&from=&to=&floor=&room_type=&status=&q=&sort=`
- `GET /api/v1/workspaces/{workspace_id}/rooms/{room_id}/operations`

KPI와 그래프 계산, 상태 중복 검증, Building timezone 기준 날짜 경계는 서버에서
일관되게 처리한다. 운영 홈의 모든 영역은 한 `snapshotAt`과 `dataVersion`에서
계산해 서로 수치가 맞아야 한다. 영역별 실패는 `DashboardSection.status`로 반환해
한 영역의 실패가 나머지 홈을 막지 않게 한다. 프런트는 표시 포맷과 상호작용만
담당하고 Mock과 API 사이에는 Adapter 또는 Service 경계를 둔다.

---

## 19. 홈·객실 상세 UI 구현 순서

초기 MVP의 화면·데이터 구현 순서를 정리한 절이다. 전체 메뉴 및 신규 업무 기능은
[정보구조 기준](../OPERATOR_INFORMATION_ARCHITECTURE.md)에 맞춰 적용한다.

### Phase 1 — 정보구조와 App Shell

- 운영자 디자인 토큰
- 사이드바 `224px`와 운영 홈·운영 업무·객실 관리·분석·보고서의 네 영역
- `/app/w/:workspaceSlug/**`의 기존 Route·쿼리 호환
- 운영 홈·객실 운영 Page Header
- Button, Input, Select, Tab, Badge 공통 규칙

### Phase 2 — 운영 홈 데이터 계약

- 숫자형 KPI와 분자·분모
- 판매 제한·확정 점유·활성 HOLD·판매 가능의 30일 시계열
- 7일 입주·퇴실 시계열
- 기준일, timezone, `snapshotAt`, `dataVersion`
- 영역별 성공·오류와 Typed Deep Link
- 실제 API 형태의 Mock과 Adapter

### Phase 3 — Bento 운영 홈

- 긴급 조치와 오늘의 할 일
- KPI 4개
- 30일 확정 예약·가용 재고, 7일 입주·퇴실 그래프
- 객실 상태 요약
- 카드별 로딩·오류·Stale 상태

### Phase 4 — 객실 운영 분리

- 기존 객실 보드와 달력을 `/app/rooms`로 이동
- 객실 현황·예약 달력 탭
- 날짜·층·객실 타입·상태·검색 공통 필터
- URL Query 상태 복원
- 선택 날짜 기준 파생 상태와 층별 객실 카드
- 7열 월간 일정 달력과 날짜 Agenda 복원
- 월별 가변 주 수와 인접 월 일정 마스킹
- 14일·60일 객실 Timeline 보조 범위
- Timeline의 고정 날짜 Header와 객실 열
- 예약·HOLD·정비·판매 중지 Block Bar

### Phase 5 — Deep Link와 상세 상호작용

- 운영 홈 카드에서 필터링된 업무 화면으로 이동
- 객실 Drawer
- 예약 Drawer
- 상태별 작업 버튼
- 예약 등록 연결

### Phase 6 — 검증

- 데스크톱·태블릿·모바일
- Keyboard 탐색
- 그래프 대체 텍스트와 데이터 표
- URL 직접 접근·새로고침·뒤로 가기
- KPI·그래프·상세 목록 수치 정합성
- 색상 대비
- 긴 텍스트와 많은 객실
- 겹치는 예약·Block
- 시간대와 날짜 경계

---

## 20. 초기 MVP 상세 설계의 제외 범위

다음은 초기 홈·객실 화면 구현 범위에서 제외했던 항목이다. 2026-11-18 목표 구조에서
요청·작업, 정산·분석, 다지점 및 연동이 배치된 위치와 별개이며 최신 기능 미구현
목록으로 사용하지 않는다. 현재 제공 여부는 소스·API·화면에서 확인한다.

- 운영 홈 안의 전체 객실 카드 보드
- 운영 홈 안의 전체 예약 달력
- 사이드바와 중복되는 빠른 작업 타일
- 실제 건물 평면도 좌표 기반 배치
- Calendar Drag & Drop 예약 변경
- 외부 채널 양방향 동기화
- 예외 큐와 SLA 자동화
- 실시간 WebSocket 갱신
- 고급 매출 분석 차트
- 실제 결제 데이터 없는 매출·회수율 카드
- 계약 도메인 없는 갱신 위험 카드
- 침대 재고 모델 없는 침대 단위 점유율
- 다건물 전체 통합 Dashboard
- 사용자별 Dashboard Widget 편집
- 사용자별 Bento 재배치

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

- 사이드바가 `운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`와 목표 하위 구조를 따른다.
- 객실 관리의 정책·자동화·연동 범위를 유지하고, 청소·수리는 요청·작업 유형으로 연결한다.
- 메시지·문의의 고객 메시지·업체 메시지·문의와 답변·작업 상태를 구분한다.
- 로그인 후 `/app/w/:workspaceSlug/dashboard` 첫 Viewport에서 긴급 조치, 오늘의 할 일, KPI,
  기본 그래프의 주요 영역을 확인할 수 있다.
- 기존 운영 그래프의 `향후 30일 확정 예약·가용 재고`, `향후 7일 입주·퇴실`과
  OTB의 의미를 명시한다. 추가 집계는 실제 데이터를 연결하고 상세 분석은 분석·보고서에서 제공한다.
- 운영 홈의 각 카드가 올바른 필터를 가진 예약 관리 또는 객실 운영으로 연결된다.
- 운영 홈에는 전체 객실 보드와 예약 달력이 중복되지 않는다.
- 운영자가 선택 날짜의 모든 객실 상태를 확인할 수 있다.
- 객실 운영의 두 탭이 날짜와 필터 상태를 공유하고 URL에서 복원된다.
- 예약·HOLD·정비·판매 중지를 서로 구분할 수 있다.
- 객실 또는 일정을 선택해 상세 Drawer를 열 수 있다.
- 카드 하나가 실패해도 나머지 운영 홈을 사용할 수 있다.
- 데이터 없음, 로딩, 오류, Stale 상태를 서로 구분한다.
- 데스크톱과 모바일에서 핵심 업무를 수행할 수 있다.
- 모바일 DOM 순서와 시각 순서가 일치한다.
- 색상 없이도 상태를 구분할 수 있다.
- 현재 Mock 데이터가 추후 API 데이터로 교체 가능한 구조다.
