<script setup lang="ts">
import { Download, Plus, ReceiptText, Search, Wallet } from "@lucide/vue";
import { useOperationsPreview } from "../composables/useOperationsPreview";
import {
  chargeBalance,
  chargePaid,
  chargeStatus,
  dateInSeoul,
  recordPreviewPayment,
  won,
} from "../types";
import type { OperationCharge, OperationSettlement } from "../types";
import OperationBranch from "./OperationBranch.vue";
import { rentDue } from "../../dashboard/cash-flow";
import OperationsDialog from "./OperationsDialog.vue";
import OperationsPreviewNotice from "./OperationsPreviewNotice.vue";

const props = defineProps<{ mode: "receivables" | "settlements" }>();
const preview = useOperationsPreview();
const { data, isPreview, workspaceSlug } = preview;
const { selectedPropertyId } = useOperatorPropertyScope();
const isCharges = computed(() => props.mode === "receivables");
const title = computed(() => (isCharges.value ? "청구·수납" : "정산·지출"));
const tab = ref("all");
const search = ref("");
const statusFilter = ref("all");
const month = ref(dateInSeoul().slice(0, 7));
const creating = ref(false);
const months = ref(1);
const batch = ref("");
const selectedChargeId = ref<string | null>(null);
const selectedSettlementId = ref<string | null>(null);
const paymentAmount = ref<number | string>(0);
const memo = ref("");
const paymentVerified = ref(false);
const formError = ref("");
const notice = ref("");
const createForm = reactive({
  title: "",
  customer: "",
  room: "",
  amount: 0,
  dueDate: dateInSeoul(),
  kind: "rent",
  category: "운영비",
  note: "",
});

const chargeLabels: Record<string, string> = {
  pending: "납부 대기",
  partial: "부분 수납",
  overdue: "미납",
  paid: "수납 완료",
};
const settlementLabels = {
  review: "검토 대기",
  approved: "확정 · 지급 대기",
  paid: "지급 완료",
};
const tabs = computed(() =>
  isCharges.value
    ? [
        { id: "all", label: "전체 청구" },
        { id: "overdue", label: "미납" },
        { id: "paid", label: "수납 완료" },
        { id: "deposit", label: "보증금" },
      ]
    : [
        { id: "all", label: "정산 내역" },
        { id: "expense", label: "지출 관리" },
      ],
);
const inPeriod = (item: { dueDate: string }) =>
  !month.value || item.dueDate.startsWith(month.value);
