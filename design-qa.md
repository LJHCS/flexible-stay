# 운영 홈 Design QA

## 비교 대상과 정규화

- 시각 기준 원본: `/Users/igeonho/.codex/generated_images/019fc10e-c775-7402-9a6d-5ee2331504db/exec-c4a78bdf-d292-4af8-a238-ea9867dbf4c1.png`
- Chrome 구현 캡처: `/Users/igeonho/.codex/visualizations/2026/08/02/019fc10e-c775-7402-9a6d-5ee2331504db/layout-stability-audit/07-after-desktop-composition-viewport.png`
- 전체 비교 이미지: `/Users/igeonho/.codex/visualizations/2026/08/02/019fc10e-c775-7402-9a6d-5ee2331504db/layout-stability-audit/08-design-qa-comparison.png`
- 차트 집중 비교 이미지: `/Users/igeonho/.codex/visualizations/2026/08/02/019fc10e-c775-7402-9a6d-5ee2331504db/layout-stability-audit/09-chart-region-comparison.png`
- 원본 픽셀: `1487 × 1058`; 구현 캡처 픽셀: `1425 × 869`
- 구현 CSS 뷰포트: `1440 × 1000`, `devicePixelRatio: 1`. Chrome 캡처는 브라우저 크롬과 고정 스크롤바를 제외한 콘텐츠 표면을 저장했다.
- 비교 정규화: 원본은 비율을 유지해 `1425 × 1000` 흰색 캔버스에 맞췄고, 구현 캡처도 확대 없이 같은 캔버스에 여백만 추가했다.
- 비교 상태: `선택일 구성`, 2026-07-30 mock 집계. 시안의 예시 수치와 구현 mock 수치 차이는 의도된 데이터 차이로 분류했다.

## Chrome 감사 및 수정 이력

1. **초기 감사 — P1 레이아웃 이동 발견**
   - 증거: `01-before-desktop-flow.png`, `02-before-desktop-composition.png`.
   - 1440px에서 `30일 흐름` 카드 높이는 `433.4375px`, `선택일 구성`은 `342.015625px`였다.
   - 아래 입주·퇴실 카드와 문서 높이가 함께 `91.421875px` 이동했다.

2. **1차 수정 — 공통 높이와 상태 보존**
   - 두 패널을 같은 CSS Grid 셀에 계속 렌더링해 현재 폭에서 더 큰 높이를 자동 예약했다.
   - 비활성 패널은 `visibility: hidden`, `inert`, `aria-hidden`으로 상호작용과 접근성 트리에서 제외했다.
   - 날짜별 수치 표를 두 보기에서 공통 유지하고, 충돌 안내 영역과 수치 열 너비를 예약했다.
   - 키보드 막대 선택은 `focus({ preventScroll: true })`로 변경했다.

3. **2차 수정 — 모바일 스크롤 앵커와 과도한 공백 제거**
   - 390px의 스크롤된 상태에서 Chrome의 자동 스크롤 앵커가 탭 전환 시 `73px` 움직이는 P2를 확인했다.
   - 카드에 `overflow-anchor: none`을 적용한 뒤 같은 상황의 `scrollY` 변화가 `0px`가 됐다.
   - 모바일 구성 화면을 컴팩트한 도넛+목록 2열로 바꿔 stage 높이를 `549.015625px`에서 `326.375px`로 줄였다.

4. **최종 검증 — 통과**
   - Chrome 폭 `1440, 1181, 1180, 901, 900, 761, 760, 390, 320px`에서 양방향 전환을 검사했다.
   - 모든 폭에서 차트 높이, stage 높이, 아래 카드의 문서상 위치, footer 위치, 문서 높이, `scrollY`, 보기 스위치 위치의 변화가 모두 `0px`였다.
   - 390px에서 3회 연속 왕복해도 모든 변화가 `0px`였다.
   - 키보드 Enter로 막대에서 구성 화면으로 이동할 때 `scrollY` 변화가 `0px`였고, 포커스는 활성 tabpanel로 이동했다.

## 최종 시각 검토

- **글꼴·타이포그래피:** 기존 운영 화면의 한글 계층, 숫자 tabular 정렬, 줄 높이와 굵기를 유지했다. 좁은 화면의 날짜 제목은 줄바꿈 대신 말줄임 처리해 높이가 변하지 않는다.
- **간격·레이아웃:** 데스크톱과 모바일 모두 두 보기의 외곽 카드, 아래 그래프, footer 위치가 고정된다. 모바일은 빈 공간을 남기지 않도록 도넛과 상세 목록을 함께 배치했다.
- **색상·토큰:** 기존 진한 녹색·민트·앰버·그래파이트 재고 색상과 카드·테두리 토큰을 그대로 사용했다.
- **이미지·아이콘 품질:** 별도 래스터 이미지가 필요한 화면이 아니며, 데이터 시각화는 선명하게 렌더링되고 UI 아이콘은 기존 Lucide 계열을 유지했다.
- **문구·콘텐츠:** `30일 흐름`, `선택일 구성`, OTB, 날짜별 수치 및 달력 이동 문구가 독립적으로 이해된다.
- **접근성:** tablist/tabpanel 관계, roving tabindex, 방향키·Home·End·Enter·Space, 비활성 panel의 inert 처리, 색상 외 수치 레이블을 확인했다.
- **비교 결론:** 전체 및 차트 집중 비교에서 이번 수정으로 새로 생긴 P0/P1/P2 시각 차이는 없다.

## 런타임 검증

- [x] Chrome 새로고침 이후 warn/error 로그 없음
- [x] `npm run typecheck` 통과
- [x] `npm test` 21/21 통과
- [x] `npm run build` 통과
- [x] `git diff --check` 통과

## 남은 P3

- 320px 데스크톱 Chrome의 고정형 스크롤바 환경에서는 프로젝트 전역 `min-width: 320px` 정책 때문에 문서에 일정한 15px 여유가 남는다. 두 보기 사이의 위치·폭·스크롤 변화는 없으며, 차트 기능이나 지속 노출 컨트롤을 가리지 않는다.

final result: passed
