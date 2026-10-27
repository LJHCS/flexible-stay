import assert from "node:assert/strict";
import test from "node:test";

import {
  createFinancialSummaryDisplay,
  formatFinancialAmount,
  getFinancialPeriod,
} from "../app/features/operator/dashboard/financial-summary.ts";

test("unavailable, loading and failed finances never expose previous scope amounts", () => {
  const previousScope = {
    revenue: 37100000,
    operatingExpenses: 11700000,
    collected: 34800000,
    receivables: 2300000,
    previousSamePeriodOperatingProfit: 24200000,
  };
  for (const status of ["unavailable", "loading", "error"]) {
    const result = createFinancialSummaryDisplay(previousScope, status);
    for (const key of ["revenue", "operatingExpenses", "operatingProfit", "collected", "receivables"]) {
      assert.deepEqual(result[key], { value: null, text: "—" });
    }
    assert.doesNotMatch(result.comparison, /1,200,000|증가|감소/);
  }
  assert.equal(createFinancialSummaryDisplay().stateLabel, "집계 연결 전");
});

test("known zero is displayed as zero while absent financial data stays unknown", () => {
  const missing = createFinancialSummaryDisplay(undefined, "ready");
  assert.equal(missing.stateLabel, "집계 데이터 없음");
  assert.equal(missing.operatingProfit.text, "—");

  const zero = createFinancialSummaryDisplay({
    revenue: 0,
    operatingExpenses: 0,
    collected: 0,
    receivables: 0,
    previousSamePeriodOperatingProfit: 0,
  }, "ready");
  assert.equal(zero.revenue.text, "0");
  assert.equal(zero.operatingProfit.text, "0");
  assert.equal(zero.profitLabel, "운영이익");
  assert.equal(zero.stateLabel, "집계 완료");
  assert.equal(zero.comparison, "전월 같은 기간과 동일");
});

test("partial source data cannot turn a missing cost into operating profit", () => {
  const result = createFinancialSummaryDisplay({ revenue: 5000000, collected: 0 }, "ready");
  assert.equal(result.revenue.text, "5,000,000");
  assert.equal(result.collected.text, "0");
  assert.equal(result.operatingExpenses.value, null);
  assert.equal(result.operatingProfit.value, null);
  assert.equal(result.receivables.value, null);
  assert.equal(result.stateLabel, "일부 집계");
  assert.equal(result.comparison, "전월 같은 기간 비교 데이터 없음");
});

test("operating loss retains the negative sign and compares only explicit same-period profit", () => {
  const result = createFinancialSummaryDisplay({
    revenue: 1000000,
    operatingExpenses: 1500000,
    previousSamePeriodOperatingProfit: -200000,
  }, "ready");
  assert.equal(result.operatingProfit.text, "-500,000");
  assert.equal(result.profitLabel, "운영손실");
  assert.equal(result.comparison, "전월 같은 기간보다 300,000원 감소");

  const withoutComparison = createFinancialSummaryDisplay({ revenue: 1000000, operatingExpenses: 1500000 }, "ready");
  assert.equal(withoutComparison.comparison, "전월 같은 기간 비교 데이터 없음");
});

test("valid period uses its given date without borrowing the system month", () => {
  assert.deepEqual(getFinancialPeriod("2026-10-27"), {
    valid: true,
    monthLabel: "2026년 10월",
    rangeLabel: "10월 1일–27일 누적",
    startDate: "2026-10-01",
    endDate: "2026-10-27",
  });
  assert.equal(getFinancialPeriod("2024-02-29").valid, true);
  assert.equal(getFinancialPeriod("2026-01-01").rangeLabel, "1월 1일–1일 누적");
});

test("invalid dates cannot silently roll into another financial period", () => {
  for (const input of ["", "2026-02-29", "2026-04-31", "2026-13-01", "2026-00-01", "2026-10-00", "2026-1-1", "2026-10-27T00:00:00Z", "0000-01-01"]) {
    const period = getFinancialPeriod(input);
    assert.equal(period.valid, false, input);
    assert.equal(period.startDate, null, input);
    assert.equal(period.endDate, null, input);
    assert.equal(period.monthLabel, "집계 기간 확인 필요", input);
  }
});

test("invalid and unsafe won values are not shown as financial facts", () => {
  for (const value of [undefined, null, "1500", NaN, Infinity, -Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(formatFinancialAmount(value), { value: null, text: "—" });
  }
  assert.deepEqual(formatFinancialAmount(-0), { value: 0, text: "0" });
  assert.equal(formatFinancialAmount(100000000000).text, "100,000,000,000");
  const overflow = createFinancialSummaryDisplay({ revenue: Number.MAX_SAFE_INTEGER, operatingExpenses: -1 }, "ready");
  assert.equal(overflow.operatingProfit.value, null);
});

test("provisional summaries compare profit without treating cash collection as revenue", () => {
  const result = createFinancialSummaryDisplay({
    revenue: 37100000,
    operatingExpenses: 11700000,
    collected: 34800000,
    receivables: 2300000,
    previousSamePeriodOperatingProfit: 24200000,
    provisional: true,
  }, "ready");
  assert.equal(result.operatingProfit.text, "25,400,000");
  assert.equal(result.stateLabel, "잠정 집계");
  assert.equal(result.comparison, "전월 같은 기간보다 1,200,000원 증가");
});
