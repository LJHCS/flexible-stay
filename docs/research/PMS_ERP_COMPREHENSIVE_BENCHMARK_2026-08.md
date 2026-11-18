# Flexible Stay ERP/PMS 종합 벤치마크와 권장 제품 구조

> 기준일: 2026-08-07  
> 정보구조 개정일: 2026-11-18
> 대상: `Flexible Stay` 운영자 SaaS (`/app/**`)  
> 조사 범위: 해외 상용 PMS 12개, 한국 PMS·CMS·운영 솔루션 14개 범주, 코리빙·장기체류 인접 제품 5개, 오픈소스 PMS 11개 및 제외 후보 4개 이상  
> 근거 우선순위: 공식 제품 문서·도움말·법령·공개 저장소 > 공식 브로셔·앱스토어 > 보도자료. 공급사 주장과 독립적으로 확인된 사실은 구분한다.
> 첫 제품 운영모델: [1~3명 운영팀을 위한 코리빙 PMS 제품 청사진](./COLIVING_1_TO_3_ADMIN_PMS_BLUEPRINT_2026-08.md)

최신 메뉴와 화면별 책임은 [운영자 메뉴 구조와 화면별 역할](../OPERATOR_INFORMATION_ARCHITECTURE.md)을
우선한다. 외부 제품 조사, 코드 감사, 결함과 구현 우선순위는 2026-08-07 당시의
기록이며 이번 개정에서 재검증한 현재 상태가 아니다. 정보구조 개정은 기능 구현이나
배포 완료를 뜻하지 않는다.

---

## 0. 한 페이지 결론

### 제품 정의

Flexible Stay의 첫 제품 정의는 **여러 코리빙 지점·객실·입주자를 1~3명의 관리자가 한 공유 업무함에서 함께 관리하는 코리빙 운영 PMS**다. 호텔 PMS의 예약·재고·객실 원장을 재사용하되 제품의 기본 workflow는 `예약 문의 → 계약 → 입주 → 월 청구·요청 → 갱신/퇴실 → 보증금 정산 → 객실 회전`에 맞춘다.

```text
예약·공간재고·입주·객실 배정을 책임지는 PMS 원장
    +
계약·보증금·월 청구·입주자 요청·갱신을 책임지는 코리빙 운영 코어
    +
필요한 결제·메시지·외주작업·ERP와의 통합 계층
```

초기부터 인사·급여·구매·재고·AP/AR·총계정원장까지 직접 만들지 않는다면 제품을 “완전한 ERP”라고 부르는 것은 피한다. 국내에서 실제 ERP 범위를 공개한 WINGS·ROONET·DAOL-PRO는 PMS 외에 구매, 원가, 인사, 자동분개, 부서 손익까지 포함한다. 현재 Flexible Stay의 현실적인 포지션은 **PMS 운영·청구·정산 플랫폼 + ERP 연동**이다.

### 운영자 메뉴의 네 영역

2026-11-18 기준 메뉴는 `운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`다.
소수 관리자가 같은 예약·고객·객실·금전·작업 기록을 이어서 처리할 수 있도록 설계한다.

- `운영 홈`: 기본 랜딩. 운영 현황·처리 대기를 요약하고 관련 업무로 연결
- `운영 업무`: 예약·입퇴실·요청과 작업·메시지·청구와 정산의 실제 처리
- `객실 관리`: 지점·객실·상품·요금과 재고·정책과 자동화·채널과 연동 관리
- `분석·보고서`: 같은 운영 기록의 기간·지점별 집계, 비교와 보고서

공유 업무함은 `운영 업무 > 요청·작업`에 둔다. `객실 관리`는 기존 `통합 관리`의
범위를 유지한 이름이며 정책·자동화·연동을 하단 설정으로 옮기지 않는다.

### 가장 중요한 설계 결정 8개

1. `Room.status` 하나에 예약·재실·청소·판매중지·고장을 모두 넣지 않는다.
2. 예약, 실제 Stay, 날짜별 객실 배정, Folio, Payment, Contract를 분리한다.
3. 운영 홈의 모든 숫자와 경고는 담당자·기한이 있는 실제 업무로 이어지고, 필터가 적용된 처리 화면으로 deep link한다.
4. 객실 재고는 계약 기간 동안 점유되는 공간으로 관리하고, 셰어하우스에는 선택적 `Bed/Space` 단위를 지원한다.
5. 요금·세금·취소정책은 예약 당시 버전을 snapshot으로 보존한다.
6. 채널·결제 webhook은 idempotency, inbox/outbox, retry, dead-letter, reconciliation을 기본으로 설계한다.
7. PMS Folio/Payment subledger와 ERP 총계정원장을 분리하고 승인된 journal/export로 연결한다.
8. 메뉴는 백엔드, 권한, 감사로그, deep link까지 동작할 때만 노출한다. Mock 화면이 API 성공처럼 보이면 안 된다.

### 우선순위

| 우선순위 | 목표 | 출시 기준 |
|---|---|---|
| P0 | 1~3명의 공동운영 코어 | 실제 예약→기본 계약·보증금/월 청구 원장→입주/퇴실, 공간 중복방지, 공유 업무함·감사로그, 실데이터 객실 보드 |
| P1 | 코리빙 자동화·현장운영 | 전자서명, 반복청구·일할계산·연체 자동화, 청소·수리·turnover, 입주자 메시지 |
| P2 | 자동화·외부 연결 | PG/계좌 대사, 직접예약, 필요한 채널만 연동, ERP 전표 export, 외주작업 mobile view |
| P3 | 호텔·대형운영 확장 | 전체 OTA channel manager, 단체/법인, Night Audit, RMS, owner 정산, 구매/원가·고급 BI |

---

## 1. 조사 방법과 신뢰도

### 포함한 비교군

- 해외 상용: Oracle OPERA Cloud, Mews, Cloudbeds, Guesty, Hostaway, RMS Cloud, Stayntouch, Apaleo, Little Hotelier, RoomRaccoon, Lodgify, Hotelogix
- 한국: WINGS/WINGS Easy, Yanolja Cloud Solution/Y FLUX 공개 자료, ONDA Plus/Hotel Plus, VENDIT, DOWHAT, H2O FLOW, HotelStory HS HUB, ROONET, OA PMS, DAOL-PRO, Trip11, 여기어때/NOL 파트너 도구, RUMY, iM GATE 공개 자료
- 코리빙·장기체류: Co-Living Group, ColivManager, RoomChoice, Bedspace Manager, Booking Ninjas
- 오픈소스: QloApps, HotelDruid, FewohBee, Kamra PMS, HAIP, Jomres, miniCal, OCA vertical-hotel, JayVora/SerpentCS Odoo suite, Frappe Hospitality, Laravel-Hotel
- 제외 검증: Pesan PMS, Openfront Hotel, ZaK, Solidres 등. 공개 코드가 없거나, 로드맵만 있고 기능이 없거나, 장기 휴면·라이선스 불명확이면 기반 후보에서 제외했다.

### 증거 등급

| 등급 | 의미 | 사용 방식 |
|---|---|---|
| A | 공식 도움말/API/법령/공개 소스코드에서 실제 구조 확인 | 제품 요구사항과 채택 판단의 직접 근거 |
| B | 공식 제품 페이지·브로셔·앱스토어에 기능 명시 | 기능 범위 참고. 도입 전 데모/API로 재검증 |
| C | 보도자료·과거 자료·제3자 소개만 존재 | 역사적 패턴 또는 탐색 후보로만 사용 |

벤더가 말하는 채널 수, 동기화 시간, 호환률, AI 정확도는 독립 검증값이 아니다. 실제 계약 전에는 연동 채널 목록, 양방향 범위, 장애 재처리, SLA, 정산 책임, 데이터 반환 조건을 확인해야 한다.

### 현재 제품 직접 감사

로컬 개발환경에 로그인해 운영 홈, 예약 관리, 객실 현황, 객실 달력을 캡처하고 DOM·상호작용·코드·API·DB 모델을 교차 확인했다. 화면 근거는 다음과 같다.

| 화면 | 근거 |
|---|---|
| 운영 홈 | [현재 캡처](./evidence/current-product/02-operations-home.png) |
| 예약 관리 | [현재 캡처](./evidence/current-product/03-reservations.png) |
| 객실 현황 | [현재 캡처](./evidence/current-product/04-room-operations.png) |
| 객실 달력 | [현재 캡처](./evidence/current-product/05-room-calendar.png) |

캡처는 개발용 계정과 현재 로컬 데이터 상태를 반영한다. 프로덕션 데이터, 실제 OTA/PG/키 장비, 모바일 현장 업무는 검증하지 못했으므로 해당 부분은 코드와 공개 문서를 근거로 판정했다.

---

## 2. 조사 당시 프로젝트 감사 — 2026-08-07

### 전체 건강도

현재 프로젝트는 **정보구조와 운영 홈의 방향은 좋지만, 화면별 데이터 성숙도가 혼재**한다. 인증·워크스페이스·지점/객실 마스터·공개 예약 요청/승인·가용성·운영 홈 집계는 실제 API/DB가 있다. 반면 예약 상세·수기 등록, 객실 운영 보드, 결제, 계약, CRM, 하우스키핑, 유지보수, 채널, 리포트 상당 부분은 Mock·DB 뼈대·문서 설계 수준이다.

조사 당시 사이드바는 `운영 홈 / 예약 관리 / 객실 운영`, 설정 그룹은 `지점 관리 / 객실 타입 / 공개 관리`, 워크스페이스 그룹은 `구성원 / 워크스페이스 설정 / 요금제`였다 (`frontend/app/components/operator/OperatorSidebar.vue:31-45`, 당시 위치). 최신 목표 메뉴는 5절과 정보구조 기준 문서를 따른다. `요금제`는 SaaS 구독 청구이므로 숙소 고객의 청구·수납 및 운영 정산과 명칭·그룹을 구분한다.

### 구현 성숙도 매트릭스

| 영역 | 현재 판정 | 실제로 동작하는 것 | 다음 공백 |
|---|---|---|---|
| 운영 홈 | 실제 API/DB, 부분 구현·현재 WIP | 재실률, 판매가능 객실, 30일 OTB, 입퇴실, 충돌, 객실 요약 | 청소·정비·미납·계약·승인·채널 장애·역할별 홈 |
| 예약 | 실제 API/DB, 부분 구현 | 공개 가용성, 요청/HOLD, 운영자 목록, 승인·거절·만료, 가격 snapshot | 수기 생성, 단건, 변경, 이동, 취소, 체크인/아웃, 노쇼, 연장, 검색·페이지네이션 |
| 객실 마스터 | 실제 API/DB, 부분 구현 | Building/RoomType/RatePlan/Room 초기 등록과 목록 | 수정·삭제·단건, 안정된 편집/버전관리 |
| 객실 운영 보드 | 화면 Mock | 상태판·월간·14/60일 타임라인·drawer UX | 실제 Room/Reservation/ScheduleBlock adapter와 mutation |
| 하우스키핑 | DB 모델만 | `CleaningTask`, 예외 query 일부 | 생성·배정·시작·완료·검수·SLA·모바일 UI |
| 유지보수 | DB 모델만 | `MaintenanceTask`, 지연 감지 일부 | work order, OOO/OOS 연동, 비용·업체·검수·예방정비 |
| 요금·재고 | 실제 계산, 관리 UI 부족 | RatePlan 생성, 체류규칙, 일자 override 조회, 공과금, HOLD/가용성 | RateCalendarDay/제약/공과금 CRUD, bulk edit, 승인, audit |
| 채널/OTA | Mock/필드 수준 | reservation source·external ID | 계정·mapping·ARI·webhook·오류/재시도·대사 |
| 청구 | 최소 DB 쓰기 | 예약 요청 시 ReservationCharge, 일부 예외 감지 | Folio, 조정/취소, 분할, 월 청구, 보증금, 미수 |
| 결제 | DB 모델만 | Payment 스키마 | 승인/매입/취소/환불/대사 API와 UI |
| 계약 | 문서 설계만 | 없음 | 계약 버전, 전자서명, 갱신/해지, 보증금, 첨부 |
| 고객/CRM | Guest 최소 기록 | 예약 시 고객 생성/목록 이름 | 검색·중복병합·체류이력·태그·선호·동의·메시지 |
| 리포트 | 운영 집계 일부 | 운영 홈 KPI, 승인 시 Revenue accrual | 매출/ADR/RevPAR/채널/미수/세금/export |
| 멀티프로퍼티 | 기본형 | Workspace 아래 여러 Building, dashboard building filter | 법인/브랜드/지역/소유주 계층, 지점별 역할·정책 |
| 권한 | 실제 API, 관리 UI Mock | OWNER/ADMIN/MANAGER/STAFF/VIEWER와 realm 검사 | 초대·역할변경 API, property scope, 승인한도, MFA |
| 감사로그 | 일부 쓰기 | 예약 요청/승인/거절/만료 기록 | 조회·검색·export·변조방지·보존정책 |

