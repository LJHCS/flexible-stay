# Operations home redesign QA — 2026-10-27

Final result: **passed** for this implementation. The older report below is retained as historical context.

## Reference and evidence

- Selected source: docs/design-proposals/operations-home/04-approved-combined.png (1487 × 1058).
- Local route: http://localhost:3000/app/w/jinsung-stay/dashboard
- Desktop capture: docs/design-proposals/operations-home/implementation-desktop.jpg, viewport 1487 × 1058, full-page image 1472 × 1176 (15px browser scrollbar).
- Mobile capture: docs/design-proposals/operations-home/implementation-mobile.jpg, viewport 390 × 844, full-page image 375 × 2603.
- Reference and implementation images inspected together in the same comparison input; independent Hallmark finish reviewer also compared the pair.
- Captures use a separate in-app browser mock session with a temporary sample property. No backend data was written.

## Findings resolved and deliberate differences

- Preserved the selected forest sidebar, flat four-metric strip, finance/exception split and three schedule groups.
- Increased key type sizes and consolidated schedule notes into two lines to improve scanning.
- Preserved existing per-group calendar links and operational metadata even where the concept omitted them; these add a little page height.
- Added a mobile menu toggle that retains account, settings and all submenu links. All nine schedule rows and their notes remain available.
- Mobile document width was 375px at a 390px viewport; no horizontal overflow.
- Mock confirmation reduces the home pending count from 7 to 4 when the three approval items are acknowledged. Real API-mode metric calculation is unchanged.

## Verification

- 30 targeted dashboard, finance, schedule, navigation and property-onboarding tests: passed.
- Nuxt typecheck: passed.
- Production build: passed.
- git diff --check: passed (line-ending notices only).
- Browser console: no error/warn entries in the reviewed session.
- Settings open/close, mobile menu and submenu toggles, reservation-registration navigation, property/all-property switching, task confirmation and return-to-home: passed.
- All generated schedule/report destinations retained the selected building/date, and all-property mode removed the building filter as expected.
- Hallmark static lint: 0 FAIL, 0 REFLEX, 1 WARN (F7 answered: uniform navigation and menu control styling is intentional).
- Automated Hallmark render tier did not run because puppeteer-core is not installed. Browser screenshots and interaction checks above provide separate visual verification; no automated-render pass is claimed.
- Independent Hallmark finish review: ship; scores P4 H5 E4 S4 R5 V4; no unresolved material findings.

## Scope and limitations

- Operator sidebar/layout and operations-home presentation changed; existing backend adapters, reservation routes and finance calculations retained.
- Finance and daily schedules remain explicitly labelled sample data in mock mode.
- Existing user changes in frontend/package-lock.json were left untouched.
- Temporary viewport override reset; the verified local home tab remains available.

---

# Design QA

## Evidence

- Visual source of truth: `C:\Users\hurtt\.codex\generated_images\01a03689-620a-7933-81b7-bd9f34cb796a\exec-d04a3419-ab84-4de6-9f61-24784d399fe9.png`
- Source dimensions: 1672 x 941 px
- Intended QA viewport: 1672 x 941 px at 1x density
- Local dashboard: `http://127.0.0.1:4173/app/w/jinsung-stay/dashboard`
- Local operations policy: `http://127.0.0.1:4173/app/w/jinsung-stay/operations/policies`
- Required states: dashboard default view; integrated-management submenu expanded; operations-policy page; settings overlay opened from the bottom-left gear button
- Implementation screenshots: unavailable

## Comparison Status

- Full-page source/prototype comparison: blocked
- Integrated-management navigation and operations-policy page review: blocked
- Focused settings-overlay comparison: blocked
- Visual hierarchy, spacing, typography, overflow, and responsive review: blocked
- Browser interaction and console review: blocked

The Codex in-app browser and Chrome bridge both fail to initialize because their browser service does not resolve inside a configured trusted code path. Because no browser-rendered implementation screenshot can be captured, the source and prototype cannot be placed in the same comparison input as required.

## Non-visual Verification

- Frontend test suite: passed (87 tests)
- Nuxt typecheck: passed
- Production build: passed
- Local operations-policy route: HTTP 200
- `git diff --check`: passed; only line-ending notices were reported

## Remaining QA

After browser access is restored or an approved standalone Playwright fallback is available:

