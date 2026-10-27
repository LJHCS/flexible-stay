import type { DashboardFinancialSummary } from "../financial-summary";
import type { DashboardScheduleGroup, DashboardScheduleRow } from "../schedule-groups";

type PreviewProperty = { id: string; name: string };
type PreviewRow = Omit<DashboardScheduleRow, "id" | "to">;

const scheduleFixtures: { id: DashboardScheduleGroup["id"]; label: string; rows: PreviewRow[] }[] = [
  {
    id: "arrival", label: "입실", rows: [
      { timeLabel: "14:00", roomLabel: "201호", statusLabel: "완료", statusTone: "complete", note: "김민준 · 30박 · 입실 안내 완료" },
      { timeLabel: "15:00", roomLabel: "305호", statusLabel: "예정", statusTone: "pending", note: "이서연 · 60박 · 비대면 입실" },
      { timeLabel: "17:00", roomLabel: "402호", statusLabel: "예정", statusTone: "pending", note: "박지호 · 14박 · 주차 안내 필요" },
    ],
  },
  {
    id: "departure", label: "퇴실", rows: [
      { timeLabel: "09:00", roomLabel: "103호", statusLabel: "완료", statusTone: "complete", note: "최유진 · 객실 점검 완료" },
      { timeLabel: "10:00", roomLabel: "208호", statusLabel: "완료", statusTone: "complete", note: "정도윤 · 키 반납 완료" },
      { timeLabel: "11:00", roomLabel: "301호", statusLabel: "예정", statusTone: "pending", note: "한지우 · 퇴실 전 시설 점검" },
    ],
  },
  {
    id: "cleaning", label: "청소", rows: [
      { timeLabel: "10:00", roomLabel: "103호", statusLabel: "완료", statusTone: "complete", note: "퇴실 청소 · 린넨 교체 완료" },
      { timeLabel: "11:00", roomLabel: "208호", statusLabel: "진행 중", statusTone: "in-progress", note: "퇴실 청소 · 12:00 완료 예정" },
      { timeLabel: "12:00", roomLabel: "301호", statusLabel: "예정", statusTone: "pending", note: "퇴실 후 청소 · 비품 보충" },
    ],
  },
];

/** 운영 홈의 목업 모드 전용. 실제 예약이나 객실을 생성하지 않는다. */
export function createDashboardPreview(properties: readonly PreviewProperty[]) {
  const count = properties.length;
  const summary: DashboardFinancialSummary = {
    revenue: 37_100_000 * count,
    operatingExpenses: 11_700_000 * count,
    collected: 34_800_000 * count,
    receivables: 2_300_000 * count,
    previousSamePeriodOperatingProfit: 24_200_000 * count,
  };

  const groups: DashboardScheduleGroup[] = scheduleFixtures.map((fixture) => {
    const rows = properties.flatMap((property) => fixture.rows.map((row, index) => ({
      ...row,
      id: `preview-${property.id}-${fixture.id}-${index}`,
      note: properties.length > 1 ? `${property.name} · ${row.note}` : row.note,
    }))).sort((left, right) => left.timeLabel.localeCompare(right.timeLabel));

    return {
      id: fixture.id,
      label: fixture.label,
      count: rows.length,
      rows: rows.slice(0, 3),
      unavailable: false,
      unresolvedCount: 0,
    };
  });

  return { summary, groups };
}
