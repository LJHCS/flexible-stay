<script setup lang="ts">
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type {
  OperatorReservationStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorReservationAdapter;
};
const reservationId = computed(() => String(route.params.reservationId));

const statusLabels = {
  REQUESTED: "예약 요청",
  CONFIRMED: "예약 확정",
  CHECKED_IN: "체크인 완료",
  CHECKED_OUT: "체크아웃 완료",
  CANCELLED: "예약 취소",
  REJECTED: "예약 거절",
  EXPIRED: "요청 만료",
  NO_SHOW: "노쇼",
} as const satisfies Record<OperatorReservationStatus, string>;

type LoadState = "loading" | "ready" | "not-found" | "error";
type MutationAction = "approve" | "reject" | "cancel" | "check-in" | "check-out";

const reservation = ref<OperatorReservationSummary | null>(null);
const loadState = ref<LoadState>("loading");
const loadError = ref("");
const mutationAction = ref<MutationAction | null>(null);
const actionError = ref("");
const showApprovalForm = ref(false);
const approvalReason = ref("");
const approvalValidationError = ref("");
const showRejectionForm = ref(false);
const rejectionReason = ref("");
const rejectionValidationError = ref("");
const showCancellationForm = ref(false);
const cancellationReason = ref("");
const cancellationValidationError = ref("");
let loadSequence = 0;

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const loadReservation = async () => {
  const sequence = ++loadSequence;
  loadState.value = "loading";
  loadError.value = "";
  actionError.value = "";

  try {
    if (!$operatorAdapter) {
      throw new Error("예약 API 연결이 초기화되지 않았습니다.");
    }
    const loaded = await $operatorAdapter.getReservation(
      workspaceSlug.value,
      reservationId.value,
    );
    if (sequence !== loadSequence) return;
    reservation.value = loaded;
    loadState.value = loaded ? "ready" : "not-found";
  } catch (error) {
    if (sequence !== loadSequence) return;
    reservation.value = null;
    loadError.value = errorMessage(
      error,
      "예약 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
    loadState.value = "error";
  }
};

const approveReservation = async () => {
  if (!$operatorAdapter || !reservation.value || mutationAction.value) return;
  const reason = approvalReason.value.trim();
  if (!reason) {
    approvalValidationError.value = "승인 사유를 입력해 주세요.";
    return;
  }
  mutationAction.value = "approve";
  actionError.value = "";
  approvalValidationError.value = "";

  try {
    reservation.value = await $operatorAdapter.approveReservation(
      workspaceSlug.value,
      reservation.value.id,
      reason,
    );
    closeApproval();
  } catch (error) {
    actionError.value = errorMessage(error, "예약을 승인하지 못했습니다.");
  } finally {
    mutationAction.value = null;
  }
};

const openApproval = () => {
  showApprovalForm.value = true;
  approvalReason.value = "";
  approvalValidationError.value = "";
  showRejectionForm.value = false;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
  showCancellationForm.value = false;
  cancellationReason.value = "";
  cancellationValidationError.value = "";
  actionError.value = "";
};

const closeApproval = () => {
  showApprovalForm.value = false;
  approvalReason.value = "";
  approvalValidationError.value = "";
};

const openRejection = () => {
  showRejectionForm.value = true;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
  showApprovalForm.value = false;
  approvalReason.value = "";
  approvalValidationError.value = "";
  showCancellationForm.value = false;
  cancellationReason.value = "";
  cancellationValidationError.value = "";
  actionError.value = "";
};

const closeRejection = () => {
  showRejectionForm.value = false;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
};

const rejectReservation = async () => {
  if (!$operatorAdapter || !reservation.value || mutationAction.value) return;
  const reason = rejectionReason.value.trim();
  if (!reason) {
    rejectionValidationError.value = "거절 사유를 입력해 주세요.";
    return;
  }

  mutationAction.value = "reject";
  actionError.value = "";
  rejectionValidationError.value = "";

  try {
    reservation.value = await $operatorAdapter.rejectReservation(
      workspaceSlug.value,
      reservation.value.id,
      reason,
    );
    closeRejection();
  } catch (error) {
    actionError.value = errorMessage(error, "예약을 거절하지 못했습니다.");
  } finally {
    mutationAction.value = null;
  }
};

const openCancellation = () => {
  showCancellationForm.value = true;
  cancellationReason.value = "";
  cancellationValidationError.value = "";
  showApprovalForm.value = false;
  approvalReason.value = "";
  approvalValidationError.value = "";
  showRejectionForm.value = false;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
  actionError.value = "";
};

const closeCancellation = () => {
  showCancellationForm.value = false;
  cancellationReason.value = "";
  cancellationValidationError.value = "";
};

const cancelReservation = async () => {
  if (!$operatorAdapter || !reservation.value || mutationAction.value) return;
  const reason = cancellationReason.value.trim();
  if (!reason) {
    cancellationValidationError.value = "취소 사유를 입력해 주세요.";
    return;
  }

  mutationAction.value = "cancel";
  actionError.value = "";
  cancellationValidationError.value = "";

  try {
    reservation.value = await $operatorAdapter.cancelReservation(
      workspaceSlug.value,
      reservation.value.id,
      reason,
    );
    closeCancellation();
  } catch (error) {
    actionError.value = errorMessage(error, "예약을 취소하지 못했습니다.");
  } finally {
    mutationAction.value = null;
  }
};

const checkInReservation = async () => {
  if (!$operatorAdapter || !reservation.value || mutationAction.value) return;
  mutationAction.value = "check-in";
  actionError.value = "";

  try {
    reservation.value = await $operatorAdapter.checkInReservation(
      workspaceSlug.value,
      reservation.value.id,
      "operator check-in",
    );
  } catch (error) {
    actionError.value = errorMessage(error, "체크인 처리에 실패했습니다.");
  } finally {
    mutationAction.value = null;
  }
};

const checkOutReservation = async () => {
  if (!$operatorAdapter || !reservation.value || mutationAction.value) return;
  mutationAction.value = "check-out";
  actionError.value = "";

  try {
    reservation.value = await $operatorAdapter.checkOutReservation(
      workspaceSlug.value,
      reservation.value.id,
      "operator check-out",
    );
  } catch (error) {
    actionError.value = errorMessage(error, "체크아웃 처리에 실패했습니다.");
  } finally {
    mutationAction.value = null;
  }
};

const formatDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
};