1. Capture the dashboard at 1672 x 941.
2. Expand integrated management and capture the navigation state and operations-policy page.
3. Open the gear-triggered settings overlay and confirm that operations policy and automation are absent.
4. Compare each capture beside the visual source at the same viewport.
5. Fix visible P0/P1/P2 issues, verify interactions and console output, then repeat the comparison.

final result: blocked

---

# Design QA — 객실 현황 Room Rack

## Evidence

- Source visual truth: `C:\Users\hurtt\.codex\generated_images\01a03689-620a-7933-81b7-bd9f34cb796a\exec-2ce7551b-44e7-421f-a7b3-d72eaeeada28.png`
- Source dimensions: 1487 x 1058 px
- Intended comparison viewport: 1487 x 1058 CSS px at 1x density
- Implementation route: `http://127.0.0.1:4173/app/w/jinsung-stay/rooms`
- Implementation state: latest operator shell, `객실 현황` tab, floor-grouped Room Rack
- Implementation screenshot: unavailable

## Full-view Comparison Evidence

Blocked. The source mock was opened and inspected, but the Codex browser runtime cannot initialize because its browser service is outside the configured trusted code path. A browser-rendered implementation capture could not be created at the matching viewport, so the source and implementation cannot be placed into one comparison input.

## Focused Region Comparison Evidence

Blocked for the same reason. The intended focused region is the floor header and six-column room tile rack. Code inspection is not being substituted for visual comparison.

## Non-visual Verification

- The latest sidebar, top bar, filters, calendar views, and room detail drawer were left unchanged.
- Room cards now retain only the operational status marker, room number, room type, and applicable guest name.
- Stay dates, next actions, repeated icons, shadows, and lift animation were removed from the card surface.
- Card selection still emits the room and opens the existing `RoomDetailDrawer` through `RoomsView.openRoom`.
- Responsive rack density is 6 / 5 / 4 / 3 / 2 / 1 columns by viewport.
- Frontend tests: passed (88 tests).
- Nuxt typecheck: passed.
- Production build: passed after rerunning outside the filesystem sandbox because Windows `readlink` access was denied in the sandbox.
- Local room route: HTTP 200.
- `git diff --check`: passed; only line-ending notices were reported.

## Findings

- [P1] Browser-rendered visual comparison is unavailable
  - Location: full room operations page and focused Room Rack region.
  - Evidence: the source image is available, but the implementation screenshot is missing because browser initialization fails before capture.
  - Impact: exact spacing, six-column fit, typography, overflow, and drawer interaction cannot receive a visual pass.
  - Fix: restore the Codex browser trusted-path configuration, or explicitly approve a standalone Playwright capture, then compare both images at 1487 x 1058.

## Comparison History

- Initial pass: blocked before comparison; no P0/P1/P2 visual iteration was possible.
- Code-level fixes completed before capture: compact tile height, flat borders, six-column rack, simplified content, and preserved drawer connection.

## Follow-up Checklist

1. Capture the implementation at 1487 x 1058 with `객실 현황` selected.
2. Compare the full view and a focused floor-rack crop beside the source image.
3. Click occupied, vacant, and blocked rooms and verify the right drawer.
4. Check console errors and responsive layouts.
5. Fix any visual P0/P1/P2 findings and rerun the comparison.

final result: blocked

---

# Design QA — 첫 지점 등록 온보딩

## Evidence