const charges = computed(() =>
  data.value.charges.filter(
    (item) => preview.matchesScope(item) && inPeriod(item),
  ),
);
const settlements = computed(() =>
  data.value.settlements.filter(
    (item) => preview.matchesScope(item) && inPeriod(item),
  ),
);
const filteredCharges = computed(() =>
  charges.value.filter((item) => {
    const state = chargeStatus(item, dateInSeoul());
    return (
      (tab.value !== "deposit" || item.kind === "deposit" || !!item.deposit) &&
      (!["overdue", "paid"].includes(tab.value) || state === tab.value) &&
      (statusFilter.value === "all" || statusFilter.value === state) &&
      `${item.customer} ${item.room} ${item.title}`
        .toLowerCase()
        .includes(search.value.trim().toLowerCase())
    );
  }),
);
const filteredSettlements = computed(() =>
  settlements.value.filter(
    (item) =>
      item.kind === (tab.value === "expense" ? "expense" : "settlement") &&
      (statusFilter.value === "all" || item.status === statusFilter.value) &&
      `${item.title} ${item.counterparty} ${item.category}`
        .toLowerCase()
        .includes(search.value.trim().toLowerCase()),
  ),
);
const summary = computed(() => {
  const rent = charges.value.filter((item) => item.kind === "rent");
  return isCharges.value
    ? [
        {
          label: "이용료·비용 청구",
          amount: rent.reduce((sum, item) => sum + rentDue(item), 0),
        },
        {
          label: "이용료·비용 수납",
          amount: rent.reduce(
            (sum, item) => sum + Math.min(rentDue(item), chargePaid(item)),
            0,
          ),
        },
        {
          label: "이용료·비용 미수금",
          amount: rent.reduce(
            (sum, item) => sum + Math.max(0, rentDue(item) - chargePaid(item)),
            0,
          ),
          danger: true,
        },
        {
          label: "보증금 수납",
          amount: charges.value.reduce(
            (sum, item) => sum + Math.max(0, chargePaid(item) - rentDue(item)),
            0,
          ),
        },
      ]
    : [
        {
          label: "검토 중인 정산",
          amount: settlements.value
            .filter(
              (item) => item.kind === "settlement" && item.status === "review",
            )
            .reduce((sum, item) => sum + item.amount, 0),
        },
        {
          label: "확정 정산 · 지급 대기",
          amount: settlements.value
            .filter(
              (item) =>
                item.kind === "settlement" && item.status === "approved",
            )
            .reduce((sum, item) => sum + item.amount, 0),
        },
        {
          label: "지출 · 지급 대기",
          amount: settlements.value
            .filter((item) => item.kind === "expense" && item.status !== "paid")
            .reduce((sum, item) => sum + item.amount, 0),
        },
        {
          label: "지출 · 지급 완료",
          amount: settlements.value
            .filter((item) => item.kind === "expense" && item.status === "paid")
            .reduce((sum, item) => sum + item.amount, 0),
        },
      ];
});
const selectedCharge = computed(() =>
  data.value.charges.find((item) => item.id === selectedChargeId.value),
);
const selectedSettlement = computed(() =>
  data.value.settlements.find((item) => item.id === selectedSettlementId.value),
);
const registrationLabel = computed(() =>
  isCharges.value
    ? "청구 등록"
    : tab.value === "expense"
      ? "지출 등록"
      : "정산 등록",
);

