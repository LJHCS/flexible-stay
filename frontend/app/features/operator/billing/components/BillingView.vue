<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";
import type {
  InvoiceStatus,
  SubscriptionStatus,
  WorkspaceInvoice,
  WorkspaceSubscription,
} from "../types";

const config = useRuntimeConfig();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $workspaceAdapter } = useNuxtApp() as unknown as {
  $workspaceAdapter?: OperatorWorkspaceAdapter;
};
const isApiMode = computed(() => String(config.public.dataMode) === "api");
const subscription = ref<WorkspaceSubscription | null>(null);
const invoices = ref<WorkspaceInvoice[]>([]);
const isLoading = ref(false);
const loadError = ref("");

const subscriptionStatusLabels: Record<SubscriptionStatus, string> = {
  TRIAL: "무료 체험",
  ACTIVE: "이용 중",
  PAST_DUE: "결제 확인 필요",
};
const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  PAID: "결제 완료",
  OPEN: "결제 예정",
  VOID: "취소",
};
const formatCurrency = (value: number) =>
  `${new Intl.NumberFormat("ko-KR").format(value)}원`;

const loadBilling = async () => {
  if (!$workspaceAdapter) {
    loadError.value = "구독 데이터 연결을 초기화하지 못했습니다.";
    return;
  }
  isLoading.value = true;
  loadError.value = "";
  try {
    const snapshot = await $workspaceAdapter.getBilling(workspaceSlug.value);
    subscription.value = snapshot.subscription;
    invoices.value = [...snapshot.invoices];
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : "서비스 구독 정보를 불러오지 못했습니다.";
    subscription.value = null;
    invoices.value = [];
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => {
  void loadBilling();
});

watch(workspaceSlug, () => {
  void loadBilling();
});
</script>

<template>
  <div class="billing-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Workspace billing</p>
        <h1>서비스 요금제</h1>
        <p>Flexible Stay 서비스 구독과 이용요금 영역입니다. 숙소 매출·수납과는 별개입니다.</p>
      </div>
      <button type="button" disabled>결제 수단 관리</button>
    </header>

    <section v-if="subscription" class="plan-card">
      <div>
        <span class="status">{{ subscriptionStatusLabels[subscription.status] }}</span>
        <p class="eyebrow">Current plan</p>
        <h2>{{ subscription.planName }}</h2>
        <p>객실 {{ subscription.includedRooms }}개까지 운영할 수 있습니다.</p>
      </div>
      <div class="price">
        <strong>{{ formatCurrency(subscription.monthlyPrice) }}</strong>
        <span>/ 월</span>
      </div>
      <dl>
        <div><dt>사용 객실</dt><dd>{{ subscription.activeRooms }} / {{ subscription.includedRooms }}개</dd></div>
        <div><dt>다음 결제 예정일</dt><dd>{{ subscription.renewsAt }}</dd></div>
      </dl>
    </section>
    <section v-else class="unsupported-card" role="status">
      <span class="unsupported-icon" aria-hidden="true">!</span>
      <div>
        <h2>{{ isLoading ? "서비스 구독 정보를 불러오는 중입니다." : "서비스 구독 정보를 표시할 수 없습니다." }}</h2>
        <p>{{ loadError || "잠시 후 다시 시도해 주세요." }}</p>
      </div>
    </section>

    <section class="invoice-card">
      <div class="section-head">
        <div><h2>청구 내역</h2><p>월별 이용 요금과 결제 상태입니다.</p></div>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr><th>청구서</th><th>발행일</th><th>금액</th><th>상태</th><th><span class="sr-only">다운로드</span></th></tr></thead>
          <tbody>
            <tr v-for="invoice in invoices" :key="invoice.id">
              <td>{{ invoice.id }}</td>
              <td>{{ invoice.issuedAt }}</td>
              <td><strong>{{ formatCurrency(invoice.amount) }}</strong></td>
              <td><span class="invoice-status" :class="invoice.status.toLowerCase()">{{ invoiceStatusLabels[invoice.status] }}</span></td>
              <td><button type="button" disabled>PDF</button></td>
            </tr>
            <tr v-if="!isLoading && invoices.length === 0">
              <td colspan="5">표시할 청구 내역이 없습니다.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <aside class="notice" :class="{ api: isApiMode }"><strong>{{ isApiMode ? "API 연결" : "프론트엔드 Mock 화면" }}</strong><span>{{ isApiMode ? "서비스 구독 조회는 서버 요약을 사용합니다. 구독 변경과 결제수단 관리는 결제 연동 후 활성화됩니다." : "실제 구독 변경, 카드 등록, 청구서 다운로드는 결제 API 연결 후 활성화됩니다." }}</span></aside>
  </div>
</template>

<style scoped>
.billing-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
.page-head button { min-height: 42px; padding: 0 16px; border: 1px solid #d6dfdc; border-radius: 11px; background: #eef2f0; color: #98a29f; font: inherit; font-size: 11px; font-weight: 800; }
.plan-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 20px; padding: 24px; border: 1px solid #cfe0da; border-radius: 17px; background: linear-gradient(140deg, #fff, #f0f8f5); }
.plan-card .status { display: inline-flex; margin-bottom: 13px; padding: 5px 8px; border-radius: 99px; background: #fff1d6; color: #8f641f; font-size: 9px; font-weight: 850; }
.plan-card h2 { margin: 0; font-size: 23px; letter-spacing: -.04em; }
.plan-card > div:first-child > p:last-child { margin: 7px 0 0; color: #71807b; font-size: 10px; }
.price { display: flex; align-items: baseline; gap: 4px; }
.price strong { font-size: 25px; }
.price span { color: #75827e; font-size: 10px; }
dl { display: grid; grid-column: 1 / -1; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
dl div { padding: 12px; border-radius: 10px; background: rgb(255 255 255 / 72%); }
dt { color: #75827e; font-size: 9px; }
dd { margin: 5px 0 0; font-size: 11px; font-weight: 800; }
.invoice-card { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.section-head { padding: 20px 22px; border-bottom: 1px solid #e8eeec; }
.section-head h2 { margin: 0; font-size: 16px; }
.section-head p { margin: 6px 0 0; color: #75827e; font-size: 10px; }
.table-scroll { overflow-x: auto; }
table { width: 100%; min-width: 620px; border-collapse: collapse; }
th, td { padding: 14px 20px; border-bottom: 1px solid #edf1ef; text-align: left; color: #596762; font-size: 10px; }
th { color: #7c8985; font-size: 9px; text-transform: uppercase; }
td strong { color: #27342f; }
.invoice-status { display: inline-flex; padding: 5px 8px; border-radius: 99px; background: #e7f4ef; color: #176b5b; font-size: 9px; font-weight: 800; }
.invoice-status.open { background: #fff1df; color: #995c27; }
.invoice-status.void { background: #eef1f0; color: #64716c; }
td button { border: 0; background: transparent; color: #9ba5a1; font: inherit; font-size: 9px; }
.notice { display: flex; gap: 10px; padding: 13px 15px; border: 1px solid #e8dcc0; border-radius: 12px; background: #fff9eb; color: #796635; font-size: 10px; }
.notice.api { border-color: #cfe0da; background: #f0f8f5; color: #41645a; }
.unsupported-card { display: flex; align-items: flex-start; gap: 14px; padding: 24px; border: 1px solid #cfe0da; border-radius: 17px; background: #f6fbf9; }
.unsupported-card h2 { margin: 0; font-size: 16px; }
.unsupported-card p { max-width: 680px; margin: 7px 0 0; color: #64746e; font-size: 11px; line-height: 1.65; }
.unsupported-icon { display: grid; flex: 0 0 30px; width: 30px; height: 30px; place-items: center; border-radius: 50%; background: #dcefe8; color: #176b5b; font-size: 14px; font-weight: 900; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
@media (max-width: 650px) { .page-head { align-items: flex-start; } .plan-card { grid-template-columns: 1fr; } .price { justify-content: flex-start; } dl { grid-template-columns: 1fr; } .notice { display: grid; } }
</style>