- Visual source of truth: `C:\Users\hurtt\.codex\generated_images\01a03b88-26a6-7fb0-84e9-afa46d583e2f\exec-9800e68c-2c4b-428d-bc9b-e12e5fe136eb.png`
- Source dimensions: 1697 x 927 px
- Comparison viewport: 1697 x 927 CSS px at 1x density
- Implementation route: `http://127.0.0.1:4173/app/w/jinsung-stay/dashboard`
- Implementation state: 지점 0개, 운영 홈, 통합 관리 메뉴 펼침, mock mode
- Desktop screenshot: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\implementation-1697x927.png`
- Mobile screenshot: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\implementation-650x900.png`
- Source/implementation comparison: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\comparison-source-implementation.png`

## Full-view Comparison

- The giant outer onboarding card was removed. The content now uses the full workspace to the right of the fixed sidebar.
- The onboarding copy and the progress panel form a centered two-column composition at desktop width.
- The progress panel is the only card surface, preserving hierarchy without creating a card-inside-card layout.
- Typography, metadata, CTA hierarchy, and whitespace follow the selected source while retaining the existing operator shell.
- The source and rendered implementation were reviewed side by side at the same 1697 x 927 dimensions. The implementation is intentionally centered more precisely in the available workspace than the illustrative source.

## Focused Layout Evidence

- Workspace stage: x 302, y 27, width 1365.14, height 852.43.
- Copy block: x 418.57, y 261.90, width 620, height 382.62, centerY 453.2098.
- Progress panel: x 1150.57, y 275.64, width 400, height 355.14, centerY 453.2143.
- The vertical-center difference is approximately 0.0045 px.
- Primary CTA renders at 230 x 60 px and preserves the existing first-property registration route.
- At 650 x 900, both columns collapse into one column, the CTA becomes full width, and `bodyScrollWidth` remains 635 px with no horizontal overflow.

## Interaction and Console Review

- Clicking `지점 정보 입력하기` navigates to `/app/w/jinsung-stay/buildings/new?source=first`.
- Returning to the dashboard restores the onboarding state correctly.
- No onboarding-specific interaction error was observed.
- Existing development-only authentication reload hydration warnings remain in the console; they predate this component change and do not block the onboarding flow.

## Verification

- Frontend tests: passed (98 tests).
- Nuxt typecheck: passed.
- Desktop and mobile browser captures: passed.
- Horizontal overflow review: passed.
- Full source/implementation visual comparison: passed.

## Findings and Iteration History

- [P2, fixed] The first CTA rendered smaller than the selected visual direction. It was updated to 230 x 60 px.
- [P2, fixed] The mobile rule did not consistently activate at an exact 650 px browser width. The breakpoint was moved to 680 px and verified at 650 x 900.
- No remaining P0, P1, or P2 visual issues were found.

final result: passed

---

# Design QA — 지점 등록 3번 시안 구현

## Evidence

- Visual source of truth: `C:\Users\hurtt\.codex\generated_images\01a03b88-26a6-7fb0-84e9-afa46d583e2f\exec-746b477e-b46c-4249-a4a1-43d2b2384da7.png`
- Source dimensions: 1487 x 1058 px.
- Implementation route: `http://127.0.0.1:4173/app/w/jinsung-stay/buildings/new?source=first`
- Implementation viewport: 1487 x 1058 CSS px at 1x density.
- Implementation state: 첫 지점 등록, `지점만 생성`, `DRAFT`, 선택 정보 펼침, 상세 필드 접힘.
- Desktop screenshot: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\implementation-desktop-final.png`
- Mobile screenshot: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\implementation-mobile.png`
- Same-input source/implementation comparison: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\comparison-final.png`

## Required Fidelity Surfaces

- Layout: the fixed product sidebar is preserved; the registration workspace uses the selected left step rail and one full-width form surface. The rail and form align to the same vertical workspace bounds.
- Typography: the selected heading hierarchy, compact labels, helper copy, and Korean line wrapping are retained. The source eyebrow `운영 준비` is intentionally omitted per the user's annotation.
- Color and controls: active blue, completed green, neutral border palette, field heights, accordion treatments, and sticky footer actions match the selected direction while reusing the product's icon library.
- Content: all existing backend-facing property, optional, advanced JSON, inventory, rate plan, stay-rule, and room-generation inputs remain present. The visual reorganization does not remove request fields.
- Responsive behavior: the workspace becomes one column at 1040 px, the rail becomes a compact grid, and fields/actions stack at mobile widths. At 390 x 844, document scroll width is 375 px for an inner width of 390 px with no document-level horizontal overflow.

## Interaction and Console Review

- `등록 범위 변경` opens the existing registration-mode chooser.
- Selecting `객실까지 한 번에` reveals the existing 객실 타입·요금제·호실 workflow and updates the mode summary.
- Selecting `지점만 생성` restores the property-only workflow.
- A live 지점명 input was entered and read back, then cleared without submitting or creating data.
- The `이전` link resolves to the first-property dashboard route.
- A fresh browser tab loaded the final route with zero console errors.

## Comparison History

- [P2, fixed] The first implementation rendered the step rail as a short card and separated the mode banner from the form surface. The rail was extended to the workspace height and the banner/form/footer were unified into one surface.
- [P2, fixed] Preserving the previous top back-link pushed the footer just beyond the selected 1058 px frame. It was removed; the bottom `이전` action preserves navigation and the frame now differs from the viewport by only 5 px of vertical scroll.
- [Intentional] The source contains `운영 준비`; the implementation removes it exactly as requested.
- No remaining P0, P1, or P2 visual issues were found in the final side-by-side comparison.

## Verification

- Frontend tests: passed (98 tests).
- Nuxt typecheck: passed.
- Desktop visual comparison: passed.
- Mobile overflow and stacking review: passed.
- Mode switching, live input, navigation target, and fresh console review: passed.

final result: passed

---

# Design QA — 첫 지점 등록 단계 중심 정렬 재검증

## Evidence

- User-reported source capture: `C:\Users\hurtt\AppData\Local\Temp\codex-clipboard-defa0857-a0b5-40a1-87c9-010f94b90ffc.png`
- Source capture dimensions: 706 x 619 px; cropped high-density component capture with unavailable original device scale.
- Desktop implementation screenshot: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\implementation-centered-1697x927.jpg`
- Desktop implementation dimensions and viewport: 1697 x 927 px, 1697 x 927 CSS px, deviceScaleFactor 1.
- Focused implementation crop: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\implementation-progress-centered-400x355.png`
- Focused implementation crop dimensions: 400 x 355 px matching the 400 x 355 CSS px desktop card.
- Combined focused comparison: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\first-property-onboarding\comparison-progress-before-after.png`
- Normalization: the implementation card crop was scaled to the source card's outer bounds only for the combined visual comparison; DOM measurements use unscaled CSS pixels.
- State: 지점 0개, 운영 홈, 통합 관리 메뉴 펼침, mock mode.