백엔드에 실제 등록된 도메인 router는 `auth`, `catalog`, `booking`, `exceptions`, `dashboard`다 (`backend/app/api/v1/router.py:3-14`). DB에는 더 많은 모델이 있지만 모델의 존재를 제품 기능의 완성으로 간주하면 안 된다.

### 가장 큰 현재 결함: 예약 화면의 신뢰성

API 모드에서 예약 목록이 빈 것은 필터 오류가 아니라 현재 데이터·adapter 흐름의 결과다.

1. Docker frontend는 API adapter를 사용한다 (`docker-compose.yml:95-103`).
2. 예약 목록은 최초 Mock 배열을 API 응답으로 무조건 덮어쓴다. 성공 응답이 빈 배열이면 빈 화면이 된다 (`ReservationsView.vue:148-169`).
3. bootstrap은 User/Workspace/Membership만 생성하고 객실·예약 seed를 만들지 않는다 (`bootstrap_admin_auth.py:209-243`).
4. 운영자 예약 등록 화면은 validation 후 완료 표시만 하고 POST하지 않는다 (`ReservationCreateView.vue:136-140`).
5. `ApiOperatorAdapter.createReservation()`도 실제 POST 없이 임시 객체를 반환한다 (`api-operator-adapter.ts:226-233`).
6. 예약 목록 query가 ScheduleBlock을 inner join하므로 block이 없는 legacy/manual reservation은 숨을 수 있다 (`booking/repository.py:233-250`).

반대로 Building 목록은 API가 성공적으로 빈 배열을 돌려도 Mock building을 보여준다. 화면마다 Mock fallback 정책이 달라 사용자가 보고 있는 데이터가 실제인지 알기 어렵다. **API 모드에서는 빈 상태를 정직하게 표시하고, 데모 데이터는 명시적인 demo workspace/seed로 분리**해야 한다.

### 가장 큰 구조 위험: 상태 차원의 혼합

현재 서버·화면·문서가 서로 다른 상태 언어를 사용한다.

| 위치 | 현재 상태 예 | 문제 |
|---|---|---|
| Booking service | `REQUESTED → CONFIRMED/REJECTED/EXPIRED` | 체크인·아웃 전이가 없음 |
| Dashboard repository | `CONFIRMED`, `CHECKED_IN`, `CHECKED_OUT` | API로 `CHECKED_IN/OUT`에 도달할 수 없음 |
| 예약 frontend | `CHECK_IN_DUE`, `IN_HOUSE`, `CHECK_OUT_DUE`, `COMPLETED` | 서버 canonical 값과 불일치; 파생상태와 저장상태 혼합 |
| 객실 Mock | `reserved`, `move_in`, `occupied`, `move_out`, `maintenance`, `blocked` | 예약·재실·청소·판매상태가 한 display status에 합쳐짐 |
| Room DB/service | `AVAILABLE`, `ACTIVE`, `PUBLISHED`, `MAINTENANCE`, `BLOCKED`, `OUT_OF_SERVICE` 등 | 자산 상태와 예약/운영 상태의 경계가 불명확 |
| ScheduleBlock | `block_type=RESERVATION_HOLD/CONFIRMED`, `status=ACTIVE/HELD/CONFIRMED` | 같은 의미가 type과 status에 중복 |

`CHECK_IN_DUE`, `IN_HOUSE`, `CHECK_OUT_DUE`, `COMPLETED`, `move_in`, `move_out`은 날짜와 canonical 상태에서 계산하는 표시용 상태여야 한다. 현재처럼 API 없이 테스트가 DB에 `CHECKED_OUT`을 직접 넣으면 dashboard test는 통과하지만 실제 업무 흐름은 완성되지 않는다.

### 현재 화면별 UX 판정

#### 운영 홈

좋은 점:

- 중요 알림, KPI, 오늘 할 일, 객실 요약, 30일 재고, 7일 이동을 시각적 우선순위로 나눴다.
- 각 카드가 상세 업무로 이동하는 구조와 snapshot/갱신 상태, 보조설명이 있다.
- 단순 매출 대시보드가 아니라 운영 지표를 먼저 둔 방향은 맞다.

보완점:

- `영업일자`, 마감 상태, property scope, 교대조, 전역 검색이 상단에 필요하다.
- 도착/재실/출발을 한 흐름으로 보고 미배정·객실 미준비·노쇼 후보를 바로 처리해야 한다.
- 청소·점검·고장, 결제·계약 예외, 채널/interface health가 빠져 있다.
- 본사/GM, 프런트, 하우스키핑, 정비, Revenue, Finance별 home 구성이 달라야 한다.

#### 예약 관리

현재의 상태 filter와 목록 껍데기는 시작점일 뿐이다. 원문 서버 상태를 영어 enum으로 노출하고, 검색·도착/출발일·source·payment·assignment·property filter가 없으며, 수기 생성과 상세가 영속화되지 않는다. 업무의 핵심인 가용성→가격 재검증→고객→보증/결제→배정→확정 흐름을 먼저 완성해야 한다.

#### 객실 운영

상태판, 월간 calendar, 14/60일 timeline, filter, drawer는 현재 제품에서 가장 풍부한 작업 화면이다. 다만 데이터가 Mock이고 한 display status에 여러 상태 축을 합치기 때문에 실제 API 연결 전에 canonical 모델을 고쳐야 한다. UX를 버릴 이유는 없으며, 같은 화면에서 occupancy/HK/sellability/service 상태를 badge/column/filter로 분리하는 편이 맞다.

---

## 3. 시장에서 반복 확인된 공통 원칙

### 해외 12개 제품 비교

