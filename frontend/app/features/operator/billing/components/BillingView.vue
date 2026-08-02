<script setup lang="ts">
import {
  mockWorkspaceInvoices,
  mockWorkspaceSubscription,
} from "../mocks/billing.mock";
import type { InvoiceStatus, SubscriptionStatus } from "../types";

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
</script>

<template>
  <div class="billing-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Workspace billing</p>
        <h1>요금제와 결제</h1>
        <p>워크스페이스 이용 현황과 월별 청구 내역을 확인합니다.</p>
      </div>
      <button type="button" disabled>결제 수단 관리</button>
    </header>

    <section class="plan-card">
      <div>
        <span class="status">{{ subscriptionStatusLabels[mockWorkspaceSubscription.status] }}</span>
        <p class="eyebrow">Current plan</p>
        <h2>{{ mockWorkspaceSubscription.planName }}</h2>
        <p>객실 {{ mockWorkspaceSubscription.includedRooms }}개까지 운영할 수 있습니다.</p>
      </div>
      <div class="price">
        <strong>{{ formatCurrency(mockWorkspaceSubscription.monthlyPrice) }}</strong>
        <span>/ 월</span>
      </div>
      <dl>
        <div><dt>사용 객실</dt><dd>{{ mockWorkspaceSubscription.activeRooms }} / {{ mockWorkspaceSubscription.includedRooms }}개</dd></div>
        <div><dt>다음 결제 예정일</dt><dd>{{ mockWorkspaceSubscription.renewsAt }}</dd></div>
      </dl>
    </section>

    <section class="invoice-card">
      <div class="section-head">
        <div><h2>청구 내역</h2><p>월별 이용 요금과 결제 상태입니다.</p></div>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr><th>청구서</th><th>발행일</th><th>금액</th><th>상태</th><th><span class="sr-only">다운로드</span></th></tr></thead>
          <tbody>
            <tr v-for="invoice in mockWorkspaceInvoices" :key="invoice.id">
              <td>{{ invoice.id }}</td>
              <td>{{ invoice.issuedAt }}</td>
              <td><strong>{{ formatCurrency(invoice.amount) }}</strong></td>
              <td><span class="invoice-status" :class="invoice.status.toLowerCase()">{{ invoiceStatusLabels[invoice.status] }}</span></td>
              <td><button type="button" disabled>PDF</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <aside class="notice"><strong>프론트엔드 Mock 화면</strong><span>실제 구독 변경, 카드 등록, 청구서 다운로드는 결제 API 연결 후 활성화됩니다.</span></aside>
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
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
@media (max-width: 650px) { .page-head { align-items: flex-start; } .plan-card { grid-template-columns: 1fr; } .price { justify-content: flex-start; } dl { grid-template-columns: 1fr; } .notice { display: grid; } }
</style>