function openCreate() {
  months.value = 1;
  batch.value = crypto.randomUUID();
  Object.assign(createForm, {
    title: "",
    customer: "",
    room: "",
    amount: 0,
    dueDate: dateInSeoul(),
    kind: isCharges.value
      ? "rent"
      : tab.value === "expense"
        ? "expense"
        : "settlement",
    category: "운영비",
    note: "",
  });
  formError.value = "";
  creating.value = true;
}
async function createRecord() {
  if (!preview.canCreate.value) return;
  if (!createForm.title.trim() || !createForm.customer.trim()) {
    formError.value = "제목과 대상을 입력해 주세요.";
    return;
  }
  if (
    !Number.isSafeInteger(Number(createForm.amount)) ||
    Number(createForm.amount) <= 0
  ) {
    formError.value = "금액은 1원 이상의 정수로 입력해 주세요.";
    return;
  }
  const branch = preview.creationScope();
  if (!branch) return;
  const base = {
    ...branch,

    title: createForm.title.trim(),
    amount: Number(createForm.amount),
    dueDate: createForm.dueDate,
  };
  if (!isPreview) {
    if (isCharges.value && createForm.kind === "rent" && months.value > 1) {
      const saved = await preview.request<OperationCharge[]>(
        "/charges/monthly",
        "POST",
        {
          ...base,
          kind: "rent",
          customer: createForm.customer.trim(),
          room: createForm.room,
          months: months.value,
          batch: batch.value,
        },
      );
      if (!saved) return;
      data.value.charges.unshift(...saved);
    } else if (isCharges.value) {
      const saved = await preview.request<OperationCharge>("/charges", "POST", {
        ...base,
        customer: createForm.customer.trim(),
        room: createForm.room,
        kind: createForm.kind,
      });
      if (!saved) return;
      data.value.charges.unshift(saved);
    } else {
      const saved = await preview.request<OperationSettlement>(
        "/settlements",
        "POST",
        {
          ...base,
          counterparty: createForm.customer.trim(),
          category: createForm.category,
          kind: createForm.kind,
          note: createForm.note,
        },
      );
      if (!saved) return;
      data.value.settlements.unshift(saved);
    }
  } else if (isCharges.value)
    data.value.charges.unshift({
      id: crypto.randomUUID(),
      ...base,
      customer: createForm.customer.trim(),
      room: createForm.room,
      kind: createForm.kind === "deposit" ? "deposit" : "rent",
      payments: [],
    });
  else
    data.value.settlements.unshift({
      id: crypto.randomUUID(),
      ...base,
      counterparty: createForm.customer.trim(),
      kind: createForm.kind === "expense" ? "expense" : "settlement",
      category: createForm.category,
      status: "review",
      note: createForm.note,
    });
  month.value = createForm.dueDate.slice(0, 7);
  search.value = "";
  statusFilter.value = "all";
  if (isCharges.value) tab.value = "all";
  creating.value = false;
  notice.value = "새 내역을 등록했습니다.";
}
function openCharge(item: OperationCharge) {
  selectedChargeId.value = item.id;
  paymentAmount.value = chargeBalance(item);
  memo.value = "";
  formError.value = "";
}
async function recordPayment() {
  if (!selectedCharge.value) return;
  try {
    if (!isPreview) {
      if (
        !(await preview.update(
          selectedCharge.value,
          `/charges/${selectedCharge.value.id}/payments`,
          { amount: Number(paymentAmount.value), note: memo.value },
          "POST",
        ))
      )
        return;
    } else
      recordPreviewPayment(
        selectedCharge.value,
        Number(paymentAmount.value),
        memo.value,
        new Date().toISOString(),
      );
    notice.value = "수납 기록을 반영했습니다. 실제 결제는 진행되지 않습니다.";
    selectedChargeId.value = null;
  } catch (cause) {
    formError.value =
      cause instanceof Error ? cause.message : "입력 금액을 확인해 주세요.";
  }
}
function openSettlement(item: OperationSettlement) {
  paymentVerified.value = false;
  selectedSettlementId.value = item.id;
  memo.value = item.note;
  formError.value = "";
}
async function advanceSettlement() {
  if (!selectedSettlement.value) return;
  const item = selectedSettlement.value;
  if (
    item.status === "paid" ||
    (item.status === "approved" && !paymentVerified.value)
  )
    return;
  const status = item.status === "review" ? "approved" : "paid";
  const patch = { status, note: memo.value.trim() };
  if (isPreview) Object.assign(item, patch);
  else if (!(await preview.update(item, `/settlements/${item.id}`, patch)))
    return;
  selectedSettlementId.value = null;
  notice.value = "처리 결과를 반영했습니다. 실제 송금은 진행되지 않습니다.";
}
function downloadCsv() {
  const rows = isCharges.value
    ? [
        [
          "고객",
          "지점",
          "객실",
          "청구 항목",
          "청구액",
          "수납액",
          "미수금",
          "납부 기한",
          "상태",
        ],
        ...filteredCharges.value.map((item) => [
          item.customer,
          item.buildingName,
          item.room,
          item.title,
          item.amount,
          chargePaid(item),
          chargeBalance(item),
          item.dueDate,
          chargeLabels[chargeStatus(item, dateInSeoul())],
        ]),
      ]
    : [
        ["대상", "지점", "내역", "분류", "금액", "예정일", "상태"],
        ...filteredSettlements.value.map((item) => [
          item.counterparty,
          item.buildingName,
          item.title,
          item.category,
          item.amount,
          item.dueDate,
          settlementLabels[item.status],
        ]),
      ];
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const url = URL.createObjectURL(
    new Blob(
      ["\uFEFF", rows.map((row) => row.map(cell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.value}-${month.value || "전체"}${isPreview ? "-미리보기" : ""}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
watch(tab, () => {
  statusFilter.value = "all";
});
watch([workspaceSlug, selectedPropertyId], () => {
  selectedChargeId.value = null;
  selectedSettlementId.value = null;
  creating.value = false;
  notice.value = "";
});
watch(creating, (open) => {
  if (open) preview.prepareCreation();
});
watch([creating, selectedChargeId, selectedSettlementId], () => {
  preview.error.value = "";
});
</script>

<template>
  <div class="ops-page">
    <header class="ops-page-header">
      <div>
        <span class="ops-kicker">운영 업무</span>
        <h1>{{ title }}</h1>
        <p class="ops-description">
          {{
            isCharges
              ? "고객 청구와 입금, 미수금과 보증금을 구분해 관리하세요."
              : "정산 대상과 운영 비용을 확인하고 확정·지급 이력을 관리하세요."
          }}
        </p>
      </div>
      <div class="ops-actions">
        <button
          class="ops-button"
          :disabled="
            !(isCharges ? filteredCharges.length : filteredSettlements.length)
          "
          @click="downloadCsv"
        >
          <Download :size="15" />내역 내려받기</button
        ><button
          class="ops-button primary"
          :disabled="!preview.canCreate.value"
          @click="openCreate"
        >
          <Plus :size="16" />{{ registrationLabel }}
        </button>
      </div>
    </header>
    <OperationsPreviewNotice
      :is-preview="isPreview"
      :error="preview.error.value"
      :busy="preview.busy.value"
      :can-create="preview.canCreate.value"
      :sample-loaded="data.sampleLoaded"
      @sample="preview.loadSample"
    />
    <p v-if="notice" class="ops-notice" role="status">{{ notice }}</p>
    <dl class="ops-summary finance-summary">
      <div v-for="item in summary" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd :class="{ danger: item.danger }">
          {{ preview.ready.value ? won(item.amount) : "—" }}<small>원</small>
        </dd>
      </div>
    </dl>
    <section class="ops-panel" :aria-label="`${title} 목록`">
      <nav class="ops-tabs" :aria-label="`${title} 구분`">
        <button
          v-for="item in tabs"
          :key="item.id"
          :class="{ active: tab === item.id }"
          :aria-pressed="tab === item.id"
          @click="tab = item.id"
        >
          {{ item.label }}
        </button>
      </nav>
      <div class="ops-toolbar">
        <label class="ops-search"
          ><Search :size="17" /><input
            v-model="search"
            type="search"
            :aria-label="`${title} 검색`"
            :placeholder="
              isCharges
                ? '고객명, 객실, 청구 항목 검색'
                : '대상, 내역, 분류 검색'
            " /></label
        ><label
          >{{ isCharges ? "납부월" : "예정월"
          }}<input v-model="month" type="month" /></label
        ><label
          >상태<select v-model="statusFilter">
            <option value="all">전체 상태</option>
            <template v-if="isCharges"
              ><option
                v-for="(label, key) in chargeLabels"
                :key="key"
                :value="key"
              >
                {{ label }}
              </option></template
            ><template v-else
              ><option
                v-for="(label, key) in settlementLabels"
                :key="key"
                :value="key"
              >
                {{ label }}
              </option></template
            >
          </select></label
        >
      </div>
      <div
        v-if="
          !(isCharges ? filteredCharges.length : filteredSettlements.length)
        "
        class="ops-empty"
      >
        <component :is="isCharges ? ReceiptText : Wallet" :size="32" /><strong
          >표시할 {{ isCharges ? "청구" : "정산·지출" }} 내역이
          없습니다.</strong
        >
        <p>
          {{
            isPreview
              ? "새 내역을 등록하거나 샘플 데이터로 화면을 둘러보세요."
              : "조회 기간과 지점을 확인해 주세요."
          }}
        </p>
        <button
          v-if="preview.canCreate.value"
          class="ops-button"
          @click="openCreate"
        >
          {{ registrationLabel }}
        </button>
      </div>
      <div v-else-if="isCharges" class="ops-table-scroll">
        <table class="ops-table ops-responsive">
          <thead>
            <tr>
              <th>고객·객실</th>
              <th>청구 항목</th>
              <th class="amount">청구액</th>
              <th class="amount">수납액</th>
              <th class="amount">미수금</th>
              <th>납부 기한</th>
              <th>상태</th>
              <th>처리</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in filteredCharges" :key="item.id">
              <td data-col="고객·객실">
                <button class="ops-row-link" @click="openCharge(item)">
                  {{ item.customer }}</button><small
                  >{{ item.buildingName }} ·
                  {{ item.room || "객실 미지정" }}</small
                >
              </td>
              <td data-col="청구 항목">
                <button class="ops-row-link" @click="openCharge(item)">
                  {{ item.title }}</button><small>{{
                  item.kind === "deposit" ? "보증금" : "이용료·비용"
                }}</small>
              </td>
              <td data-col="청구액" class="amount">{{ won(item.amount) }}</td>
              <td data-col="수납액" class="amount">
                {{ won(chargePaid(item)) }}
              </td>
              <td
                data-col="미수금"
                class="amount"
                :class="{ 'amount-due': chargeBalance(item) > 0 }"
              >
                {{ won(chargeBalance(item)) }}
              </td>
              <td data-col="납부 기한">{{ item.dueDate }}</td>
              <td data-col="상태">
                <span
                  class="ops-badge"
                  :class="{
                    red: chargeStatus(item, dateInSeoul()) === 'overdue',
                    green: chargeStatus(item, dateInSeoul()) === 'paid',
                  }"
                  >{{ chargeLabels[chargeStatus(item, dateInSeoul())] }}</span
                >
              </td>
              <td data-col="처리">
                <button class="ops-button small" @click="openCharge(item)">
                  {{ chargeBalance(item) ? "수납 기록" : "상세" }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="ops-table-scroll">
        <table class="ops-table ops-responsive">
          <thead>
            <tr>
              <th>내역·지점</th>
              <th>대상</th>
              <th>분류</th>
              <th class="amount">금액</th>
              <th>예정일</th>
              <th>상태</th>
              <th>처리</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in filteredSettlements" :key="item.id">
              <td data-col="내역·지점">
                <button class="ops-row-link" @click="openSettlement(item)">
                  {{ item.title }}</button><small>{{
                  item.buildingName
                }}</small>
              </td>
              <td data-col="대상">{{ item.counterparty }}</td>
              <td data-col="분류">{{ item.category }}</td>
              <td data-col="금액" class="amount">{{ won(item.amount) }}</td>
              <td data-col="예정일">{{ item.dueDate }}</td>
              <td data-col="상태">
                <span
                  class="ops-badge"
                  :class="{
                    green: item.status === 'paid',
                    amber: item.status === 'review',
                  }"
                  >{{ settlementLabels[item.status] }}</span
                >
              </td>
              <td data-col="처리">
                <button class="ops-button small" @click="openSettlement(item)">
                  {{ item.status === "review" ? "검토" : "상세" }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="ops-panel-footer">
        <span
          >{{ month || "전체 기간" }} ·
          {{ isCharges ? "납부 기한" : "예정일" }} 기준 ·
          {{
            isCharges ? filteredCharges.length : filteredSettlements.length
          }}건</span
        ><span>금액 단위: 원 (KRW)</span>
      </footer>
    </section>
    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="creating"
      :title="registrationLabel"
      @close="creating = false"
      ><form class="ops-form" @submit.prevent="createRecord">
        <OperationBranch
          v-if="!isPreview"
          v-model="preview.branchId.value"
          :branches="preview.branches.value"
        />
        <label
          >{{ isCharges ? "청구 항목" : "내역"
          }}<input v-model="createForm.title" required maxlength="120"
        /></label>
        <div class="ops-form-grid">
          <label
            >{{ isCharges ? "고객명" : "정산·지급 대상"
            }}<input
              v-model="createForm.customer"
              required
              maxlength="80" /></label
          ><label v-if="isCharges"
            >객실<input v-model="createForm.room" maxlength="40" /></label
          ><label v-else
            >분류<select v-model="createForm.category">
              <option>운영비</option>
              <option>청소비</option>
              <option>수리비</option>
              <option>위탁 정산</option>
              <option>채널 정산</option>
            </select></label
          >
        </div>
        <label v-if="isCharges"
          >구분<select v-model="createForm.kind">
            <option value="rent">이용료·비용</option>
            <option value="deposit">보증금</option>
          </select></label
        >
        <div class="ops-form-grid">
          <label
            >금액 (원)<input
              v-model.number="createForm.amount"
              type="number"
              min="1"
              step="1"
              required /></label
          ><label
            >{{ isCharges ? "납부 기한" : "정산·지급 예정일"
            }}<input v-model="createForm.dueDate" type="date" required
          /></label>
        </div>
        <template v-if="isCharges && !isPreview && createForm.kind === 'rent'">
          <label
            >매월 청구 횟수
            <select v-model.number="months">
              <option v-for="n in 12" :key="n" :value="n">
                {{ n === 1 ? "한 번만" : n + "개월" }}
              </option>
            </select>
          </label>
          <p v-if="months > 1" class="ops-help">
            첫 납부일부터 매월 같은 날로 {{ months }}건을 지금 만듭니다. 해당
            날짜가 없는 달은 말일입니다. 합계
            {{ won(Number(createForm.amount) * months) }}원
          </p>
        </template>
        <label v-if="!isCharges"
          >검토 메모<textarea
            v-model="createForm.note"
            rows="3"
            maxlength="1000"
          />
        </label>
        <p v-if="formError" class="ops-notice error" role="alert">
          {{ formError }}
        </p>
        <div class="ops-actions">
          <button type="button" class="ops-button" @click="creating = false">
            취소</button
          ><button type="submit" class="ops-button primary">
            {{ registrationLabel }}
          </button>
        </div>
      </form></OperationsDialog
    >
    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="Boolean(selectedCharge)"
      title="청구·수납 상세"
      @close="selectedChargeId = null"
      ><form
        v-if="selectedCharge"
        class="ops-form"
        @submit.prevent="recordPayment"
      >
        <dl class="ops-detail">
          <div>
            <dt>고객</dt>
            <dd>
              {{ selectedCharge.customer
              }}{{ selectedCharge.room ? " · " + selectedCharge.room : "" }}
            </dd>
          </div>
          <div>
            <dt>청구 항목</dt>
            <dd>{{ selectedCharge.title }}</dd>
          </div>
          <div>
            <dt>청구액</dt>
            <dd>{{ won(selectedCharge.amount) }}원</dd>
          </div>
          <div>
            <dt>미수금</dt>
            <dd>{{ won(chargeBalance(selectedCharge)) }}원</dd>
          </div>
        </dl>
        <div class="paid-progress">
          <span
            >수납 {{ won(chargePaid(selectedCharge)) }}원 /
            {{ won(selectedCharge.amount) }}원</span
          >
          <progress
            aria-label="수납 진행률"
            :max="selectedCharge.amount"
            :value="chargePaid(selectedCharge)"
          />
        </div>
        <div v-if="selectedCharge.payments.length" class="payment-history">
          <strong>수납 이력</strong>
          <p v-for="(payment, index) in selectedCharge.payments" :key="index">
            {{ payment.at ? dateInSeoul(new Date(payment.at)) : "수납일 미상" }}
            · {{ won(payment.amount) }}원<span>{{
              payment.note || "수납 확인"
            }}</span>
          </p>
        </div>
        <template v-if="chargeBalance(selectedCharge) > 0"
          ><label
            >이번 수납액 (원)<input
              v-model="paymentAmount"
              type="number"
              min="1"
              step="1"
              :max="chargeBalance(selectedCharge)"
              required /></label
          ><label
            >확인 메모<textarea v-model="memo" rows="2" maxlength="1000" />
          </label>
          <p class="ops-help">
            부분 수납도 기록할 수 있습니다. 실제 결제나 환불은 진행되지
            않습니다.
          </p></template
        >
        <p v-else class="ops-notice">청구 금액이 모두 수납되었습니다.</p>
        <p v-if="formError" class="ops-notice error" role="alert">
          {{ formError }}
        </p>
        <div class="ops-actions">
          <button
            type="button"
            class="ops-button"
            @click="selectedChargeId = null"
          >
            닫기</button
          ><button
            v-if="chargeBalance(selectedCharge) > 0"
            type="submit"
            class="ops-button primary"
          >
            수납 기록
          </button>
        </div>
      </form></OperationsDialog
    >
    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="Boolean(selectedSettlement)"
      :title="selectedSettlement?.title ?? '정산·지출 상세'"
      @close="selectedSettlementId = null"
      ><form
        v-if="selectedSettlement"
        class="ops-form"
        @submit.prevent="advanceSettlement"
      >
        <dl class="ops-detail">
          <div>
            <dt>대상</dt>
            <dd>{{ selectedSettlement.counterparty }}</dd>
          </div>
          <div>
            <dt>금액</dt>
            <dd>{{ won(selectedSettlement.amount) }}원</dd>
          </div>
          <div>
            <dt>예정일</dt>
            <dd>{{ selectedSettlement.dueDate }}</dd>
          </div>
          <div>
            <dt>상태</dt>
            <dd>{{ settlementLabels[selectedSettlement.status] }}</dd>
          </div>
        </dl>
        <ol class="settlement-steps" aria-label="정산 진행 단계">
          <li
            v-for="(label, key) in settlementLabels"
            :key="key"
            :aria-current="
              selectedSettlement.status === key ? 'step' : undefined
            "
          >
            {{ label }}
          </li>
        </ol>
        <label
          >검토·처리 메모<textarea
            v-model="memo"
            rows="3"
            maxlength="1000"
            :readonly="selectedSettlement.status === 'paid'"
          />
        </label>
        <p class="ops-help">실제 송금은 별도로 진행해 주세요.</p>
        <label v-if="selectedSettlement.status === 'approved'" class="checkbox">
          <input v-model="paymentVerified" type="checkbox" required />
          {{ selectedSettlement.counterparty }}에게
          {{ won(selectedSettlement.amount) }}원을 지급한 사실을 확인했습니다.
        </label>
        <div class="ops-actions">
          <button
            type="button"
            class="ops-button"
            @click="selectedSettlementId = null"
          >
            닫기</button
          ><button
            :disabled="
              selectedSettlement.status === 'approved' && !paymentVerified
            "
            v-if="selectedSettlement.status !== 'paid'"
            type="submit"
            class="ops-button primary"
          >
            {{
              selectedSettlement.status === "review"
                ? "검토 완료·확정"
                : "지급 완료 기록"
            }}
          </button>
        </div>
      </form></OperationsDialog
    >
  </div>
</template>
<style src="~/assets/css/operator-workspace/operations.css"></style>
<style scoped>
.finance-summary dd {
  font-size: clamp(20px, 2vw, 28px);
}
.amount-due {
  color: var(--op-danger);
}
.payment-history {
  padding: 16px;
  border: 1px solid var(--op-rule);
  border-radius: var(--op-radius);
  font-size: 13px;
}
.payment-history p {
  margin: 12px 0 0;
}
.payment-history span {
  display: block;
  margin-top: 3px;
  color: var(--op-muted);
  font-size: 12px;
}
.ops-toolbar input[type="month"] {
  min-height: 38px;
  padding: 6px 10px;
  border: 1px solid var(--op-rule);
  border-radius: var(--op-radius);
  background: var(--op-surface);
  font: inherit;
  font-size: 13px;
}
</style>

<style scoped>
.paid-progress {
  display: grid;
  gap: 6px;
  font-size: 13px;
}
.paid-progress progress {
  width: 100%;
  accent-color: var(--op-primary);
}
.settlement-steps {
  display: flex;
  list-style: none;
  gap: 4px;
  padding: 0;
  margin: 0;
  font-size: 12px;
}
.settlement-steps li {
  flex: 1;
  text-align: center;
  background: var(--op-paper);
  padding: 10px 4px;
}
.settlement-steps [aria-current] {
  background: var(--op-primary);
  color: white;
  font-weight: 700;
}
</style>
