import type { ConsumerBookingStatus } from "./types";

export const consumerBookingStatusMeta: Record<
  ConsumerBookingStatus,
  { label: string; tone: "success" | "info" | "neutral" | "danger" }
> = {
  requested: { label: "예약 요청", tone: "info" },
  confirmed: { label: "예약 확정", tone: "info" },
  staying: { label: "투숙 중", tone: "success" },
  completed: { label: "이용 완료", tone: "neutral" },
  cancelled: { label: "취소됨", tone: "danger" },
};
