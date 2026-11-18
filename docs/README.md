# Flexible Stay 문서 안내

## 운영자 화면 설계

운영자 메뉴 이름과 화면별 기능 책임은 2026-11-18 개정한
[운영자 메뉴 구조와 화면별 역할](OPERATOR_INFORMATION_ARCHITECTURE.md)을 기준으로 한다.

`운영 홈 / 운영 업무 / 객실 관리 / 분석·보고서`의 네 영역과 각 하위 기능,
메시지·문의의 세 탭, 요청·작업의 연결 흐름을 정의한다. `객실 관리`는 기존
`통합 관리`의 범위를 유지한 새 이름이며 정책·자동화·연동도 포함한다.
목표 설계와 실제 구현 상태는 구분한다.

| 문서 | 역할 |
|---|---|
| [운영자 메뉴 구조와 화면별 역할](OPERATOR_INFORMATION_ARCHITECTURE.md) | 최신 메뉴·기능 책임·연결 기준 |
| [제품·프론트·예약 아키텍처](CO_LIVING_MVP_PRODUCT_ARCHITECTURE.md) | 제품 범위, 지점·상품·호실, 예약·재고 도메인 |
| [계정·포털·워크스페이스](IDENTITY_PORTAL_WORKSPACE_ARCHITECTURE.md) | 인증, 포털, 테넌트·권한과 라우트 경계 |
| [운영 홈·객실 화면 UI/UX](dashboard/DASHBOARD_UI_UX_DESIGN.md) | 홈 요약, 객실 보드·달력, 필터·드로어·데이터 계약 |
| [백엔드 인증 개발 계획](BACKEND_AUTH_DEVELOPMENT_PLAN.md) | 인증·권한 구현 계획 |
| [배포 안내](DEPLOYMENT_VERCEL_RENDER_NEON.md) | Vercel·Render·Neon 배포 구성 |

## 조사·참고 자료

다음 문서의 조사 당시 화면·코드·외부 제품 평가는 해당 기준일의 기록이다.
2026-11-18 이후 메뉴와 화면 역할을 적용할 때는 위 정보구조 기준을 우선한다.

- [대시보드 벤치마크](dashboard/DASHBOARD_BENCHMARK_RESEARCH.md)
- [코리빙 1~3명 운영팀 청사진](research/COLIVING_1_TO_3_ADMIN_PMS_BLUEPRINT_2026-08.md)
- [ERP/PMS 종합 벤치마크](research/PMS_ERP_COMPREHENSIVE_BENCHMARK_2026-08.md)
- [이지램스 참고](reference/이지렘스.md)

`audits/`, `design-qa/`, `design-proposals/`, `research/evidence/`의 캡처는
관찰·제안 시점의 자료이며 최신 기능 구현이나 배포 완료의 증거로 대신 사용하지 않는다.
