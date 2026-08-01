# Flexible Stay Frontend

Nuxt 4 + TypeScript로 만든 Flexible Stay 프론트엔드 프로토타입입니다.

- 실제 DB/API 연결 없음
- 실제 JWT 생성·서명 없음
- 공개 탐색·견적·예약은 Mock 데이터로 동작
- 관리자 운영 홈·객실 현황·예약 달력도 Mock 데이터로 동작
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
- `/admin/dashboard` 관리자 운영 홈
- `/admin/reservations` 예약 관리
- `/admin/reservations/new` 예약 등록 입력·검증 시연
- `/admin/rooms?view=status` 객실 현황
- `/admin/rooms?view=calendar` 예약 달력 (`range=month` 기본)
- `/admin/buildings` 지점 관리
- `/admin/room-types/room-standard-seongsu` 객실 타입 빌더

## 관리자 화면 Query 계약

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
