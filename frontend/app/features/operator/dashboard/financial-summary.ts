export type DashboardFinanceStatus =
  | "unavailable"
  | "loading"
  | "ready"
  | "error";

/** 금액은 보증금을 제외한 원 단위 정수이며, 누락값과 0원을 구분한다. */
export interface DashboardFinancialSummary {
  revenue?: number | null;
  operatingExpenses?: number | null;
  collected?: number | null;
  receivables?: number | null;
  previousSamePeriodOperatingProfit?: number | null;
  provisional?: boolean;
}

export interface FinancialAmount {
  value: number | null;
  text: string;
}

const wonFormatter = new Intl.NumberFormat("ko-KR", {
  maximumFractionDigits: 0,
});

function knownWon(value: unknown): number | null {
  // NaN, 무한대, 정밀도가 손실된 큰 수를 실제 금액으로 보여주지 않는다.
  return typeof value === "number" && Number.isSafeInteger(value)
    ? Object.is(value, -0) ? 0 : value
    : null;
}

export function formatFinancialAmount(value: unknown): FinancialAmount {
  const amount = knownWon(value);
  return {
    value: amount,
    text: amount === null ? "—" : wonFormatter.format(amount),
  };
}

export function getFinancialPeriod(asOf: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asOf);
  const date = match ? new Date(`${asOf}T12:00:00Z`) : null;
  const year = Number(match?.[1]);
  const month = Number(match?.[2]);
  const day = Number(match?.[3]);
  const valid = Boolean(
    date &&
    year > 0 &&
    Number.isFinite(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day,
  );

  return valid
    ? {
        valid: true,
        monthLabel: `${year}년 ${month}월`,
        rangeLabel: `${month}월 1일–${day}일 누적`,
        startDate: `${asOf.slice(0, 8)}01`,
        endDate: asOf,
      }
    : {
        valid: false,
        monthLabel: "집계 기간 확인 필요",
        rangeLabel: "집계 기준일을 확인해 주세요.",
        startDate: null,
        endDate: null,
      };
}

export function createFinancialSummaryDisplay(
  summary?: DashboardFinancialSummary | null,
  status: DashboardFinanceStatus = "unavailable",
) {
  // 로딩·오류·미연동 상태에서는 이전 범위의 금액을 노출하지 않는다.
  const current = status === "ready" ? summary : null;
  const revenue = formatFinancialAmount(current?.revenue);
  const operatingExpenses = formatFinancialAmount(current?.operatingExpenses);
  const operatingProfit = formatFinancialAmount(
    revenue.value !== null && operatingExpenses.value !== null
      ? revenue.value - operatingExpenses.value
      : null,
  );
  const collected = formatFinancialAmount(current?.collected);
  const receivables = formatFinancialAmount(current?.receivables);
  const previousProfit = knownWon(current?.previousSamePeriodOperatingProfit);
  const difference = knownWon(
    operatingProfit.value !== null && previousProfit !== null
      ? operatingProfit.value - previousProfit
      : null,
  );
  const providedAmounts = [revenue, operatingExpenses, collected, receivables]
    .filter((amount) => amount.value !== null).length;

  let stateLabel: string;
  if (status === "loading") stateLabel = "집계 불러오는 중";
  else if (status === "error") stateLabel = "집계 불러오기 실패";
  else if (status === "unavailable") stateLabel = "집계 연결 전";
  else if (!providedAmounts) stateLabel = "집계 데이터 없음";
  else if (providedAmounts < 4) stateLabel = "일부 집계";
  else stateLabel = current?.provisional ? "잠정 집계" : "집계 완료";

  let comparison: string;
  if (status === "loading") comparison = "금액을 불러오는 중입니다.";
  else if (status === "error") comparison = "집계를 불러오지 못했습니다.";
  else if (status === "unavailable") comparison = "매출·비용 집계 후 운영이익이 표시됩니다.";
  else if (difference === null) comparison = "전월 같은 기간 비교 데이터 없음";
  else if (difference === 0) comparison = "전월 같은 기간과 동일";
  else {
    comparison = `전월 같은 기간보다 ${wonFormatter.format(Math.abs(difference))}원 ${difference > 0 ? "증가" : "감소"}`;
  }

  return {
    revenue,
    operatingExpenses,
    operatingProfit,
    collected,
    receivables,
    profitLabel: operatingProfit.value !== null && operatingProfit.value < 0
      ? "운영손실"
      : "운영이익",
    stateLabel,
    comparison,
  };
}
