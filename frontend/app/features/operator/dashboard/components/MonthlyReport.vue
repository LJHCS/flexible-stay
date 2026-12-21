<script setup lang="ts">
import type { OperationsPreview } from "../../operations/types";
import { won } from "../../operations/types";
import { monthlyReport } from "../cash-flow";

const props = defineProps<{ slug: string; buildingId?: string; asOf?: string }>();
const { $operationsApi } = useNuxtApp();
const data = ref<OperationsPreview>();
const error = ref("");
const rows = computed(() => data.value && props.asOf
  ? monthlyReport(data.value.charges, data.value.settlements, props.asOf)
  : []);
let sequence = 0;
async function load() {
  const request = ++sequence;
  data.value = undefined;
  error.value = "";
  if (!$operationsApi) return;
  const suffix = props.buildingId ? "?buildingId=" + encodeURIComponent(props.buildingId) : "";
  try {
    const response = await $operationsApi.operations<OperationsPreview>(props.slug, suffix, {});
    if (request === sequence) data.value = response;
  } catch {
    if (request === sequence) error.value = "수납·지급 기록을 불러오지 못했습니다. 조회 권한을 확인해 주세요.";
  }
}
onMounted(load);
watch([() => props.slug, () => props.buildingId], load);
onBeforeUnmount(() => { ++sequence; });
</script>

<template>
  <section v-if="$operationsApi" class="report" aria-labelledby="financial-report-title">
    <h2 id="financial-report-title">월별 매출·비용·운영이익</h2>
    <p>최근 6개월 · 실제 수납일과 지급일 기준입니다. 보증금은 매출과 운영이익에서 제외합니다.</p>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="load">다시 시도</button></p>
    <p v-else-if="!rows.length" role="status">월별 내역을 확인하고 있습니다.</p>
    <div v-else class="table-wrap">
      <table aria-label="월별 운영 실적, 단위 원">
        <thead><tr><th>월</th><th>매출 (수납)</th><th>비용 (정산·지출)</th><th>운영이익</th><th>보증금 수납</th></tr></thead>
        <tbody><tr v-for="row in rows" :key="row.month">
          <th scope="row">{{ row.month }}</th>
          <td>{{ won(row.received) }}원</td><td>{{ won(row.outgoing) }}원</td>
          <td :class="{ loss: row.profit < 0 }"><strong>{{ won(row.profit) }}원</strong></td>
          <td>{{ won(row.deposit) }}원</td>
        </tr></tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.report { min-width: 0; padding: clamp(16px, 3vw, 24px); border: 1px solid var(--analysis-border); border-radius: 12px; background: white; }
h2 { margin: 0; font-size: 17px; }
p { color: var(--analysis-muted); font-size: 13px; margin: 8px 0 0; }
.table-wrap { overflow-x: auto; margin-top: 14px; }
table { border-collapse: collapse; width: 100%; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 13px; }
th, td { padding: 10px; border-bottom: 1px solid var(--border-soft); }
th:first-child { text-align: left; }
thead { color: var(--muted); background: var(--surface); }
td:nth-child(4) { color: var(--brand); }
td.loss:nth-child(4), [role="alert"] { color: var(--danger); }
</style>
