<script setup lang="ts">
import { computed, useId } from "vue";
import type { RouteLocationRaw } from "vue-router";
import {
  createFinancialSummaryDisplay,
  getFinancialPeriod,
  type DashboardFinancialSummary,
  type DashboardFinanceStatus,
} from "../financial-summary";

const props = withDefaults(defineProps<{
  asOf: string;
  scopeLabel: string;
  reportTo: RouteLocationRaw;
  summary?: DashboardFinancialSummary | null;
  status?: DashboardFinanceStatus;
  isMock?: boolean;
}>(), {
  summary: null,
  status: "unavailable",
  isMock: false,
});

defineEmits<{ retry: [] }>();

const titleId = `dashboard-finance-${useId()}`;
const period = computed(() => getFinancialPeriod(props.asOf));
const display = computed(() => createFinancialSummaryDisplay(
  props.summary,
  period.value.valid ? props.status : "unavailable",
));
</script>

<template>
  <section
    class="finance-card"
    :aria-labelledby="titleId"
    :aria-busy="status === 'loading'"
    :data-state="status"
  >
    <header class="finance-header">
      <h2 :id="titleId">이번 달 운영실적</h2>
      <span class="finance-month">{{ period.monthLabel }}</span>
    </header>
    <div class="finance-meta">
      <span class="finance-scope">{{ scopeLabel }}</span>
      <span>{{ period.rangeLabel }}</span>
      <span class="finance-state" role="status">{{ isMock ? '샘플 데이터' : display.stateLabel }}</span>
    </div>

    <dl class="finance-ledger">
      <div class="finance-row">
        <dt>매출</dt>
        <dd :aria-label="display.revenue.value === null ? '집계되지 않음' : undefined">
          <span>{{ display.revenue.text }}</span><small v-if="display.revenue.value !== null">원</small>
        </dd>
      </div>
      <div class="finance-row">
        <dt><span class="finance-minus" aria-hidden="true">−</span> 운영비용</dt>
        <dd :aria-label="display.operatingExpenses.value === null ? '집계되지 않음' : undefined">
          <span>{{ display.operatingExpenses.text }}</span><small v-if="display.operatingExpenses.value !== null">원</small>
        </dd>
      </div>
      <div class="finance-row finance-profit">
        <dt>{{ display.profitLabel }}</dt>
        <dd :aria-label="display.operatingProfit.value === null ? '집계되지 않음' : undefined">
          <span>{{ display.operatingProfit.text }}</span><small v-if="display.operatingProfit.value !== null">원</small>
        </dd>
      </div>
    </dl>
    <div class="finance-comparison">
      <p>{{ display.comparison }}</p>
      <button v-if="status === 'error'" type="button" @click="$emit('retry')">다시 시도</button>
    </div>

    <div class="finance-collection">
      <h3>당월 청구분</h3>
      <div class="finance-collection-body">
        <dl>
          <div class="finance-row">
            <dt>수납 완료</dt>
            <dd :aria-label="display.collected.value === null ? '집계되지 않음' : undefined">
              <span>{{ display.collected.text }}</span><small v-if="display.collected.value !== null">원</small>
            </dd>
          </div>
          <div class="finance-row">
            <dt>미수금</dt>
            <dd :aria-label="display.receivables.value === null ? '집계되지 않음' : undefined">
              <span>{{ display.receivables.text }}</span><small v-if="display.receivables.value !== null">원</small>
            </dd>
          </div>
        </dl>
        <NuxtLink class="finance-report-link" :to="reportTo">분석·보고서 보기</NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.finance-card {
  --finance-surface: #fcfbf8;
  --finance-ink: #292726;
  --finance-muted: #75716d;
  --finance-rule: #e7e3dd;
  --finance-rule-strong: #c9c3bc;
  --finance-link: #1769e0;
  --finance-link-hover: #125bbf;
  --finance-focus: #94b9f2;
  --finance-edge: #ede9e3;
  --finance-shadow: 0 3px 12px rgb(41 39 38 / 2%);
  --finance-figures: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  container-type: inline-size;
  min-width: 0;
  min-height: 350px;
  padding: 20px;
  border: 1px solid var(--finance-edge);
  border-radius: 14px;
  color: var(--finance-ink);
  background: var(--finance-surface);
  box-shadow: var(--finance-shadow);
}

.finance-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 16px;
}
.finance-header h2 { margin: 0; font-size: 22px; font-weight: 750; line-height: 1.3; letter-spacing: -.025em; }
.finance-month { font-size: 13px; font-weight: 650; }
.finance-meta { display: flex; flex-wrap: wrap; gap: 5px 14px; margin-top: 9px; color: var(--finance-muted); font-size: 12px; line-height: 1.5; }
.finance-scope { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.finance-state { white-space: nowrap; }
.finance-ledger { margin: 12px 0 0; padding-top: 8px; border-top: 1px solid var(--finance-rule); }
.finance-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: baseline; gap: 12px; min-height: 34px; }
.finance-row dt { font-size: 16px; line-height: 1.5; }
.finance-row dd { min-width: 0; margin: 0; text-align: right; font-family: var(--finance-figures); font-size: clamp(16px, 4.5cqi, 24px); font-weight: 400; line-height: 1.4; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.finance-row dd small { margin-left: 2px; font-family: inherit; font-size: .65em; }
.finance-minus { color: var(--finance-muted); }
.finance-profit { margin-top: 4px; padding-top: 10px; border-top: 1px solid var(--finance-rule-strong); }
.finance-profit dt { font-size: 22px; font-weight: 750; letter-spacing: -.025em; }
.finance-profit dd { font-family: inherit; font-size: clamp(20px, 5.5cqi, 28px); font-weight: 750; letter-spacing: -.025em; }
.finance-profit dd small { font-size: .75em; }
.finance-comparison { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 12px; min-height: 26px; margin-top: 8px; }
.finance-comparison p { margin: 0; color: var(--finance-muted); font-size: 12px; line-height: 1.5; }
.finance-comparison button { padding: 4px 0; border: 0; color: var(--finance-link); background: none; font: inherit; font-size: 12px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.finance-collection { margin-top: 15px; padding-top: 14px; border-top: 1px solid var(--finance-rule); }
.finance-collection h3 { margin: 0 0 7px; font-size: 15px; font-weight: 700; line-height: 1.5; }
.finance-collection-body { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 4px 20px; }
.finance-collection dl { flex: 1 1 265px; min-width: 0; margin: 0; }
.finance-collection .finance-row { min-height: 26px; }
.finance-collection .finance-row dt { font-size: 14px; }
.finance-collection .finance-row dd { font-size: 16px; }
.finance-report-link { margin-left: auto; padding-block: 5px; color: var(--finance-link); font-size: 12px; font-weight: 600; line-height: 1.5; text-decoration: underline; text-underline-offset: 3px; white-space: nowrap; }
.finance-report-link:hover,
.finance-comparison button:hover { color: var(--finance-link-hover); }
.finance-report-link:focus-visible,
.finance-comparison button:focus-visible { outline: 2px solid var(--finance-focus); outline-offset: 4px; border-radius: 2px; }

@media (max-width: 680px) {
  .finance-card { min-height: 0; padding: 18px; }
  .finance-meta { gap: 5px 10px; }
  .finance-scope { flex-basis: 100%; }
}
</style>
