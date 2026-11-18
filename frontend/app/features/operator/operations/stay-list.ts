import type { OperatorReservationSummary } from "../reservations/types";

export type StayTab = "arrivals" | "departures" | "residents" | "completed";

export function matchesStayTab(
  reservation: OperatorReservationSummary,
  tab: StayTab,
  date: string,
  includeOverdue: boolean,
) {
  if (tab === "residents") {
    return reservation.status === "CHECKED_IN";
  }
  if (tab === "completed") {
    if (!["CHECKED_IN", "CHECKED_OUT"].includes(reservation.status))
      return false;
    const at =
      reservation.status === "CHECKED_OUT"
        ? reservation.checkedOutAt
        : reservation.checkedInAt;
    if (!date) return Boolean(at);
    if (!at) return false;
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(at));
    return parts === date;
  }
  const arrival = tab === "arrivals";
  if (reservation.status !== (arrival ? "CONFIRMED" : "CHECKED_IN"))
    return false;
  if (!date) return true;
  const scheduled = arrival ? reservation.checkIn : reservation.checkOut;
  return includeOverdue ? scheduled <= date : scheduled === date;
}
