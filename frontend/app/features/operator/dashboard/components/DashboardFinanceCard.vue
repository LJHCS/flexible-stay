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

<style scoped src="../../../../assets/css/operator-workspace/finance.css"></style>