| 제품 | 운영 홈/예약 | 객실·HK | 요금·채널 | 결제·회계 | Flexible Stay에 가져올 점 |
|---|---|---|---|---|---|
| [Oracle OPERA Cloud](https://docs.oracle.com/en/industries/hospitality/opera-cloud/26.3/ocsuh/c_home_dashboard.htm) | 역할별 tile, 개별·공유·분할·단체·block | room management, discrepancy, queue, OOO/OOS | rate/restriction/inventory, distribution | folio·cashiering·back office 연계 | 대형 호텔의 상태 분리, group/block, night operation |
| [Mews](https://help.mews.com/s/article/your-dashboard) | Tasks/Reservations/Spaces/Customers/Occupancy/Finance 등 9영역 | 실시간 공간 상태, mobile HK | rate·RMS, 외부 CM 연동 | payment automation, accounting export | 행동 가능한 donut/queue, 서비스·공간 중심 모델 |
| [Cloudbeds](https://www.cloudbeds.com/property-management-system/) | arrivals/departures/occupancy/forecast, calendar/group/folio | mobile HK, 시설·운영 app | 내장 distribution, rate/availability | payments·invoice·reports | 중소형 숙소의 통합도와 쉬운 daily workflow |
| [Guesty](https://help.guesty.com/hc/en-gb/articles/35248534418461-Managing-reservations-in-the-Multi-Calendar) | short-term rental multi-calendar | turnover/task 중심 | dynamic pricing, 다채널 | payments, 고급 accounting/trust 옵션 | 청소 turn과 소유주/위탁운영 확장 |
| [Hostaway](https://support.hostaway.com/hc/en-us/articles/360002573193-Calendar-Views-Colors-and-Indicators) | multi-calendar, automation | cleaner/task | 내장 channel manager | guest payments·financial analytics | 자동화 rule과 채널 운영 |
| [RMS Cloud](https://www.rmscloud.com/solutions/hotel-pms) | booking chart, group/corporate | roster·linen·staff portal | rate/allotment/channel | payment/reporting | 리조트·주거형·멀티프로퍼티의 폭 |
| [Stayntouch](https://stayntouch.freshdesk.com/support/solutions/articles/24000050614-dashboards-overview) | Manager/Front Desk/HK dashboard 분리 | queue·autoassign·OOO/OOS | rate manager, partner CM | mobile PMS 결제 흐름 | 역할별 home과 mobile first front desk |
| [Apaleo](https://apaleo.com/open-pms) | API-first reservation/group/corporate | status·assignment, app 확장 | rate/derived/restriction, 외부 CM | 실시간 double-entry와 finance export | 독립 도메인 API와 ERP 연결 경계 |
| [Little Hotelier](https://www.littlehotelier.com/) | 소형 숙소 calendar | HK report | 내장 channel | payments·invoice | 작은 숙소용 점진적 복잡도 |
| [RoomRaccoon](https://contact.roomraccoon.com/en/support/solutions/articles/150000219484-the-daily-dash) | Daily Dash, calendar/group | housekeeping add-on | dynamic pricing, channel | financial reports | day dashboard와 upsell automation |
| [Lodgify](https://www.lodgify.com/property-management-software/) | vacation rental reservation | cleaning task | season/dynamic rate, channel | payment/report | 직접예약·임대형 운영의 단순성 |
| [Hotelogix](https://www.hotelogix.com/products/property-management-system) | front desk/tape chart, group/company | assignment | rate/allotment/channel | reports | 전통 PMS 기능의 모듈 경계 |

이 표본에서 거의 모든 제품이 예약 calendar/tape chart, rate/inventory, 객실 상태, 결제/folio 또는 외부 결제 연계, channel 연결을 제공한다. 차이는 기능의 존재보다 **원장이 어디에 있고, 예외를 어떻게 처리하며, 역할별 작업을 얼마나 짧게 만드는가**에 있다.

### 한국 제품 비교

국내에서는 “PMS”라는 이름 아래 네 종류가 섞여 있으므로 직접 경쟁군을 구분해야 한다.

| 계층 | 제품 예 | 강점 | Flexible Stay 판단 |
|---|---|---|---|
| PMS+ERP full suite | [WINGS](https://www.sanhait.co.kr/view/viewLink.do?page=homepage%2FKOR%2Fservice%2Fsolution), [ROONET](https://www.roonet.ai/platform/property_management_system), [DAOL-PRO](https://daolvision.com/jsp/content/solution/hotel.jsp) | PMS, CMS, POS, 구매/재고/회계, 멀티프로퍼티 | “완전 ERP”를 주장할 때 필요한 범위의 기준선 |
| 중소형 PMS+CMS+무인화 | WINGS Easy, [ONDA Plus](https://global.onda.me/en/onda-plus/), [VENDIT](https://www.vendit.co.kr/pms/), [OA PMS](https://www.oapms.com/solution/pms), [HotelStory](https://www.hotelstory.com/svc/pms) | 대실/숙박, OTA, 자동배정, 청소, 키오스크·키 | 현재 MVP와 가장 직접적인 기능/UX 비교군 |
| 운영·고객경험 layer | [DOWHAT](https://dowhat.io/), [H2O FLOW](https://www.h2ohospitality.io/sub/hospitality.html) | HK, 고객요청, messaging, mobile key, IoT | PMS 원장을 대체하지 않고 task/experience 모듈로 연동 |
| OTA extranet | [여기어때 파트너센터](https://apps.apple.com/kr/app/%EC%97%AC%EA%B8%B0%EC%96%B4%EB%95%8C%ED%8C%8C%ED%8A%B8%EB%84%88%EC%84%BC%ED%84%B0/id6446404851), NOL 파트너센터 | 해당 채널 예약·가격·재고·지급예정 | 운영 홈의 단순한 mobile UX 참고만 가능; PMS 원장 아님 |

국내 공개자료에서 반복된 차별 요구는 다음이다.

- 대실과 숙박의 동일 객실 동시 운영, 청소 buffer, 회전수, 전환 충돌
- 전화/워크인/OTA/법인/단체의 혼합
- 객실 자동배정, 체크아웃→청소지시→검수→판매재개 자동화
- 키오스크, 성인 확인, 전자등록카드, 도어락/모바일키/객실 전력
- 알림톡/SMS와 하우스키퍼 mobile 업무
- OTA 후불/수수료/입금 차이 정산
- Night Close, 권한·로그, 본사 멀티지점

[Yanolja Cloud Solution 공개 도움말](https://yanoljacloudsolution.freshdesk.com/en/support/solutions)은 reservation·folio·refund·invoice·night audit·HK·maintenance block·rate/inventory·OTA·report를 한 제품군에서 확인할 수 있는 좋은 국내/글로벌 교차 기준이다. 단, 과거 Y PMS/Y FLUX와 현재 WINGS/YCS를 동일 SKU로 합쳐 해석하면 안 된다.

### 코리빙·장기체류에서 추가되는 것

호텔 PMS만 벤치마크하면 월 단위 체류의 핵심이 빠진다.

| 제품 | 공개적으로 확인되는 추가 영역 | 설계에 주는 의미 |
|---|---|---|
| [Co-Living Group](https://co-living.group/tech) | tenant, lease, payment, invoice, maintenance, cleaning, finance 연결 | 예약 이후 계약·입주·청구 lifecycle 필요 |
| [ColivManager](https://www.colivmanager.com/) | rent collection, resident profile, lease, maintenance | 고객과 resident를 구분하고 반복 청구 필요 |
| [RoomChoice](https://www.roomchoice.com/features/) | multi-property, daily automated billing, balance, e-sign, resident portal | 계약·전자서명·잔액·resident self-service |
| [Bedspace Manager](https://www.bedspacemanager.com/) | bed-level inventory, flexible lease, proration, recurring billing | room 아래 bed inventory와 일할계산 확장 가능성 |
| [Booking Ninjas Co-living](https://www.bookingninjas.com/solutions/residential/co-living) | member/contract/payment/cleaning/maintenance | PMS와 residential operations의 결합 |

따라서 Flexible Stay에는 전통 PMS 외에 `계약`, `보증금`, `정기청구`, `일할계산`, `갱신/해지`, `입주자 portal`, `미수 aging`, `장기체류 청소주기`, 필요 시 `bed/space inventory`가 필요하다.

---

## 4. 오픈소스 조사: 무엇을 가져오고 무엇을 피할 것인가

### 결론

성숙도, 현대성, 라이선스, 호텔 운영 깊이를 모두 만족하는 단일 오픈소스 PMS는 찾지 못했다. 전체 포크보다 **도메인 패턴을 선택적으로 참고하거나 Apache-2.0/MIT 코드만 제한적으로 PoC**하는 것이 안전하다. 한국형 회계·전자증빙·대실·키오스크·채널 정산은 독자 도메인과 상용 연동이 필요하다.

### 후보 매트릭스

| 후보 | 라이선스/활동 | 실제 확인 범위 | 판정 |
|---|---|---|---|
| [HAIP](https://github.com/TelivityAI/haip) | Apache-2.0, v2.3.0/2026-07-30, 최근 활동 | NestJS/React/Postgres/Redis/Keycloak; reservation FSM, folio, payment, night audit, HK, group, channel, booking engine, audit | **PoC 1순위**. 현대적 상태/이벤트/권한 패턴 선별 이식; 실호텔 검증은 별도 |
| [Kamra PMS](https://github.com/Kamra-PMS/kamra-pms) | AGPL-3.0, v2.4.0/2026-07-28, 매우 새로움 | Today/Reservation360/tape chart/folio/POS/HK/laundry/channel/CRS/RBAC | 기능 체크리스트·UI/권한 참고 우수. Frappe 전략과 AGPL 검토 없이는 기반 채택 금지 |
| [QloApps](https://github.com/Qloapps/QloApps) | OSL-3.0, v1.7.0/2025-07-04 | 다중호텔, booking engine, calendar, rate/inventory, dashboard, payment, channel connector | 판매/직접예약 패턴 참고. 레거시 PHP·OSL·상용 모듈 경계 위험 |
| [FewohBee](https://github.com/developeregrem/fewohbee) | GPL-3.0, v4.10.0/2026-07-26 | Symfony, 예약/차단, invoice/e-invoice, cashbook, GDPR, iCal | 예약·회계·개인정보 패턴 참고; 독일 세무 편향/1인 유지보수 |
| [HotelDruid](https://www.hoteldruid.com/en/) | AGPL-3.0+, v3.0.8/2025-12 | 자동배정 규칙, group, 문서, 권한, POS, 통계, calendar | 업무 규칙 참고 가치, 절차형 레거시 기반 채택 제외 |
| [Jomres](https://github.com/WoollyinWalesIT/jomres) | GPL-2.0, nightly/9천+ commits | WordPress/Joomla, multi-vendor, booking portal, plugin/REST | marketplace·plugin 계약 참고; core/유료 확장과 PMS 깊이 한계 |
| [OCA vertical-hotel](https://github.com/OCA/vertical-hotel) | AGPL-3.0, Odoo 18 branch | hotel/folio/payment와 ERP 세금·invoice 연결 | ERP 연결 패턴 참고. HK/channel/night audit 부족 |
| [Laravel-Hotel](https://github.com/WailanTirajoh/Laravel-Hotel) | MIT, 학습용 | Laravel, realtime room board, RBAC, activity log, 기초 reservation/payment | 작은 구현 샘플만 참고; PMS 코어로 부족 |
| [miniCal](https://github.com/minical/minical) | OSL-3.0, core v1.0.0/2021 | PHP 7.4, API/public, hooks, guest balance | 휴면/EOL로 기반 제외 |
| [Frappe Hospitality](https://github.com/frappe/hospitality) | GPL-3.0, 2023-10 archive | reservation→invoice, restaurant DocType sample | 아카이브; 샘플만 참고 |
| [JayVora Odoo suite](https://github.com/JayVora-SerpentCS/OdooHotelManagementSystem) | 루트 라이선스 불명확·Odoo10 | frontdesk/reservation/HK/restaurant/POS 폴더 | 코드 재사용 제외; 모듈 경계만 읽기 |

### 반드시 제외하거나 매우 낮게 둘 후보

- Pesan PMS: README의 큰 주장과 달리 인증·dashboard·inventory·calendar·guest·invoice·HK·channel/API roadmap이 미완료
- Openfront Hotel: 실제 모델이 User/Role/Todo 수준이고 공식 페이지도 coming soon
- ZaK: alpha 표기와 장기 휴면
- Solidres: 제품 기능 벤치마크는 가능하지만 공개 협업형 repository와 core/상용 plugin 경계가 불명확

코드가 GitHub에서 보인다는 것만으로 재사용 허가는 생기지 않는다. 루트 라이선스가 없으면 [GitHub 공식 안내](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)에 따라 기본 저작권을 전제로 해야 한다.

### 오픈소스 평가 gate

PoC 전 다음을 모두 통과해야 한다.

- SPDX/루트 라이선스와 plugin·asset·dependency SBOM
- 최근 12개월 maintenance/security activity와 실제 reference property
- tenant/property isolation, RBAC/승인한도, audit log tamper test
- reservation/folio/payment reconciliation과 night audit 중단·재개
- OTA 중복·역순 webhook, idempotency, retry/dead-letter test
- 1년치 room-night inventory 부하와 timezone/business-date 경계
- migration, backup, point-in-time recovery, restore drill
- PII masking/export/delete와 secret/PAN/CVV log 검사

---
## 5. 권장 정보구조와 메뉴

### 원칙: 네 영역의 책임을 유지하며 기능이 준비된 순서로 노출한다

```text
운영 홈
운영 업무
├─ 예약 관리
├─ 입주·퇴실
├─ 요청·작업
├─ 메시지·문의
├─ 청구·수납
└─ 정산·지출
객실 관리
├─ 지점·객실
├─ 판매 상품·공개
├─ 요금·재고
├─ 운영 정책·자동화
└─ 판매 채널·연동
분석·보고서
```

세부 기능과 기존 경로의 대응은 [메뉴 기준 문서](../OPERATOR_INFORMATION_ARCHITECTURE.md)를
따른다. 목표 위치와 제공 시점을 구분하며 정산·지출, 판매 채널·연동 등은 처리 기능이
준비된 순서로 노출한다. 본문의 호텔형 모듈 구분이 각각 별도 상위 메뉴를 뜻하지 않는다.

- 기존 예외 큐와 공유 업무함은 요청·작업에 모으고 청소·수리는 작업 유형으로 다룬다.
- 메시지·문의는 `고객 메시지 / 업체 메시지 / 문의`로 나눈다. 문의는 예약 전 상담이며 예약 전환 시 대화 이력을 유지한다.
- 고객·계약은 예약 상세에서 시작하며 독립적인 장기 계약 관리가 필요할 때 별도 메뉴를 검토한다.
- 기본 정책·자동화·연동은 객실 관리에, 개별 예약·거래·대화 처리는 운영 업무에 둔다.
- 구성원·권한·워크스페이스·서비스 구독은 기존 계정 설정에서 다룬다.

### 역할별 기본 랜딩

운영자 워크스페이스의 기본 랜딩은 운영 홈이다. 지점이 없으면 등록 안내를 제공하고,
등록 이후에는 전체 또는 선택한 지점의 현황에서 필요한 업무로 이동한다.
`전체 / 내 업무 / 미배정` 전환은 요청·작업에 둔다. 아래 역할과 호텔식 첫 화면의
우선순위는 확장 참고이며 현재 권한 구현 또는 별도 기본 랜딩이 확정됐다는 의미가 아니다.

| 역할 | 첫 화면에서 우선할 것 | 감출 것 |
|---|---|---|
| 프런트 | 도착·출발·재실, 배정, 객실 준비, 결제/문서 예외, 검색·체크인 | 구매/원가·고급 BI |
| 하우스키핑 | dirty/assigned/cleaning/inspection, rush, SLA, 동선 | ADR/RevPAR·고객 전체 PII |
| 유지보수 | 긴급·OOO/OOS·기한초과 work order, 부품/업체, 복구검수 | 객실요금·결제 상세 |
| Revenue | OTB, pickup/pace, 잔여재고, restriction, channel sync/parity | 신분증·housekeeping 상세 |
| Finance | 미수·실패·환불·deposit·OTA 대사·night close blocker | 청소 작업 배정 |
| GM/본사 | 지점별 예외, OCC/ADR/RevPAR/순매출, 미정산, VOC, 생산성 | 개별 작업자의 불필요한 PII |

역할은 화면을 숨기는 것만이 아니라 API query와 mutation 권한에 적용한다. 본사와 지점, 외주 하우스키퍼, 유지보수 vendor는 property scope와 작업 범위를 분리해야 한다.

### 공통 shell

모든 핵심 운영 화면 상단에 다음 context를 일관되게 둔다.

- 법인/브랜드/지점/건물/층 scope
- `영업일자`와 실제 시계 날짜, property timezone, night audit 상태
- 역할/교대조, 마지막 갱신 시각, 데이터 지연/부분 실패 표시
- 전역 검색: 예약번호, 외부번호, 고객명/전화, 객실, 계약, invoice
- Quick action: 수기/워크인 예약, 체크인, 결제, 청소/고장 등록
- 알림/작업함과 stale/error 상태

---

## 6. 운영 홈 상세 설계

이 절은 초기 조사의 호텔형 홈 구성 참고다. 최신 설계에서 홈은 계약·청구·객실 준비와
입퇴실·처리 대기를 요약하고 관련 업무로 연결한다. `전체 / 내 업무 / 미배정`, 배정·진행·검수는
요청·작업에, 실제 입퇴실·예약 승인·수납은 각 업무 화면에 둔다. Revenue·Night Audit 등
호텔형 확장 항목을 첫 코리빙 배포의 필수 구성으로 보지 않는다.

### 운영 홈의 목적

운영 홈은 “오늘 이 지점이 정상 운영되고 있는가, 지금 누가 무엇을 처리해야 하는가”에 답하고
조회 조건을 유지해 처리 화면으로 연결한다. 초기 조사에서는 [Mews dashboard](https://help.mews.com/s/article/your-dashboard)의 기능별 action 영역,
[Cloudbeds dashboard](https://myfrontdesk.cloudbeds.com/hc/en-us/articles/115000400634-Dashboard-Everything-you-need-to-know)의 입퇴실·점유·가용성 요약,
[RoomRaccoon Daily Dash](https://contact.roomraccoon.com/en/support/solutions/articles/150000219484-the-daily-dash)의 당일 업무 패턴을 참고했다.

### 권장 desktop 순서

#### 1. Context header

- property selector와 portfolio → property drill-down
- 영업일자, night audit `미시작/검증중/완료/실패/재개 필요`
- 교대조/근무자, 마지막 snapshot 시각
- 전역 검색
- `예약 등록`, `체크인`, `청소 지시`, `결제`, `고장 등록` quick actions

#### 2. Critical exception strip

아래 항목 중 0이 아닌 것만 노출하고 심각도·SLA·담당자를 표시한다.

- overbooking/음수 재고/겹친 schedule block
- 오늘 도착인데 미배정, 객실 미준비, 보증/서류/결제 누락
- 노쇼 후보, 체크인/체크아웃 지연, 연장 충돌
- 실패 결제, 미수, 환불/void 승인 대기, folio 불일치
- dirty/inspection rejected/Rush SLA 초과
- 판매 차단 장애, OOO/OOS 예상 복구일 누락
- channel mapping/sync/webhook 오류, 가격·재고 불일치
- night audit blocker와 interface 미수신

각 row는 단순 상세 popup이 아니라 동일 filter가 적용된 업무 목록으로 이동한다. 카드의 수와 도착 화면의 수가 일치해야 한다.

#### 3. 오늘의 Stay flow

세 column 또는 responsive tab으로 구성한다.

| 도착 | 재실 | 출발 |
|---|---|---|
| ETA, room type/배정, room ready, 보증/문서, VIP/요청, check-in CTA | 현재 객실, 잔액, stayover service, 연장/이동, 고객 요청 | 예정시각, folio balance, late checkout, room turn priority, checkout CTA |

필수 상태:

- due, ready, waiting, processing, completed, overdue
- 미배정, room not ready, document missing, payment due, VIP, accessibility request
- group arrival/rooming list와 동일 예약의 여러 객실

#### 4. 객실 readiness / 하우스키핑

`재실`과 `청소`와 `판매가능`을 한 숫자로 합치지 않는다.

- occupancy: vacant / expected / in-house / departure due
- housekeeping: clean / dirty / assigned / cleaning / inspected / pickup / DND / declined
- sellability: sellable / hold / blocked / OOO / OOS
- service: no issue / task open / emergency / inspection pending

표시는 교차 matrix 또는 segmented counts로 제공하고, `도착까지 60분 미만인데 dirty`, `검수 반려`, `OOO 복구 예정 초과`를 먼저 정렬한다.

#### 5. 결제·계약 attention

단기 숙박:

- guarantee/deposit 부족, failed auto-charge/VCC/preauth
- checkout balance, partial/unpaid, refund/chargeback
- cash drawer/night audit blocker

장기체류:

- 계약 미서명·만료/갱신 임박
- 보증금 미납/반환 예정
- 이번 달 청구 실패, 연체 aging, 일할계산 예외
- 퇴거/갱신/객실이동 일정

#### 6. 단기 전망

- 7/14/30일 sellable room-night, OTB, occupancy
- ADR/RevPAR/room revenue는 Revenue·Payment 원장이 신뢰 가능할 때만 노출
- pickup/pace는 같은 stay date의 과거 snapshot과 현재를 비교
- sold-out/저재고/overbooking과 restriction anomaly
- `OTB`를 forecast라고 부르지 않으며 forecast는 모델·가정·갱신시각을 별도 표기

#### 7. Task·maintenance·interface health

- unassigned/overdue/SLA/reopened task
- staff workload와 예상 완료시각
- emergency/OOO/예방정비 due
- 채널별 마지막 ARI sync, failed/retry queue
- PG/VAN, door lock, kiosk, messaging, ERP export status

#### 8. 교대 인수인계

자유 메모만 두지 않는다. `객실`, `예약/고객`, `설비`, `담당자`, `교대조`, `우선순위`, `due`, `읽음/인수 확인`에 연결된 구조화된 logbook으로 만든다. 과거 RUMY 공개 사례도 객실·정비·컴플레인과 인수인계를 연결했다.

### KPI 정의

| 지표 | 권장 정의 | 주의 |
|---|---|---|
| Occupancy | sold room-nights / sellable room-nights | OOO를 denominator에서 제외. OOS 정책은 명시 |
| ADR | room revenue / sold room-nights | 세금·부가매출 포함 여부 고정 |
| RevPAR | room revenue / available room-nights | 동일 sellable 정의 사용 |
| OTB | 현재 확정된 future room-nights/revenue | forecast 아님 |
| Pickup | 동일 stay date에 대한 두 snapshot 간 booked room/revenue 차이 | snapshot 시각과 취소 포함 규칙 필요 |
| Collection rate | 실제 수납 / 청구 도래액 | 예약 매출과 현금 흐름을 구분 |
| Contracted occupancy | 유효 계약 공간 / 계약 가능 공간 | physical occupancy와 별도 |
| Turnaround | checkout부터 inspected-ready까지 | 청소 시작시간만으로 계산하지 않음 |

### 운영 홈 acceptance criteria

- 모든 count가 동일 filter의 목록과 일치한다.
- property timezone과 business date 경계를 테스트한다.
- section별 loading/error/partial/stale 상태를 표시한다.
- 0건은 축하/정상 상태로 표현하고 card 공간을 과도하게 차지하지 않는다.
- keyboard, screen reader, color-independent 상태, chart text alternative를 제공한다.
- 사용자 role에 없는 PII/금액은 API부터 제외한다.

---

## 7. 예약·입주 모듈 상세 설계

### 필요한 화면 묶음

| 화면 | 목적 | 핵심 action |
|---|---|---|
| 예약 목록 | 대량 검색·분류·처리 | assign, confirm, cancel, no-show, check-in/out, message, export |
| Tape chart/multi-calendar | 날짜×객실 재고와 배정 충돌 관리 | drag move/extend, room move, hold/block, batch assign |
| 가용성·견적 | 조건에 맞는 room type/rate/package 비교 | quote, hold, book, waitlist/turnaway |
| 예약 생성 | 수기/워크인/전화/법인/OTA 보정 | 고객·일정·요금·보증·정책·배정 저장 |
| 예약 상세/360 | 예약의 단일 업무 hub | 변경, 결제, folio, 문서, 메시지, task, audit |
| Group/block | 단체 allotment와 rooming list | block/release, pickup, names, routing, master folio |
| 예외함 | 미배정·overbooking·sync conflict·누락 | owner assign, SLA, resolve with reason |

### 목록 filter와 column

필수 filter:

- property/building, 영업일자, stay date, booked date
- arrival/departure/in-house/no-show/cancelled
- canonical status와 표시용 operational status
- source/channel/company/agency/group
- room type/room/assignment state
- payment/guarantee/folio balance
- document/signature/ID/consent completeness
- customer name/phone/email, internal/external reservation ID
- VIP/tag/accessibility/special request
- created/updated by, overdue/SLA

권장 column:

- reservation ID + source badge + external ID
- guest/resident + contact mask
- arrival/departure/time/LOS
- room type → assigned room
- canonical status + room readiness
- total/balance/payment state
- document/contract state
- owner/SLA/last updated

Saved view와 bulk action을 지원하되, 취소·refund·가격변경 같은 위험 action은 reason/permission/confirmation을 요구한다.

### 가용성·견적 단계

1. 날짜/시간, 인원, 공간 단위, property, corporate/promo 입력
2. 서버가 sellable inventory, active hold, OOO/OOS, stay rule, rate restriction을 재검증
3. 객실 타입별 총액, 세금/fee, deposit, 취소정책, 포함내역, 재고 수를 반환
4. 운영자가 rate/package/extra를 선택
5. 짧은 TTL hold 또는 quote 생성
6. 고객·동반인·회사/agency 연결
7. 보증/결제/계약·동의 수집
8. 최종 POST 시 서버 재견적과 idempotency key 적용
9. reservation + assignment/block + charge snapshot + audit event를 하나의 transaction/outbox 흐름으로 생성

클라이언트 계산값을 신뢰하지 않는다. 가격이 바뀌면 이전/신규 금액과 이유를 보여주고 재동의를 받는다.

### 예약 상세/360 탭

| 탭 | 내용 |
|---|---|
| 요약 | 일정, 상태, room type/assignment, ETA, 요청, source, owner, next action |
| 고객/동반인 | profile, contact, preference, VIP/blacklist, accessibility, consent, ID verification result |
| 요금/패키지 | rate plan snapshot, nightly/time-slot breakdown, tax/fee, extras, policy version |
| Folio/결제 | charge lines, routing/split, deposit/preauth/capture/refund, balance, receipt/invoice |
| 계약/문서 | terms, e-sign, registration card, attachments, renewal/termination |
| 메시지 | email/SMS/Kakao/OTA thread, template, delivery/read/failure |
| 업무 | HK/service/maintenance/VOC task와 SLA |
| 변경 이력 | actor, before/after, reason, approval, source, correlation ID |

예약번호/객실/고객 이름을 탭 이동마다 잃지 않도록 sticky summary를 유지한다.

### Canonical reservation lifecycle

```text
INQUIRY/QUOTE
    ↓
REQUESTED 또는 HOLD
    ↓ approve/confirm
CONFIRMED
    ↓ actual arrival
CHECKED_IN
    ↓ actual departure
CHECKED_OUT

분기 종결: REJECTED / EXPIRED / CANCELLED / NO_SHOW
```

`CHECK_IN_DUE`, `IN_HOUSE`, `CHECK_OUT_DUE`, `COMPLETED`, `OVERDUE`는 날짜·시간과 canonical 상태로 계산한다. 객실 배정은 reservation status가 아니라 별도의 room assignment lifecycle로 관리한다.

### 단기 숙박과 Flexible Stay의 공통/분리

공통:

- customer, quote, inventory, reservation/stay, room assignment, charge/payment, message, task

장기체류 확장:

- application/screening가 있다면 reservation 이전 단계로 분리
- lease/occupancy contract, e-sign, deposit ledger
- recurring charge schedule, proration, invoice, AR aging
- renewal/termination/notice, move-in/out inspection
- utility/management fee, owner/company billing

예약 하나에 모든 계약 기간과 청구를 덧붙이지 말고 Reservation/Stay와 Contract를 연결한다.

### 필수 안전장치

- overlapping assignment에 DB exclusion/unique constraint
- create/amend/cancel/check-in/out/payment의 idempotency
- optimistic lock/version과 conflict resolution
- 모든 가격·상태·배정 mutation에 actor/reason/audit
- 취소정책 snapshot과 penalty 계산 근거
- room move 시 old/new assignment, keys, HK, folio 영향 atomic 처리
- group/multi-room에서 부분 취소·부분 check-in·folio routing 지원

---

## 8. 객실 운영·하우스키핑·유지보수

### 객실 운영 화면

현재 상태판과 calendar/timeline UX는 유지할 가치가 있다. 표시 모델만 분리한다.

권장 room card:

- room number, building/floor/zone, room type
- occupancy badge: vacant / expected / in-house / departure due
- HK badge: clean / dirty / assigned / cleaning / inspected / DND
- sellability badge: sellable / hold / blocked / OOO / OOS
- service badge: normal / task open / emergency / inspection
- next arrival/departure와 ETA, resident/guest mask
- assignee, due/SLA, last update/source

filter:

- property/building/floor/zone/room type/bed
- occupancy/HK/sellability/service를 각각 multi-select
- today arrival/departure/stayover, rush, DND, inspection rejected
- assigned staff/vendor, due time/SLA
- search room/guest/reservation/task

bulk action:

- assign housekeeper, mark cleaning/inspection, create work order
- OOO/OOS/block with reason/date/approver
- print/export task sheet
- room move는 예약 상세 workflow에서 수행

### 날짜·타임라인 보기

- month view: 일자별 arrivals/departures/block/event를 빠르게 탐색
- 14일/60일 tape chart: row=physical room/bed, column=date; reservation/hold/OOO/OOS bar
- drag/drop은 즉시 저장하지 않고 availability/price/policy 영향 preview 후 confirm
- time-unit/day-use가 있으면 동일 날짜 안 time lane과 cleaning buffer 표시
- partial failure나 다른 사용자의 동시 변경 시 원래 위치로 복원하고 conflict 안내

### 하우스키핑 상태

```text
DIRTY → ASSIGNED → CLEANING → INSPECTION → CLEAN/READY
                    ↘ PAUSED
INSPECTION → RE_CLEAN → CLEANING
```

별도 flag:

- DND, service declined, pickup/touch-up, stayover, rush, linen change, deep clean

체크아웃이 dirty task를 자동생성하되, 실제 청소/검수 완료 전에는 ready로 보지 않는다. [YCS housekeeping](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000275573-managing-housekeeping-everything-you-need-to-know), [DOWHAT housekeeping](https://dowhat.io/35), [Cloudbeds housekeeping](https://myfrontdesk.cloudbeds.com/hc/en-us/articles/25695101078427-Housekeeping-Everything-you-need-to-know)에서 clean/dirty/assigned/inspection과 mobile 업무의 반복 패턴을 확인할 수 있다.

### 하우스키핑 작업 필드

- property/building/floor/zone/room, arrival/departure/stayover type
- priority/rush, target ready time, SLA
- assignee/team/vendor, estimated credits/workload
- checklist/template/version, linen/amenity/minibar
- started/paused/completed/inspected timestamps
- photo/video/signature/issue, re-clean reason
- lost & found, damage, minibar charge, maintenance link
- source reservation/stay and next arrival ETA

작업자 mobile UI는 큰 touch target, icon+text, 다국어, offline queue, 최소 PII, 본인 assigned task만 기본 노출을 원칙으로 한다.

### 유지보수 work order

필수 필드:

- category, asset/location/room, severity, reporter, photo
- assignee/vendor, SLA, status, parts, labor/cost
- guest impact, safety risk, sellability impact
- OOO/OOS/block link, expected return date, approval
- diagnosis, action, inspection, reopen reason
- recurring/preventive schedule와 prior failures

상태:

```text
OPEN → TRIAGED → ASSIGNED → IN_PROGRESS → WAITING_PARTS/VENDOR
     → INSPECTION → COMPLETED
     → REOPENED
```

OOO/OOS는 maintenance status가 아니다. work order가 sellability block을 만들고 종료/검수 시 block 해제 제안을 생성한다. 자동 판매재개는 위험도/role에 따라 승인 후 수행한다.

### OOO, OOS, Blocked 정책

| 상태 | 의미 | 재고/지표 영향 |
|---|---|---|
| Blocked | 내부사용, 임시 점검, owner stay 등 정책적 차단 | 판매 제외; 이유·기간·주체 기록 |
| OOS | 짧은 서비스 중단 | 상품 정책에 따라 sellable denominator 포함 여부를 고정 |
| OOO | 공사/중대고장 등 장기 판매불가 | sellable inventory와 RevPAR denominator에서 제외하는 것이 일반적 |
| Retired | 자산 비활성/폐기 | 모든 신규 판매 제외; 과거 이력 보존 |

같은 용어를 벤더마다 다르게 쓰므로 내부 정의와 KPI 영향을 설정 문서에 고정한다.

### 현장운영 KPI

- dirty→ready 평균/중앙/95 percentile
- SLA 준수율, rush completion, inspection reject/re-clean rate
- housekeeper credits/rooms/hours와 workload balance
- OOO room-nights lost, mean time to repair, reopen rate, repeated failure
- preventive maintenance completion
- DND/service declined aging, lost & found aging

---

## 9. 요금·재고·채널·공개 판매

### 요금·재고 화면

핵심 grid는 `room type × date`다.

표시:

- physical inventory, sellable inventory, sold, hold, OOO/OOS, remaining
- base/derived/corporate/package rate
- occupancy/adult-child/day-use pricing
- Min/Max LOS, CTA, CTD, stop-sell, booking window, release
- channel allotment/override/markup/promotion
- overbooking limit와 safety stock
- last update/actor/source/approval

action:

- date range bulk edit, day-of-week/season template
- derived rate formula, copy/shift, preview impact
- channel별 override와 중앙 정책의 inheritance
- change request→approval→publish→sync 상태
- rollback이 아니라 반대 change/reversal과 audit

[YCS channel manager 도움말](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000275000-how-to-update-inventory-rates-stop-sell-and-other-data-from-channel-manager-for-12-days-at-ones-)은 inventory/rates/stop-sell/MinLOS/CTA/CTD bulk change를 국내 비교 기준으로 제공한다. Oracle, RMS, Mews, Cloudbeds도 rate/restriction/inventory를 예약 화면과 구분한다.

### Inventory invariant

개념식:

```text
physical inventory
- retired/OOO policy exclusions
- confirmed room-night allocations
- active holds
- manual/owner/internal blocks
+ configured overbooking allowance
= sellable remaining
```

중복 예약을 UI 검사만으로 막지 않는다. DB constraint/transaction과 channel event reconciliation을 함께 사용한다. active hold는 TTL과 만료 worker를 가지며 만료와 결제확정 race를 idempotent하게 처리한다.

### Channel manager 화면

탭:

1. 연결: channel account, auth status, property/listing
2. Mapping: room type/rate plan/product/tax/policy
3. ARI: publish status, last sync, requested vs acknowledged value
4. 예약 수신: create/modify/cancel/no-show 원문, internal link
5. 오류함: reject/retry/dead-letter/manual resolution
6. 대사: OTA vs PMS reservation/amount/status mismatch
7. 정산: gross/net/commission/promotion/tax/payout

필수 field:

- channel, external property/listing/reservation ID
- event ID/idempotency key, occurred/received/processed timestamps
- mapping/version, raw payload secured/retention-limited
- success/failure/retry count/error code/owner
- last ARI sync and drift
- source/merchant-of-record/payment model/VCC

### 연동 아키텍처

- inbound inbox table: signature 검증, dedupe, ordered/late event 처리
- domain transaction + outbox: reservation/inventory 변경과 publish event atomic 저장
- retry with backoff + dead-letter + operator resolution
- channel별 adapter가 내부 canonical contract로 변환
- nightly/daily reconciliation job이 missed event와 amount/status drift 탐지
- credential secret manager, 최소권한, rotation, property scope
- iCal은 availability calendar 보조이며 rate/restriction/real-time reservation channel manager로 부르지 않는다.

### 부킹엔진·공개 콘텐츠

- property/room type content, gallery, amenity, accessibility, policy version
- availability/rate quote, promo/package/extra
- guest/companion, consent, payment/token, confirmation
- mobile/keyboard/accessibility, multilingual/currency/tax display
- abandoned quote/turnaway/waitlist를 수요 데이터로 보존
- publish workflow: draft→validation→preview→approval→published, version/audit

현재 `공개 관리`가 Mock 제출인 상태에서는 channel/CMS와 혼동하지 말고, 콘텐츠 publish와 OTA ARI/예약 sync를 서로 다른 모듈로 정의한다.

---

## 10. 고객·계약·청구·정산·리포트

### 고객/입주자 CRM

고객 profile은 예약에 종속된 이름 칸이 아니다.

- individual/companion/resident/company/travel agency/group
- dedupe/merge와 source별 원본 reference
- 연락처, 언어, 주소, 국적 등 목적에 필요한 최소 필드
- stay/contract/charge/payment/message/task history
- preference, accessibility request, VIP, blacklist with reason/expiry/approval
- marketing/operational consent의 purpose/channel/version/time/withdrawal
- identity verification은 원본과 결과를 분리하고 제한된 retention/access
- access/export/correction/delete/anonymize workflow

### Contract/lease

필수 화면:

- 계약 목록: draft/sent/viewed/signed/active/renewal due/terminated/expired
- template/version/variable mapping
- 계약 상세: parties, space, term, charges, deposit, notice, attachments, signature evidence
- move-in/out checklist, meter/condition/photo
- renewal/extension/room move/early termination/penalty
- linked reservation/stay/resident/room/charge schedule

계약 상태와 occupancy 상태를 분리한다. 계약이 signed라도 아직 move-in 전일 수 있고, 실제 stay가 끝났지만 deposit settlement가 남을 수 있다.

### Recurring billing와 deposit

- one-time/recurring/usage charge rule
- billing cycle, due date, proration, tax, discount, utility/management fee
- invoice generation, delivery, correction/credit note, write-off approval
- AR aging, reminder/dunning, partial payment, allocation
- deposit receipt, held balance, deduction proposal, evidence, approval, return
- contract termination과 final settlement

### PMS Folio와 결제

구분:

- Folio: 투숙/계약에 발생한 charge·tax·discount·adjustment의 subledger
- Payment: 승인·매입·수납·취소·환불·chargeback transaction
- Invoice/receipt: 법적/고객용 증빙
- ERP journal: 검증·마감된 subledger를 계정과목/부서/cost center로 전송한 결과

기능:

- split folio, routing, transfer, package allowance
- deposit/preauth/authorize/capture/void/partial refund
- cash/card/bank/PG/VAN/VCC/OTA collect
- company/agency AR/city ledger
- no-show/penalty, refund approval, chargeback
- cashier shift, cash drawer, settlement reconciliation
- tax/service/commission/revenue recognition rule

Payment 상태와 Folio balance를 하나의 `paid=true`로 줄이지 않는다. UI에는 `unpaid/partial/paid/refund due/refunded/disputed`와 실제 balance를 함께 표시한다.

### Night audit / 영업일 마감

- interface 수신, 미결 출발, 미전기, 불일치, cash drawer를 pre-check
- room/tax/package/no-show 자동전기
- stay rollover와 business date advance
- atomic/idempotent/resumable job
- 실패 지점, 재시도, 중복 전기 방지, 승인된 reopen
- close 결과와 ERP export batch/audit

Cloud PMS라도 business date와 night close의 개념이 사라지는 것은 아니다. 국내 OA/YCS/ROONET 공개자료와 글로벌 전통 PMS 모두 마감·folio 정합성 요구가 남아 있다.

### OTA 정산

- gross booking amount, tax, fee, discount 부담주체
- commission, net payout, VCC/선불/후불/현장결제
- expected payout/date, actual bank receipt/date
- refund/chargeback/adjustment
- variance, owner, resolution, accounting journal
- channel별 aging와 reconciliation

### ERP 경계

직접 ERP를 만들지 않을 경우 PMS가 책임질 것:

- immutable operational subledger
- tax/fee/commission/cost center mapping
- close/export batch와 journal line
- ERP acknowledgement/reject/retry/reconciliation
- export 이후 correction은 reversal/new journal로 처리

외부 ERP가 책임질 것:

- chart of accounts, GL, AP, treasury, statutory close
- purchase/procurement/inventory cost, payroll, corporate tax policy
- consolidated financial statements

### 리포트 catalog

| 범주 | 필수 리포트 |
|---|---|
| 운영 | arrivals/departures/in-house/no-show, room assignment, room status/discrepancy, shift log |
| Revenue | occupancy, ADR, RevPAR, room/total revenue, OTB, pickup, pace, LOS, lead time, cancel/no-show |
| 채널 | source/channel production, commission/net revenue, sync errors, parity/mapping, payout aging |
| 재무 | folio balance, payment/refund/void, cashier, deposit, AR aging, tax, ERP export |
| HK/정비 | turnaround, workload, SLA, re-clean, DND, OOO loss, MTTR, preventive compliance |
| CRM/계약 | repeat/VIP, consent, contract expiry/renewal, churn, delinquency, resident lifecycle |
| 멀티프로퍼티 | 지점별 예외와 OCC/ADR/RevPAR/net revenue/collection/VOC/productivity 비교 |
| 감사/보안 | override, permission change, PII access/export, integration/admin event |

모든 report는 정의, timezone/business date, currency/tax inclusion, 데이터 지연, source, generated-at을 표시한다. 운영 홈의 숫자와 report는 같은 metric service/semantic definition을 사용한다.

---

## 11. 권장 도메인·상태·데이터 구조

### 원장의 경계

```mermaid
flowchart LR
    Channel["OTA · Booking Engine · 전화/워크인"] --> CRS["Quote · Rate · Inventory · Channel Adapter"]
    CRS --> Res["Reservation"]
    Res --> Stay["Stay · Room Assignment · Key"]
    Stay --> Ops["Housekeeping · Task · Maintenance"]
    Res --> Folio["Folio · Charge · Tax · Deposit"]
    Contract["Contract · Recurring Billing · Renewal"] --> Stay
    Contract --> Folio
    Folio --> Pay["Payment · Refund · Reconciliation"]
    Pay --> PSP["PG · VAN · Bank · OTA Payout"]
    Folio --> Export["Close · ERP Journal Export"]
    Export --> ERP["GL · AP/AR · Treasury · Statutory Accounting"]
    Res --> Guest["Guest · Resident · Company · Consent"]
    Contract --> Guest
    Ops --> Audit["Task History · Audit Event · Exception"]
    Res --> Audit
    Folio --> Audit
```

### 상태를 최소 6개 축으로 분리한다

| 축 | canonical 예 | 저장 위치/용도 |
|---|---|---|
| Reservation | requested, hold, confirmed, checked_in, checked_out, cancelled, no_show, rejected, expired | 판매/예약 계약 lifecycle |
| Occupancy/Stay | expected, in_house, departure_due, departed | 실제 투숙과 날짜·시간에서 파생 또는 Stay event |
| Housekeeping | clean, dirty, assigned, cleaning, inspection, re_clean | 물리 객실 준비 상태 |
| Sellability | sellable, hold, blocked, OOS, OOO, retired | 재고 계산과 판매 허용 |
| Work order | open, triaged, assigned, in_progress, waiting, inspection, completed, reopened | 서비스·정비 lifecycle |
| Finance | unpaid, partial, paid, refund_due, refunded, disputed | Folio balance와 transaction에서 파생 |

한 화면에서는 이들을 조합한 display status를 쓸 수 있지만 DB 한 column으로 합치지 않는다.

### 핵심 entity 제안

#### 조직·자산

- Organization/Workspace, Brand, Property, Building, Floor/Zone
- RoomType/SpaceType, PhysicalRoom, optional Bed/SpaceInventory
- Amenity/Asset, PropertyTimezone, BusinessDatePolicy, Currency/TaxProfile
- OwnerUnit/ManagementAgreement는 분양형 운영을 선택할 때 별도

#### 판매·예약

- RatePlan, RateRule/Restriction, RateCalendarDay
- InventoryDay 또는 derived room-night ledger, Allotment, InventoryBlock
- Quote, Hold, Reservation, ReservationGuest, ReservationService
- Stay, RoomAssignment(period), KeyCredential
- GroupBlock, RoomingList, Waitlist, Turnaway
- ChannelAccount, ChannelMapping, ChannelEvent/SyncAttempt

#### 현장운영

- HousekeepingTask, Checklist/ChecklistRun, Inspection
- WorkOrder, Asset, PreventiveSchedule, Vendor, Part/Cost
- GuestRequest/VOC, LostFound, ShiftHandover
- SellabilityBlock with reason/start/end/approval/work-order link

#### 고객·계약

- Party: Person/Company/Agency
- GuestProfile/ResidentProfile, Preference, Tag, ConsentRecord
- IdentityVerificationResult/DocumentVaultReference
- Contract, ContractVersion, SignatureEnvelope, ContractSpace
- ChargeSchedule, Renewal/Termination, MoveInspection

#### 재무

- Folio, FolioLine, RoutingRule, Adjustment/Reversal
- Invoice/CreditNote, ReservationCharge 또는 ContractCharge
- PaymentIntent/Transaction, Allocation, Refund, Chargeback
- DepositLedger, CashierShift, Reconciliation
- AccountingPeriod/CloseRun, ERPExportBatch/JournalLine/Acknowledgement

#### 플랫폼

- Task/Exception, Notification/DeliveryAttempt
- AuditEvent, ApprovalRequest, IdempotencyRecord
- IntegrationCredentialReference, InboxEvent, OutboxEvent, DeadLetter

### 현재 모델을 어떻게 옮길 것인가

현재 `Building`, `RoomType`, `RatePlan`, `RateCalendarDay`, `Room`, `RoomScheduleBlock`, `Guest`, `Reservation`, `ReservationCharge`, `Payment`, `CleaningTask`, `MaintenanceTask`, `ActivityLog`, `ExceptionTask`는 좋은 출발점이다 (`backend/app/db/models.py:232-580`). 하지만 다음 migration이 필요하다.

- Reservation canonical enum/constraint와 허용 전이 service
- Stay/RoomAssignment를 Reservation/ScheduleBlock에서 명시적으로 분리
- Room은 자산 lifecycle만 보유; occupancy/HK/sellability는 별도
- ScheduleBlock의 `type`과 `status` 중복 의미 정리
- Payment/Revenue/Cleaning/Maintenance의 UUID를 실제 ForeignKey와 tenant constraint로 연결
- Contract/Signature/RecurringCharge/DepositLedger 추가
- Folio/FolioLine/PaymentTransaction/Reconciliation 추가
- ChannelAccount/Mapping/Inbox/Outbox/SyncAttempt 추가
- property-scoped unique/index/exclusion과 모든 mutation audit

현재 `20260804_reservation_stability.sql`에 idempotency unique index와 활성 일정 exclusion constraint가 있지만 compose가 이 migration을 실행하지 않는다. `AUTO_CREATE_TABLES`는 이 제약을 대신하지 못하므로 migration runner를 단일 진실로 만들어야 한다.

### PMS에서 지켜야 할 데이터 원칙

- 모든 시간 event는 UTC로, 별도로 property timezone의 business date를 저장/파생
- 금액은 float가 아니라 decimal 또는 minor unit; currency 필수
- 과거 rate/tax/policy/exchange rate는 snapshot 불변 보존
- 수정 가능한 master와 불변 transaction/event를 구분
- 금액/재고/상태 변경은 hard delete 대신 void/reversal+reason+approval
- `organization_id/property_id`를 모든 query/service/unique constraint에 강제
- audit log에는 secret, password, token, PAN, CVV, 전체 신분증 데이터를 남기지 않음

---

## 12. 구현 로드맵

### P0 — 1~3명이 함께 운영하는 코리빙 코어 만들기

#### 0. 공유 운영과 코리빙 lifecycle

- 요청·작업의 `전체 / 내 업무 / 미배정` 담당 필터와 기한초과·대기 사유 필터
- 모든 업무에 property, 대상, 담당자, due, status, comment, attachment, audit
- reservation→기본 contract→deposit/monthly charge→move-in→move-out E2E
- 현재 입주자, 공실일, 다음 입주, 계약 만료, 청구 잔액을 한 context로 연결
- 한 관리자가 쉬어도 다른 관리자가 activity와 handover를 보고 이어서 처리

#### 1. 상태와 schema 고정

- Reservation canonical status/transition table 결정
- Room asset, occupancy, HK, sellability, block 상태 분리
- API enum, frontend type, 문서, test fixture를 하나의 schema로 통일
- DB CheckConstraint/enum, overlapping assignment exclusion, idempotency unique 적용
- compose/CI가 모든 migration을 순서대로 실행하게 수정

완료 기준:

- API로 `REQUESTED → CONFIRMED → CHECKED_IN → CHECKED_OUT` 도달 가능
- invalid transition은 409와 허용 action을 반환
- 동일 객실/기간 중복 배정이 DB에서도 차단
- dashboard test가 DB 직접 상태 주입 없이 API flow로 통과

#### 2. 예약 업무 end-to-end

- operator availability/quote/create POST
- reservation GET detail, list search/filter/page
- amend dates/guests/rate/services, assign/move/upgrade
- cancel/check-in 또는 move-in, check-out 또는 move-out, extend, room move
- contract period/status, deposit, monthly charge/due date의 최소 원장
- optional bed/space inventory를 schema에 열어두기
- frontend create/detail/list를 real adapter로 전환

완료 기준:

- 새 workspace에서 지점/객실 등록→수기예약→기본 계약→보증금/월 청구→입주→수리업무→퇴실/보증금 정산 E2E
- API 성공 빈 배열에는 명시적 empty state, Mock은 demo mode에서만
- 모든 mutation에 audit/correlation/idempotency

#### 3. 객실 보드 실데이터화

- room/schedule/reservation 조회 adapter
- sellability block create/update/end
- status/card/calendar/timeline이 동일 source와 filter contract 사용
- dashboard deep link count와 room/reservation list count 일치

#### 4. 운영 홈 안정화

- business date/timezone/snapshot contract
- 예약·입주·퇴실·계약·청구·객실 readiness와 shared queue의 실제 목록 연결
- section별 부분 실패와 stale 상태
- 글로벌 검색 최소 버전

### P1 — 코리빙 자동화와 현장운영 완결

#### 하우스키핑/유지보수/작업 센터

- checkout→dirty task 자동생성
- assign/start/pause/complete/inspect/reclean
- mobile worker view, checklist/photo, SLA/rush
- maintenance work order, OOO/OOS block, recovery inspection
- exception queue를 sidebar/workflow에 연결
- structured shift handover와 guest request/VOC

#### 고객·계약·청구

- guest/resident search/profile/merge/consent/history
- contract template/version/e-signature/renewal/termination 자동화
- recurring charge 자동생성, proration, invoice, AR aging/dunning
- move-in/out inspection과 장기체류 cleaning schedule

계약 기간·보증금·월 청구의 기본 원장은 P0이며, 전자서명·자동생성·일할계산·연체 follow-up을 P1에서 완성한다.

### P2 — 판매·결제·정산 자동화

- rate calendar, restrictions, bulk edit, approval/audit
- channel canonical adapter, mapping, ARI, reservation event, retry/reconciliation
- booking engine publish/quote/payment flow
- Folio/folio line, split/routing, payment/refund/chargeback
- PSP hosted field/tokenization, webhook validation/idempotency
- cashier/night audit/business date close
- OTA commission/payout reconciliation
- ERP journal export/ack/retry/reconciliation
- revenue/channel/finance/HK reports

### P3 — 포트폴리오와 고급 운영

- organization→brand→property→building→unit 계층
- 본사 role dashboard와 central reservation/rate/content
- owner unit/management contract/settlement
- preventive maintenance/vendor/parts/procurement
- RMS recommendation with reason/approval/override
- advanced BI/forecast, budget, cost/profit analysis
- kiosk/mobile key/IoT/device fleet health

### 하지 말아야 할 순서

- 실제 예약 mutation이 없는데 dashboard chart를 더 늘리지 않는다.
- Payment/Folio 원장 없이 매출·미수·회수율 KPI를 노출하지 않는다.
- channel adapter/inbox/outbox 없이 “70개 채널 연동” 식 connector UI부터 만들지 않는다.
- 상태 모델을 정리하기 전에 drag/drop mutation을 연결하지 않는다.
- 장기체류가 핵심인데 계약·정기청구를 단순 memo/ReservationCharge로 우겨 넣지 않는다.
- 총계정원장을 만들 준비 없이 메뉴명만 ERP로 확장하지 않는다.

### 권장 6개 milestone

| Milestone | 결과물 | 검증 |
|---|---|---|
| M1 Canonical core | 상태/FK/constraint/migration, API 전이 | contract+DB tests |
| M2 Reservation E2E | 수기예약·상세·변경·체크인/아웃 | browser/API E2E |
| M3 Room operations | 실데이터 status/calendar/block | concurrency/deep-link tests |
| M4 Field operations | HK/maintenance/mobile/task | 실제 역할별 task drill |
| M5 Flexible Stay finance | 계약·deposit·recurring billing | proration/aging/reversal tests |
| M6 Distribution/settlement | channel·payment·ERP export | duplicate/retry/reconciliation tests |

---

## 13. 검증·테스트 계획

### 도메인 invariant

- 한 physical room/bed에 겹치는 active assignment가 없음
- sellable remaining이 정의되지 않은 이유 없이 음수가 되지 않음
- confirmed reservation과 active block/charge snapshot 생성이 atomic
- room move 전후 inventory, key, HK, folio link가 일치
- checkout 후 dirty task가 정확히 1건 생성
- inspection reject가 ready/sellability를 잘못 열지 않음
- Folio debits - credits - allocated payments = balance
- refund/void는 원 transaction을 변경하지 않고 reversal link
- night audit 재시작 시 중복 posting 없음

### 경계 시나리오

- property timezone DST/자정/business date close 전후
- 동일 idempotency key 재전송과 body mismatch
- OTA event가 create→cancel 순서가 아니라 cancel→create로 도착
- payment webhook 중복/지연/서명 오류
- hold 만료와 payment confirmation 동시 발생
- drag room move 중 다른 운영자의 변경
- 대실 연장과 숙박 check-in buffer 충돌
- group 예약의 일부 취소/일부 check-in
- OOO 종료 예정 초과와 수동 재오픈
- 계약 중도해지/일할계산/보증금 공제/부분 환급

### dashboard QA

- card count와 target list count가 동일
- filter/property/business date가 deep link에 유지
- empty/loading/error/partial/stale 화면
- 0 division, missing currency, missing prior snapshot
- API 권한별 PII/금액 field absence
- keyboard navigation, focus order, screen reader labels, color contrast

### 보안/복원력 gate

- tenant escape/property IDOR 자동테스트
- default deny, 최소권한, 관리자 MFA, 금액/위험 action dual control
- audit event 누락과 tamper detection
- PII export/delete/retention, masking, secret/PAN/CVV log scan
- backup/PITR/restore drill과 property별 RPO/RTO
- channel/PSP/ERP degraded mode와 queue visibility
- SBOM, dependency/license scan, SAST/DAST, secret scan

---

## 14. 한국 운영·규제·보안 요구사항

> 이 절은 제품 설계 입력이며 법률 의견이 아니다. 숙박업 일반, 관광숙박업, 생활숙박시설, 농어촌민박, 외국인관광 도시민박 등 업종과 실제 사업모델에 따라 적용을 법률·세무 전문가가 확인해야 한다.

### 대실과 숙박

WINGS Easy, VENDIT, HotelStory, OA PMS가 대실/숙박 동시 운영을 공개적으로 강조한다. 동일 객실의 시간구간 재고, 시작/종료/연장, 청소 buffer, 숙박 전환, 회전수, 충돌검사가 필요하다. MVP 대상 숙소가 대실을 하지 않는다면 기능 flag로 끄되 domain이 날짜만 가정하지 않도록 결정해야 한다.

### 청소·위생 증빙

[공중위생관리법 시행규칙](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B3%B5%EC%A4%91%EC%9C%84%EC%83%9D%EA%B4%80%EB%A6%AC%EB%B2%95%EC%8B%9C%ED%96%89%EA%B7%9C%EC%B9%99)의 적용 요건을 확인하고 객실별 청소/검수, linen 교체, 소독 일정, 실행자/시간/증빙, 누락 경고를 지원한다.

### 개인정보와 신분증

[개인정보보호법](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B0%9C%EC%9D%B8%EC%A0%95%EB%B3%B4%EB%B3%B4%ED%98%B8%EB%B2%95), [개인정보의 안전성 확보조치 기준](https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000281400&chrClsCd=010201)을 기준으로 최소수집, 목적/동의/보존기한, 접근권한, 암호화, access log, 파기를 설계한다.

- 주민등록번호 전체 저장을 기본 금지하고 별도 법적 근거를 검토
- 신분증 OCR 원본과 `확인 성공/방법/시각/담당자` 결과를 분리
- 여권/외국인등록증도 최소수집·별도 vault·자동삭제
- field masking, property/role scope, 열람/export 자체의 audit
- 마케팅 동의와 운영상 필수 알림의 목적을 분리

### 청소년/본인 확인

[관련 법령해석](https://www.law.go.kr/LSW/cgmExpcInfoP.do?cgmExpcDatSeq=375946&mode=2&ofiClsCd=350116)을 제품 정책으로 옮길 때 연령확인 결과, 동반인 검토, 수동 예외/거절 사유, 담당자·시간·방법을 기록하되 원본 신분증을 무기한 보존하지 않는다. “모든 미성년자 숙박 금지” 같은 단순 규칙은 피하고 업종·동반관계별 법률 검토를 거친다.

### 취소·환불

[한국소비자원 안내](https://www.kca.go.kr/webzine/board/view?div=kca_2108&linkId=334&menuId=MENU00307)처럼 성수기/비수기, 주중/주말, 취소 시점, no-show, 귀책/천재지변에 따라 규칙이 달라질 수 있다.

- 예약 당시 policy version/season calendar snapshot
- penalty 자동계산 근거, exception approval, evidence
- received-at, actor/source, refund transaction와 audit

### 전자증빙·세무 인터페이스

[국세청 전자(세금)계산서·현금영수증·신용카드 안내](https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7786&mi=2458)를 확인해 공급가/세액, 카드 승인/취소, 현금영수증/세금계산서 발급·취소·전송 상태, payer와 공급받는 자, OTA gross/net/commission을 분리한다. 직접 법정 전송을 만들지 않으면 홈택스/ASP/ERP export/acknowledgement를 명확히 한다.

### 배리어프리 키오스크

[보건복지부 안내](https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=375590&mid=a10503000000&nPage=186&tag=)와 실제 장비 인증 범위를 확인한다. 낮은 화면, 물리/점자 입력, TTS/이어폰, 확대/고대비, 시간연장, 호출/직원 보조, 장애 시 대체경로와 기능 health check가 필요하다. WINGS Smart Kiosk의 [접근성 품질인증 공개자료](https://www.yanoljagroup.com/en/press_release/view?id=1560)는 기능 체크리스트 참고가 된다.

### 생활숙박/분양형/장기체류

[생활숙박시설 건축기준](https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000205750&chrClsCd=010201)과 실제 영업형태를 확인한다. 선택 범위에 따라 unit owner, owner stay/판매 가능 기간, 매출·수수료·비용 배분, 관리비·공과금·보증금, owner statement, 월 청구, 장기 cleaning, 사업자/업종 속성이 필요하다.

### PCI DSS

[PCI DSS](https://www.pcisecuritystandards.org/standards/pci-dss/)에 따라 PSP hosted fields/redirect/tokenization을 우선하고 PMS가 raw PAN을 받지 않게 한다. CVV/PIN/track data는 승인 후 암호화 여부와 무관하게 저장하지 않는다. payment FSM, webhook signature/replay 방지, idempotency, refund/void dual control, settlement reconciliation을 구현한다. 결제를 전부 외주화해도 merchant의 적용 책임이 자동으로 사라지는 것은 아니므로 scope를 QSA/공식 문서로 확인한다.

### PMS 특화 보안

[NIST SP 1800-27 Securing Property Management Systems](https://www.nccoe.nist.gov/publication/1800-27/)는 PMS, POS, CRS, authorized devices/door locks, guest Wi-Fi의 공격면을 함께 다룬다.

- PMS/POS/door lock/직원망/guest Wi-Fi network segmentation
- encryption, tokenized payment, authenticated devices, configuration control
- integration/admin/security event collection과 incident workflow
- 원격/관리자 MFA, secret rotation, vendor access expiry
- door/key issue/revoke/reissue/access log와 offline fallback

[OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)과 [Logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)을 기준으로 default deny, 매 요청 authorization, property scope, append-only/tamper-evident audit, 민감정보 log 금지를 적용한다.

---

## 15. 막힌 자료를 조사하는 합법적 대체 경로

사용자가 말한 “우회”는 인증·paywall·CAPTCHA·접근제어를 뚫는 방식이 아니라 **같은 정보를 제공하는 공식 공개 경로를 찾는 것**으로 한정한다.

### 권장 순서

1. 공식 help center/knowledge base의 다른 host 확인
   - Salesforce help: `/s/article/...`, `?language=en_US`
   - Zendesk/Freshdesk: `/hc/en-us`, `/support/solutions`
2. 공식 제품 페이지보다 상세한 public manual, release note, API docs, status page 검색
3. 공식 PDF/brochure/CDN와 앱스토어 listing 확인
4. 공식 sitemap/site search와 정확한 feature명 검색
5. public GitHub repository의 release/tag/commit/tree/license/test/docker 확인
6. app marketplace/integration directory에서 실제 connector·scope 확인
7. locale route가 깨졌으면 공식 영문/다른 언어 공개 도움말로 동일 문서 확인
8. 현재 페이지가 사라졌으면 공식 보도자료/특허/인수사·연동사의 현재 공개 문서로 교차 검증
9. public web archive는 역사적 사실 확인에만 사용하고 현재 기능의 근거로 단독 사용하지 않음
10. 마지막은 vendor demo/trial/API sandbox/보안 문서·DPA·SLA를 정식 요청

### 이번 조사에서 실제 적용한 예

- 과거 Y PMS/Y Kiosk PDF가 redirect되어 현재 YCS Freshdesk, WINGS 공식 자료, 야놀자 그룹 공개자료로 제품 세대를 분리해 확인
- iCrew는 403이어서 credential/차단 우회 없이 핵심 비교에서 제외
- RUMY/iM GATE는 현재 공식 판매 상태가 확인되지 않아 보도자료·특허·현재 연동사 자료를 역사적 참고로만 사용
- Oracle은 public product documentation, Mews/Stayntouch/Cloudbeds는 public help center 사용
- 오픈소스는 README만 믿지 않고 실제 module directory, release, commit, license를 대조

### 하지 않는 것

- 타인의 계정/쿠키/credential 사용
- 로그인·paywall·CAPTCHA·robots/보안장치 우회
- 비공개 partner API 호출이나 credential 추출
- 이용약관을 위반하는 scraping/자동화
- cache/snippet 한 줄만으로 현재 기능을 확정

---

## 16. 벤더 데모·도입 검증 질문

상용 PMS/채널/PG/키오스크를 검토할 때 아래 질문에 실제 화면/API/장애 사례로 답하도록 요구한다.

### 예약·재고

- group/multi-room/linked/shared/split reservation이 어떻게 모델링되는가?
- room move, 부분 취소, 연장, no-show, early departure의 재고/금액/감사 영향은?
- overlapping inventory를 DB/transaction 수준에서 어떻게 막는가?
- active hold TTL, overbooking limit, OOO/OOS denominator 정책은?
- day-use와 overnight가 같은 객실에서 충돌하지 않도록 어떻게 계산하는가?

### 채널

- 연결 채널별 ARI와 create/modify/cancel/no-show의 양방향 범위는?
- channel mapping/version과 last acknowledged value를 볼 수 있는가?
- 중복·역순·누락 webhook, retry/dead-letter/reconciliation은?
- 장애 중 수동 처리 후 복구할 때 중복 예약을 어떻게 막는가?
- OTA gross/net/commission/promotion/VCC/payout 대사가 가능한가?

### 결제·정산

- raw PAN/CVV가 PMS에 들어오는가, PCI scope/SAQ는 무엇인가?
- preauth/capture/void/partial refund/chargeback 상태와 idempotency는?
- Folio split/routing/company AR/city ledger/cashier/night audit은?
- ERP export가 실패하거나 일부 reject되면 재처리/대사가 가능한가?

### 운영·보안

- HK inspection/re-clean/DND/rush/SLA와 offline mobile은?
- OOO/OOS/work order/판매재개가 어떤 승인 흐름으로 연결되는가?
- property tenant isolation, 외주 staff scope, refund/rate/admin approval은?
- audit log에 before/after/reason/approver/correlation이 남고 변조 탐지가 가능한가?
- RPO/RTO, restore drill, incident history, pen test/SOC/ISO, DPA/국외이전은?

### 계약·데이터 이동

- 고객이 원본 reservation/folio/payment/audit/channel event를 export할 수 있는가?
- 계약 종료 시 데이터 반환/삭제 기간과 비용은?
- API rate limit, webhook SLA, sandbox, versioning/deprecation은?
- connector가 vendor 본체 기능인지 제3자/유료 add-on인지?

---

## 17. 의사결정표 — 메뉴 개정과 초기 구현 제안

메뉴 구분은 2026-11-18 기준으로 수정했다. 아래 결함·개발 우선순위는 초기 조사 당시의
제안이며 착수 전에 현재 소스와 구현 상태를 확인한다.

### 지금 유지할 것

- `운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`의 네 영역
- 운영 홈을 summary→deep link로 구성한 방향
- 객실 현황+calendar/timeline의 작업 UX
- Building→RoomType→Room, RatePlan/CalendarDay, ScheduleBlock의 기본 도메인
- dashboard의 snapshot/section status, timezone을 고려하려는 구조

### 즉시 고칠 것

- server/frontend/document 상태 enum 통일
- operator 예약 생성·상세·변경·check-in/out 실제 API
- API 모드 Mock fallback 정책 정리와 명시적 demo seed
- Room.status에 섞인 occupancy/HK/sellability 분리
- 예약/객실 일정 constraint와 migration 실행 보장
- dashboard와 상세 목록 count의 동일 query contract

### 다음에 만들 것

- 하우스키핑·유지보수·exception/task center
- guest/resident profile, contract/e-sign, deposit/recurring billing
- Folio/payment/refund/reconciliation
- rate/restriction/channel adapter와 interface health
- report semantic definitions와 ERP export

### 나중에 만들 것

- 완전 ERP의 구매/원가/인사/급여/GL
- 고급 RMS/AI forecast
- owner/trust accounting과 분양형 정산
- kiosk/door lock/IoT의 다수 장비 직접 제어

### 한 문장 제품 원칙

> 운영 홈은 현황을 요약하고, 운영 업무는 실제 건을 처리하며, 객실 관리는 공간·상품·요금·정책·자동화·연동을 관리하고, 분석·보고서는 같은 운영 기록을 집계한다.

---

## 18. 주요 출처 묶음

### 해외 상용 PMS

- Oracle: [Home dashboard](https://docs.oracle.com/en/industries/hospitality/opera-cloud/26.3/ocsuh/c_home_dashboard.htm), [Reservations](https://docs.oracle.com/en/industries/hospitality/opera-cloud/22.3/ocsuh/c_about_reservations.htm), [Housekeeping](https://docs.oracle.com/en/industries/hospitality/opera-cloud/21.5/ocsuh/c_housekeeping_room_management.htm)
- Mews: [Dashboard](https://help.mews.com/s/article/your-dashboard), [Products](https://www.mews.com/en/products), [Housekeeping](https://www.mews.com/en/products/housekeeping-software)
- Cloudbeds: [PMS](https://www.cloudbeds.com/property-management-system/), [Dashboard](https://myfrontdesk.cloudbeds.com/hc/en-us/articles/115000400634-Dashboard-Everything-you-need-to-know), [Distribution](https://myfrontdesk.cloudbeds.com/hc/en-us/articles/20380149515547-Channel-distribution-Distribution-page-overview)
- Guesty: [Product overview](https://help.guesty.com/hc/en-gb/articles/9391073145885-About-Guesty), [Multi-calendar](https://help.guesty.com/hc/en-gb/articles/35248534418461-Managing-reservations-in-the-Multi-Calendar), [Accounting reports](https://help.guesty.com/hc/en-gb/articles/9358130376477-Accounting-reports-Overview)
- Hostaway: [Overview](https://support.hostaway.com/hc/en-us/articles/360002572393-About-Hostaway), [Tasks](https://support.hostaway.com/hc/en-us/articles/360036506093-Tasks-Create-Manage-Assign-Tasks), [Payments](https://support.hostaway.com/hc/en-us/articles/14677408175131-Guest-Payments-Overview-Management)
- RMS: [Hotel PMS](https://www.rmscloud.com/solutions/hotel-pms), [Multi-property](https://www.rmscloud.com/solutions/multi-property-management-system), [Housekeeping](https://support.rmscloud.com/hc/en-gb/articles/11294139436431-Housekeeping-Overview-Activation)
- Stayntouch: [Dashboard](https://stayntouch.freshdesk.com/support/solutions/articles/24000050614-dashboards-overview), [Cloud PMS](https://www.stayntouch.com/cloud-pms), [OOO/OOS](https://stayntouch.freshdesk.com/support/solutions/articles/6000067179-update-room-status-put-room-ooo-oos)
- Apaleo: [Open PMS](https://apaleo.com/open-pms), [Tech stack](https://apaleo.zendesk.com/hc/en-us/articles/4557854545682-Building-your-tech-stack-with-Apaleo)
- [Little Hotelier](https://www.littlehotelier.com/), [RoomRaccoon](https://roomraccoon.com/solutions/hotel-management-software/), [Lodgify](https://www.lodgify.com/property-management-software/), [Hotelogix](https://www.hotelogix.com/products/property-management-system)

### 한국 PMS·운영

- [산하정보기술 WINGS solution](https://www.sanhait.co.kr/view/viewLink.do?page=homepage%2FKOR%2Fservice%2Fsolution)
- [Yanolja Cloud Solution knowledge base](https://yanoljacloudsolution.freshdesk.com/en/support/solutions)
- [ONDA FAQ](https://www.onda.me/faq), [ONDA Hotel Plus](https://www.onda.me/hotel-plus), [ONDA developer FAQ](https://developers.onda.me/docs/faq/)
- [VENDIT VPMS](https://www.vendit.co.kr/pms/), [VCMS](https://www.vendit.co.kr/cms/)
- [DOWHAT](https://dowhat.io/), [DOWHAT Housekeeping](https://dowhat.io/35)
- [H2O Hospitality](https://www.h2ohospitality.io/), [Smart FMS](https://www.h2ohospitality.io/sub/hospitality/fms.html)
- [HotelStory PMS](https://www.hotelstory.com/svc/pms), [ROONET PMS](https://www.roonet.ai/platform/property_management_system), [OA PMS](https://www.oapms.com/solution/pms), [DAOL-PRO](https://daolvision.com/jsp/content/solution/hotel.jsp), [Trip11](https://www.trip11.kr/service.html)

### 오픈소스·보안·법규

- [HAIP](https://github.com/TelivityAI/haip), [Kamra PMS](https://github.com/Kamra-PMS/kamra-pms), [QloApps](https://github.com/Qloapps/QloApps), [FewohBee](https://github.com/developeregrem/fewohbee), [HotelDruid](https://www.hoteldruid.com/en/)
- [NIST SP 1800-27](https://www.nccoe.nist.gov/publication/1800-27/), [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [OWASP Logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), [PCI DSS](https://www.pcisecuritystandards.org/standards/pci-dss/)
- [개인정보보호법](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B0%9C%EC%9D%B8%EC%A0%95%EB%B3%B4%EB%B3%B4%ED%98%B8%EB%B2%95), [개인정보 안전성 확보조치 기준](https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000281400&chrClsCd=010201), [국세청 전자증빙](https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7786&mi=2458)

---

## 부록 A. 현재 코드 근거 빠른 색인

- Sidebar/route: `frontend/app/components/operator/OperatorSidebar.vue:31-45`, `frontend/app/routes/operator-routes.ts:4-38`
- Dashboard: `backend/app/domains/dashboard/router.py:26-40`, `repository.py:19-108`, `service.py:100-178,395-515`; `frontend/app/adapters/operator/api-dashboard-adapter.ts:388-402`
- Booking: `backend/app/domains/booking/router.py:49-140`, `service.py:316-670`, `repository.py:233-250`
- Reservation UI gaps: `ReservationsView.vue:148-169`, `ReservationCreateView.vue:136-163`, `api-operator-adapter.ts:203-233`, `reservations/[reservationId].vue:3-21`
- Room Mock: `frontend/app/features/operator/rooms/components/RoomsView.vue:227-310`, `room-operations.mock.ts`
- Models: `backend/app/db/models.py:232-580`
- Exception: `backend/app/domains/exceptions/router.py:30-75`, `repository.py:112-172`
- Migration gap: `backend/migrations/20260804_reservation_stability.sql:4-54`, `docker-compose.yml:37-56`

## 부록 B. 용어

| 용어 | 의미 |
|---|---|
| PMS | 예약, 객실/Stay, Folio를 중심으로 숙소 운영을 기록하는 원장 |
| CRS | 여러 판매채널과 지점의 중앙 예약/가용성/요금 계층 |
| CMS/Channel Manager | OTA에 ARI를 보내고 예약/변경/취소를 받는 연결 계층. 콘텐츠 관리 CMS와 혼동 주의 |
| ARI | Availability, Rates, Inventory/Restrictions 문맥으로 쓰이는 채널 데이터 |
| RMS | 수요·pace·경쟁가 등을 기반으로 요금/재고 결정을 지원하는 수익관리 |
| Folio | 한 투숙/계약의 charge, tax, discount, payment allocation을 모은 운영 subledger |
| OOO/OOS | 판매불가/서비스중단 객실. 내부 정의와 KPI denominator 정책을 고정해야 함 |
| OTB | 현재 장부에 올라온 확정 미래 예약. forecast가 아님 |
| Pickup/Pace | 같은 stay date의 예약량 변화/축적 속도 |
| ADR/RevPAR | 평균 객실단가 / 판매가능 객실당 객실매출 |
| Night audit | 당일 운영·재무 posting을 검증하고 business date를 넘기는 마감 |