## Full-view Comparison

- The desktop onboarding composition remains centered in the workspace and has no horizontal overflow.
- The progress card retains its 400 x 355 px desktop dimensions, so the surrounding two-column composition does not shift.
- The 706 x 1000 responsive browser check also keeps the full progress card visible without overflow.

## Focused Comparison

- The combined before/after image shows that the original step group was biased toward the card top, while the revised group is centered within the card.
- Card centerY: 726.3839 px.
- Visible marker/text group centerY: 726.3795 px; difference is approximately 0.0045 px.
- Step marker centers: 628.3840, 726.3840, and 824.3840 px, producing equal 98 px spacing.
- Each marker center differs from its associated text-group center by less than 0.005 px.
- Connector lines begin at the lower edge of each centered marker and end at the next marker edge.

## Required Fidelity Surfaces

- Fonts and typography: unchanged; existing hierarchy, weights, line heights, and Korean wrapping remain intact.
- Spacing and layout rhythm: fixed; inner top and bottom visual spacing are balanced and all three steps use equal spacing.
- Colors and tokens: unchanged; active blue, neutral borders, and text contrast remain consistent with the existing system.
- Image and icon fidelity: unchanged; existing icon-library assets remain sharp in the unscaled implementation capture.
- Copy and content: unchanged.

## Comparison History

- [P2, fixed] Step rows used top alignment, leaving the visible progress group above the card's visual center and slightly offsetting each marker from its text group.
- Fix: changed row alignment to center, centered the three-row grid within the fixed-height card, removed the text top offset, and recalculated connectors from each marker's centered position.
- Post-fix evidence: focused DOM metrics and the combined before/after comparison confirm exact card, row, marker, and text alignment.
- No remaining P0, P1, or P2 findings.

## Verification

- Frontend tests: passed (98 tests).
- Nuxt typecheck: passed.
- Desktop and responsive browser checks: passed.
- Browser console: no new onboarding-specific errors observed.

final result: passed

---

# Design QA — 지점 등록 3번 시안 최종 기록