const formatDateTime = (value: string | null) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  }).format(parsed);
};

const formatMoney = (amount: number, currency: string) => {
  if (!Number.isFinite(amount)) return "—";
  try {
    return new Intl.NumberFormat("ko-KR", {
      style: "currency",
      currency: currency || "KRW",
      maximumFractionDigits: currency === "KRW" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("ko-KR")} ${currency}`.trim();
  }
};

onMounted(() => void loadReservation());
watch([workspaceSlug, reservationId], () => {
  if (import.meta.client) void loadReservation();
});

useHead(() => ({
  title: `${reservation.value?.guestName ?? "예약 상세"} | Flexible Stay`,
}));
</script>

<template>
  <div class="detail-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">
          예약 관리로 돌아가기
        </NuxtLink>
        <p class="eyebrow">Reservation detail</p>
        <h1>{{ reservation?.guestName ?? "예약 상세" }}</h1>
        <p>{{ reservationId }}</p>
      </div>
      <span
        v-if="reservation"
        class="status"
        :data-status="reservation.status"
      >
        {{ statusLabels[reservation.status] }}
      </span>
    </header>

    <section
      v-if="loadState === 'loading'"
      class="state-panel"
      aria-live="polite"
      aria-busy="true"
    >
      <span class="spinner" aria-hidden="true" />
      <strong>예약 정보를 불러오고 있습니다.</strong>
      <p>서버에서 최신 예약 상태와 금액을 확인하고 있습니다.</p>
    </section>

    <section
      v-else-if="loadState === 'error'"
      class="state-panel state-panel--error"
      role="alert"
    >
      <strong>예약 정보를 불러오지 못했습니다.</strong>
      <p>{{ loadError }}</p>
      <button type="button" @click="loadReservation">다시 시도</button>
    </section>

    <section v-else-if="loadState === 'not-found'" class="state-panel">
      <strong>{{ reservationId }}에 해당하는 예약이 없습니다.</strong>
      <p>삭제되었거나 현재 워크스페이스에 속하지 않은 예약일 수 있습니다.</p>
      <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">
        예약 목록 보기
      </NuxtLink>
    </section>

    <template v-else-if="reservation">
      <section
        v-if="['REQUESTED', 'CONFIRMED', 'CHECKED_IN'].includes(reservation.status)"
        class="decision-card"
        aria-labelledby="decision-heading"
      >
        <div>
          <p class="eyebrow">Action required</p>
          <h2 id="decision-heading">예약 상태 처리</h2>
          <p>
            {{
              reservation.status === "REQUESTED"
                ? "이용 일정과 객실 정보를 확인한 뒤 승인하거나 사유를 남겨 거절하세요."
                : reservation.status === "CONFIRMED"
                  ? "입주가 완료되면 체크인 처리하고, 운영 사유가 있으면 예약을 취소할 수 있습니다."
                  : "퇴실이 완료되면 체크아웃 처리해 객실 점유를 마감하세요."
            }}
          </p>
        </div>
        <div class="decision-actions">
          <button
            v-if="reservation.status === 'REQUESTED'"
            class="approve-button"
            type="button"
            :disabled="Boolean(mutationAction)"
            :aria-expanded="showApprovalForm"
            @click="openApproval"
          >
            예약 승인
          </button>
          <button
            v-if="reservation.status === 'CONFIRMED'"
            class="check-button"
            type="button"
            :disabled="Boolean(mutationAction)"
            @click="checkInReservation"
          >
            {{ mutationAction === "check-in" ? "체크인 처리 중" : "체크인 처리" }}
          </button>
          <button
            v-if="reservation.status === 'CHECKED_IN'"
            class="check-button"
            type="button"
            :disabled="Boolean(mutationAction)"
            @click="checkOutReservation"
          >
            {{ mutationAction === "check-out" ? "체크아웃 처리 중" : "체크아웃 처리" }}
          </button>
          <button
            v-if="reservation.status === 'CONFIRMED'"
            class="cancel-button"
            type="button"
            :disabled="Boolean(mutationAction)"
            :aria-expanded="showCancellationForm"
            @click="openCancellation"
          >
            예약 취소
          </button>
          <button
            v-if="reservation.status === 'REQUESTED'"
            class="reject-button"
            type="button"
            :disabled="Boolean(mutationAction)"
            :aria-expanded="showRejectionForm"
            @click="openRejection"
          >
            예약 거절
          </button>
        </div>

        <form
          v-if="showApprovalForm"
          class="approval-form"
          @submit.prevent="approveReservation"
        >
          <label for="reservation-approval-reason">승인 사유</label>
          <textarea
            id="reservation-approval-reason"
            v-model="approvalReason"
            rows="4"
            maxlength="500"
            :disabled="Boolean(mutationAction)"
            aria-describedby="reservation-approval-help"
            @input="approvalValidationError = ''"
          />
          <span id="reservation-approval-help" class="field-help">
            객실 배정과 예약 조건을 확인한 근거를 남겨 주세요.
          </span>
          <span
            v-if="approvalValidationError"
            class="field-error"
            role="alert"
          >
            {{ approvalValidationError }}
          </span>
          <div class="approval-actions">
            <button type="submit" :disabled="Boolean(mutationAction)">
              {{ mutationAction === "approve" ? "승인 처리 중" : "승인 확정" }}
            </button>
            <button
              type="button"
              :disabled="Boolean(mutationAction)"
              @click="closeApproval"
            >
              취소
            </button>
          </div>
        </form>

        <form
          v-if="showCancellationForm"
          class="cancellation-form"
          @submit.prevent="cancelReservation"
        >
          <label for="reservation-cancellation-reason">취소 사유</label>
          <textarea
            id="reservation-cancellation-reason"
            v-model="cancellationReason"
            rows="4"
            maxlength="500"
            :disabled="Boolean(mutationAction)"
            aria-describedby="reservation-cancellation-help"
            @input="cancellationValidationError = ''"
          />
          <span id="reservation-cancellation-help" class="field-help">
            정산과 고객 안내에 남길 취소 사유를 입력해 주세요.
          </span>
          <span
            v-if="cancellationValidationError"
            class="field-error"
            role="alert"
          >
            {{ cancellationValidationError }}
          </span>
          <div class="cancellation-actions">
            <button type="submit" :disabled="Boolean(mutationAction)">
              {{ mutationAction === "cancel" ? "취소 처리 중" : "취소 확정" }}
            </button>
            <button
              type="button"
              :disabled="Boolean(mutationAction)"
              @click="closeCancellation"
            >
              닫기
            </button>
          </div>
        </form>

        <form
          v-if="showRejectionForm"
          class="rejection-form"
          @submit.prevent="rejectReservation"
        >
          <label for="reservation-rejection-reason">거절 사유</label>
          <textarea
            id="reservation-rejection-reason"
            v-model="rejectionReason"
            rows="4"
            maxlength="500"
            :disabled="Boolean(mutationAction)"
            aria-describedby="reservation-rejection-help"
            @input="rejectionValidationError = ''"
          />
          <span id="reservation-rejection-help" class="field-help">
            고객에게 안내할 수 있도록 구체적인 사유를 입력해 주세요.
          </span>
          <span
            v-if="rejectionValidationError"
            class="field-error"
            role="alert"
          >
            {{ rejectionValidationError }}
          </span>
          <div class="rejection-actions">
            <button type="submit" :disabled="Boolean(mutationAction)">
              {{ mutationAction === "reject" ? "거절 처리 중" : "거절 확정" }}
            </button>
            <button
              type="button"
              :disabled="Boolean(mutationAction)"
              @click="closeRejection"
            >
              취소
            </button>
          </div>
        </form>

        <p v-if="actionError" class="action-error" role="alert">
          {{ actionError }}
        </p>
      </section>

      <section class="detail-grid">
        <article>
          <h2>이용 일정과 객실</h2>
          <dl>
            <div><dt>체크인</dt><dd>{{ formatDate(reservation.checkIn) }}</dd></div>
            <div><dt>체크아웃</dt><dd>{{ formatDate(reservation.checkOut) }}</dd></div>
            <div><dt>객실 타입</dt><dd>{{ reservation.roomTypeName }}</dd></div>
            <div><dt>객실 번호</dt><dd>{{ reservation.roomNumber }}</dd></div>
          </dl>
          <NuxtLink :to="operatorRoutes.room(workspaceSlug, reservation.roomId)">
            객실 상세 보기
          </NuxtLink>
        </article>

        <article>
          <h2>고객과 연결 ID</h2>
          <dl>
            <div><dt>고객명</dt><dd>{{ reservation.guestName }}</dd></div>
            <div><dt>고객 ID</dt><dd><code>{{ reservation.guestId }}</code></dd></div>
            <div><dt>예약 ID</dt><dd><code>{{ reservation.id }}</code></dd></div>
            <div><dt>객실 ID</dt><dd><code>{{ reservation.roomId }}</code></dd></div>
            <div><dt>요금제 ID</dt><dd><code>{{ reservation.ratePlanId }}</code></dd></div>
            <div>
              <dt>일정 블록 ID</dt>
              <dd><code>{{ reservation.roomScheduleBlockId ?? "—" }}</code></dd>
            </div>
          </dl>
          <p class="data-boundary">
            현재 예약 조회 API는 고객 연락처와 이메일을 제공하지 않아 이 화면에는 표시하지 않습니다.
          </p>
        </article>
      </section>

      <section class="amount-card">
        <header>
          <div>
            <p class="eyebrow">Charge snapshot</p>
            <h2>예약 금액</h2>
          </div>
          <strong>
            {{ formatMoney(reservation.totalChargeAmount, reservation.currency) }}
          </strong>
        </header>
        <dl class="amount-grid">
          <div><dt>임대료</dt><dd>{{ formatMoney(reservation.rentAmount, reservation.currency) }}</dd></div>
          <div><dt>할인 금액</dt><dd>{{ formatMoney(reservation.discountAmount, reservation.currency) }}</dd></div>
          <div><dt>관리비</dt><dd>{{ formatMoney(reservation.managementFeeAmount, reservation.currency) }}</dd></div>
          <div><dt>공과금</dt><dd>{{ formatMoney(reservation.utilityAmount, reservation.currency) }}</dd></div>
          <div><dt>청소비</dt><dd>{{ formatMoney(reservation.cleaningFeeAmount, reservation.currency) }}</dd></div>
          <div><dt>추가 비용</dt><dd>{{ formatMoney(reservation.additionalFeeAmount, reservation.currency) }}</dd></div>
          <div><dt>세금</dt><dd>{{ formatMoney(reservation.taxAmount, reservation.currency) }}</dd></div>
          <div><dt>숙박 금액 합계</dt><dd>{{ formatMoney(reservation.accommodationTotalAmount, reservation.currency) }}</dd></div>
          <div class="deposit-row"><dt>보증금</dt><dd>{{ formatMoney(reservation.depositAmount, reservation.currency) }}</dd></div>
          <div class="total-row"><dt>예약 요청 총액</dt><dd>{{ formatMoney(reservation.totalChargeAmount, reservation.currency) }}</dd></div>
        </dl>
      </section>

      <section class="metadata-card">
        <h2>예약 처리 정보</h2>
        <dl>
          <div><dt>접수 일시</dt><dd>{{ formatDateTime(reservation.bookedAt) }}</dd></div>
          <div><dt>체크인 처리</dt><dd>{{ formatDateTime(reservation.checkedInAt) }}</dd></div>
          <div><dt>체크아웃 처리</dt><dd>{{ formatDateTime(reservation.checkedOutAt) }}</dd></div>
          <div><dt>취소 일시</dt><dd>{{ formatDateTime(reservation.cancelledAt) }}</dd></div>
          <div><dt>취소 사유</dt><dd>{{ reservation.cancellationReason ?? "—" }}</dd></div>
          <div><dt>예약 출처</dt><dd>{{ reservation.source }}</dd></div>
          <div><dt>외부 예약 ID</dt><dd><code>{{ reservation.externalReservationId ?? "—" }}</code></dd></div>
        </dl>
        <p class="data-boundary">
          일정 변경과 객실 이동은 아직 전용 API가 없어 조회 전용입니다. 취소·체크인·체크아웃은 이 화면에서 처리합니다.
        </p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.detail-page {
  display: grid;
  gap: 20px;
  color: var(--admin-charcoal);
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.page-head a {
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 800;
  text-decoration: none;
}

.eyebrow {
  margin: 10px 0 7px;
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-head p:last-child {
  margin: 6px 0 0;
  color: var(--admin-muted);
  font-size: 10px;
}

.status {
  padding: 7px 10px;
  border-radius: var(--admin-radius-status);
  background: #e7f4ef;
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 850;
}

.status[data-status="REQUESTED"] {
  background: #fff3df;
  color: #8d6927;
}

.status[data-status="CHECKED_IN"] {
  background: #edf1ff;
  color: #4f62a0;
}

.status[data-status="CANCELLED"],
.status[data-status="REJECTED"],
.status[data-status="EXPIRED"],
.status[data-status="NO_SHOW"] {
  background: #faece9;
  color: #9b463a;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.detail-grid article,
.amount-card,
.metadata-card,
.decision-card,
.state-panel {
  padding: 22px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 16px;
}

dl {
  display: grid;
  gap: 11px;
  margin: 18px 0;
}

dl div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--admin-border);
}

dt {
  color: var(--admin-muted);
  font-size: 10px;
}

dd {
  max-width: 68%;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--admin-ink);
  font-size: 11px;
  font-weight: 800;
  text-align: right;
}

dd code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9px;
}

.detail-grid article > a {
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 800;
}

.data-boundary {
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--admin-border);
  color: var(--admin-muted);
  font-size: 10px;
  line-height: 1.6;
}

.state-panel {
  display: grid;
  min-height: 280px;
  place-items: center;
  align-content: center;
  gap: 10px;
  text-align: center;
}

.state-panel p {
  max-width: 500px;
  margin: 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.state-panel a,
.state-panel button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  margin-top: 4px;
  padding: 0 14px;
  border: 1px solid var(--admin-primary);
  border-radius: var(--admin-radius-control);
  background: var(--admin-primary);
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  text-decoration: none;
}

.state-panel--error {
  border-color: #dfb5aa;
  background: #fff9f7;
}

.spinner {
  width: 26px;
  height: 26px;
  border: 3px solid #d9e8e3;
  border-top-color: var(--admin-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.decision-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 16px;
  border-color: #d7e5e0;
  background: #f8fbfa;
}

.decision-card .eyebrow,
.amount-card .eyebrow {
  margin-top: 0;
}

.decision-card p:not(.eyebrow, .action-error) {
  margin: 8px 0 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.decision-actions,
.approval-actions,
.rejection-actions,
.cancellation-actions {
  display: flex;
  gap: 8px;
}

.decision-actions button,
.approval-actions button,
.rejection-actions button,
.cancellation-actions button {
  min-height: 38px;
  padding: 0 13px;
  border: 1px solid var(--admin-primary);
  border-radius: var(--admin-radius-control);
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.approve-button,
.check-button,
.approval-actions button:first-child,
.rejection-actions button:first-child {
  background: var(--admin-primary);
  color: #fff;
}

.cancel-button,
.cancellation-actions button:first-child {
  border-color: #b4574b;
  background: #b4574b;
  color: #fff;
}

.reject-button,
.approval-actions button:last-child,
.rejection-actions button:last-child,
.cancellation-actions button:last-child {
  background: #fff;
  color: var(--admin-primary);
}

.decision-actions button:disabled,
.approval-actions button:disabled,
.rejection-actions button:disabled,
.cancellation-actions button:disabled {
  cursor: progress;
  opacity: 0.6;
}

.approval-form,
.rejection-form,
.cancellation-form {
  display: grid;
  grid-column: 1 / -1;
  gap: 7px;
  padding-top: 16px;
  border-top: 1px solid var(--admin-border);
}

.approval-form label,
.rejection-form label,
.cancellation-form label {
  color: var(--admin-ink);
  font-size: 10px;
  font-weight: 800;
}

.approval-form textarea,
.rejection-form textarea,
.cancellation-form textarea {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  padding: 10px 11px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: #fff;
  color: var(--admin-ink);
  font: inherit;
  font-size: 11px;
}

.approval-form textarea:focus-visible,
.rejection-form textarea:focus-visible,
.cancellation-form textarea:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
}

.field-help,
.field-error {
  color: var(--admin-muted);
  font-size: 9px;
  line-height: 1.5;
}

.field-error,
.action-error {
  color: #a33d32;
}

.action-error {
  grid-column: 1 / -1;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #e9c9c2;
  border-radius: var(--admin-radius-control);
  background: #fff8f6;
  font-size: 11px;
}

.amount-card header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.amount-card header > strong {
  color: var(--admin-primary);
  font-size: 20px;
}

.amount-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.amount-grid .deposit-row,
.amount-grid .total-row {
  padding: 11px 12px;
  border: 1px solid #ead7aa;
  border-radius: var(--admin-radius-control);
  background: #fffaf0;
}

.amount-grid .total-row {
  border-color: #cfe0da;
  background: #eef6f3;
}

.metadata-card dl {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 720px) {
  .page-head {
    align-items: flex-start;
  }

  .detail-grid,
  .amount-grid,
  .metadata-card dl {
    grid-template-columns: 1fr;
  }

  .decision-card {
    grid-template-columns: 1fr;
    align-items: stretch;
  }

  .decision-actions,
  .approval-actions,
  .rejection-actions,
  .cancellation-actions {
    flex-direction: column;
  }

  .decision-actions button,
  .approval-actions button,
  .rejection-actions button,
  .cancellation-actions button {
    width: 100%;
  }

  .amount-card header {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
