import type {
  DashboardArrival,
  DashboardIssue,
  DashboardMetric,
  DashboardOccupancy,
} from "./dashboard.types";

export const dashboardMetrics: DashboardMetric[] = [
  {
    label: "전체 점유율",
    value: "84.8%",
    detail: "지난달보다 3.2%p 상승",
    trend: "up",
  },
  {
    label: "이번 달 입주",
    value: "18건",
    detail: "앞으로 7일 내 6건",
    trend: "neutral",
  },
  {
    label: "월 예상 매출",
    value: "₩67.4M",
    detail: "목표 대비 92%",
    trend: "up",
  },
  {
    label: "공실 객실",
    value: "10실",
    detail: "즉시 입주 가능 6실",
    trend: "down",
  },
];

export const occupancy: DashboardOccupancy[] = [
  { label: "성수", value: 88, rooms: "22 / 25" },
  { label: "연남", value: 74, rooms: "14 / 19" },
  { label: "신림", value: 91, rooms: "20 / 22" },
];

export const arrivals: DashboardArrival[] = [
  {
    name: "이서윤",
    room: "성수 · 스탠다드 402",
    date: "오늘 15:00",
    status: "입주 예정",
  },
  {
    name: "박현우",
    room: "연남 · 가든룸 203",
    date: "7월 30일",
    status: "서류 확인",
  },
  {
    name: "정하린",
    room: "신림 · 컴팩트 508",
    date: "8월 1일",
    status: "결제 확인",
  },
  {
    name: "최도윤",
    room: "성수 · 코너 602",
    date: "8월 3일",
    status: "입주 예정",
  },
];

export const issues: DashboardIssue[] = [
  { label: "계약 만료 7일 전", value: "5건", tone: "warning" },
  { label: "답변 대기 문의", value: "3건", tone: "normal" },
  { label: "객실 점검 필요", value: "2건", tone: "danger" },
];