- Source: `C:\Users\hurtt\.codex\generated_images\01a03b88-26a6-7fb0-84e9-afa46d583e2f\exec-746b477e-b46c-4249-a4a1-43d2b2384da7.png` (1487 x 1058).
- Implementation: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\implementation-desktop-final.png` at a 1487 x 1058 CSS-pixel viewport and 1x density.
- Same-input comparison: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\comparison-final.png`.
- Mobile evidence: `C:\Users\hurtt\Desktop\project\flexible-stay-clean\docs\design-qa\property-registration-option3\implementation-mobile.png` at 390 x 844 with no document-level horizontal overflow.
- Fidelity review: layout, typography, spacing, blue/green state palette, borders, fields, accordions, icons, and sticky actions pass. `운영 준비` is intentionally absent per user annotation.
- Interaction review: registration-mode chooser, inventory-mode reveal, property-mode restoration, live field input, and previous-route target pass.
- Verification: 98 frontend tests pass, Nuxt typecheck passes, and a fresh browser load reports zero console errors.
- Remaining P0/P1/P2 findings: none.

final result: passed

---

# Design QA — 운영 홈 Coral 3안 (2026-10-27)

## 범위와 비교 자료

- 선택 시안 원본: `C:\Users\lenovo\.codex\generated_images\01a17ae5-5e62-7470-a98d-e861dea9d7b7\exec-32d28d3b-84e1-419c-8846-160b1f6299fb.png`.
- 저장된 원본: `docs/design-qa/dashboard-coral/source-coral-option3.png` (1560 × 1008).
- 구현 URL: `http://localhost:3000/app/w/jinsung-stay/dashboard`.
- 최종 데스크톱: `docs/design-qa/dashboard-coral/implementation-desktop.png` (1545 × 998).
- 비교 CSS viewport: 1560 × 1008, devicePixelRatio 약 1. 캡처 도구가 반환한 실제 이미지 크기는 위와 같으며, 비교용 사본만 1560 × 1008에 비율 유지 정규화했다.
- 전체 비교: `comparison-desktop.png`; 상세 비교: `comparison-finance.png`, `comparison-schedule.png` (위와 같은 폴더).
- 모바일: `implementation-mobile.png`, CSS viewport 390 × 844, 전체 캡처 374 × 2296.
- 태블릿: `implementation-tablet.png`, CSS viewport 900 × 1000.
- 분석 화면: `analysis-desktop.png`.

## 상태와 의도적인 차이

- 정상 mock 로그인 후 UI에서 임시 지점 하나를 생성했다. 실제 계정이나 배포 데이터는 변경하지 않았다.
- 원본은 10월 가상 금액과 일정이 채워진 시안이다. 구현 캡처는 기존 mock의 기준일인 2026-07-30, 새 지점의 빈 일정, 재무 미연동 상태다. 금액과 일정 내용이 같은 상태인 비교는 아니며, 구조·스타일과 빈 상태를 검증했다.
- 월 매출·비용·수납·미수 및 청소 일정 API가 없어 `—`와 연결 전 안내를 표시한다. 실제 0과 미확인을 구분한다. 예정 입퇴실 시각도 계약에 없어 `미정`을 사용한다.
- 상단 4개 지표의 구조와 오른쪽 예외·할 일의 기존 DOM/스타일/행동은 유지했다. 오른쪽 기존 mock의 7건과 새 지점 지표 0의 차이는 기존 데이터 소스의 차이이며 이 작업에서 우측 데이터를 교체하지 않았다.
- 기존 Pretendard/Inter 계열과 Lucide 아이콘을 유지했다. 시안의 인물명, 날짜, 가상 데이터 안내 문구는 실제 제품에 하드코딩하지 않았다.

## 비교 결과 및 수정 이력

1. [P2, 수정] 첫 비교에서 중앙 제목·장부 항목과 하단 그룹 제목이 시안보다 작고, 금액 장부 위 구분선이 빠져 있었다.
   - 수정: 중앙·하단 제목 22px, 장부 항목 16px, 운영이익 제목 22px, 일정 그룹 제목 20px로 보정하고 장부 시작 구분선을 추가했다.
   - 이전 증거: `comparison-desktop-before.png`, `comparison-finance-before.png`.
   - 수정 후 증거: `comparison-desktop.png`, `comparison-finance.png`, `comparison-schedule.png`. 제목 위계·장부 구분·그룹 구조가 목표와 일치하며 남은 크기 차이는 기존 화면 유지 범위다.
2. [P2, 수정] 특정 지점 URL에서 ‘전체 지점’을 선택해도 URL 지점이 다시 적용되었다.
   - 수정: URL 지점은 초기 공유 선택으로 동기화하고, 전체 선택 시 query의 지점 키를 제거한다.
   - 검증: 실제 분석 화면에서 지점 선택 → 전체 지점으로 전환한 후 조회 범위와 URL에서 해당 지점이 제거됨을 확인. 홈과 분석의 실제 SFC 회귀 테스트 통과.
3. [P2, 수정] 일정/분석의 객실 대표 상태 필터는 같은 날 입퇴실하는 호실을 제외할 수 있었다.
   - 수정: 날짜·지점 범위를 유지한 예약 달력으로 연결하고 관련 status 필터를 제거했다. 재고 구성 링크도 선택 날짜 예약 달력으로 명시했다.
   - 검증: 링크 계약 테스트와 브라우저 달력 이동에서 기준일·달력 보기를 확인.

## 필수 시각 검토

- 글꼴·타이포그래피: 기존 한국어 글꼴을 유지하고 금액은 고정폭 숫자, 이익은 굵은 위계를 사용한다. 제목·행·보조 설명의 구분과 모바일 줄바꿈을 확인했다.
- 여백·배치: 상단 4개 → 중앙 장부/우측 예외 → 하단 3그룹 순서를 유지한다. 900px에서는 중앙 영역이 세로로, 390px에서는 일정 그룹도 세로로 전환된다.
- 색상·토큰: 새 두 컴포넌트 내부에 따뜻한 백색 `#fcfbf8`, 잉크 `#292726`, 얇은 중립 구분선을 적용했다. 링크의 기존 파랑은 유지한다. 미수금이나 미확인 값을 임의로 경고색 처리하지 않는다.
- 이미지·아이콘: 사진/삽화가 없는 화면으로 기존 로고·Lucide 아이콘을 재사용한다. 화면을 이미지로 붙이거나 아이콘을 별도 그림으로 흉내 내지 않았다.
- 문구·내용: 월간 집계 기간, 당월 청구분, 현재 지점, 미연동 상태가 구분된다. 홈에는 차트가 없고 분석 화면의 30일/7일 차트는 미래 확정 일정이라는 기존 계약에 맞춰 표시한다.
- 접근성: 제목/정의 목록/일정 목록 구조, 실제 링크, 상태·오류 안내, focus-visible을 사용한다. 숫자를 모르는 상태는 0으로 읽히지 않는다. 전체 스크린리더 감사는 수행하지 않았다.

## 검증

- 관련 Node 테스트: 46/46 통과 (집계 상태, 손익/기간, 예약-객실 결합, 범위·날짜 전환, 오래된 응답, 내비게이션, 기존 온보딩 계약 포함).
- Nuxt typecheck: 통과.
- 프로덕션 빌드: 최종 결과 아래 추가 기록.
- `git diff --check`: 통과.
- 실제 브라우저: 정상 mock 로그인, 임시 지점 생성, 홈 → 분석, 지점 → 전체 지점, 분석 구성 탭 전환, 운영 홈 복귀, 모바일 전체 일정 → 객실 달력 이동 확인.
- 문서 가로 넘침: 데스크톱 scrollWidth/clientWidth 1545/1545, 모바일 375/375, 태블릿 900/900.
- 콘솔: 최초 개발 서버/빌드 동시 실행에서 07:11 UTC 모듈 로딩 오류가 있었고 서버 재시작 후 해결했다. 이후 위 검증 동안 새 오류가 없었다.
- 잔여 범위: 실 API/DB 연결, 인증된 운영 데이터, 배포 검증, 채워진 금액·일정의 브라우저 검증은 포함하지 않는다. 금액/예약 모델의 채워진 값과 경계 조건은 단위 테스트로 검증했다.

남은 조치: 재무 집계와 청소 일정은 별도 데이터 계약이 마련되면 연결할 수 있다. 현재 요청한 UI 구현 범위에서 남은 P0/P1/P2 시각·탐색 결함은 없다.

final result: passed

최종 빌드 추가 기록: 모든 코드·스타일 보정 후 npm run build 재실행 통과 (exit 0). 최종 타입 검사와 46개 대상 테스트도 통과.

최종 실행 확인: 프로덕션 빌드를 localhost:3000에서 실행하고, 임시 지점 생성 후 운영 홈을 다시 확인했다. 최종 캡처는 docs/design-qa/dashboard-coral/implementation-production.png이며 해당 확인 구간의 브라우저 오류는 0건이다.
