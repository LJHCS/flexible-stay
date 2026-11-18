<script setup lang="ts">
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import type {
  OperatorReservationListStatus,
  OperatorReservationStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedPropertyId } = useOperatorPropertyScope();
const searchQuery = ref("");
const scopedRoomIds = ref<Set<string>>(new Set());
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorReservationAdapter & OperatorPropertyAdapter;
};

const statusOptions = [
  { value: "ALL", label: "전체" },
  { value: "REQUESTED", label: "예약 요청" },
  { value: "CONFIRMED", label: "예약 확정" },
  { value: "CHECKED_IN", label: "체크인 완료" },
  { value: "CHECKED_OUT", label: "체크아웃 완료" },
  { value: "NO_SHOW", label: "노쇼" },
  { value: "CANCELLED", label: "예약 취소" },
  { value: "REJECTED", label: "예약 거절" },
  { value: "EXPIRED", label: "요청 만료" },
] as const satisfies readonly {
  value: OperatorReservationListStatus;
  label: string;
}[];

type ReservationFilter = (typeof statusOptions)[number]["value"];
type DateFilterMode = "activity" | "arrival" | "departure";
type LoadState = "loading" | "ready" | "error";
type MutationAction = "approve" | "reject";
type HoldExpirationState = "idle" | "confirming" | "running";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toSingleQueryValue = (value: unknown) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" ? candidate : null;
};

const isValidIsoDate = (value: string) => {
  if (!ISO_DATE_PATTERN.test(value)) return false;

  const [yearPart, monthPart, dayPart] = value.split("-");
  if (!yearPart || !monthPart || !dayPart) return false;

  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const dateQueryOptions = [
  { key: "arrival_date", mode: "arrival", label: "입주" },
  { key: "departure_date", mode: "departure", label: "퇴실" },
  { key: "activity_date", mode: "activity", label: "입주·퇴실" },
] as const;

const activeFilter = ref<ReservationFilter>("ALL");
const reservations = ref<OperatorReservationSummary[]>([]);
const loadState = ref<LoadState>("loading");
const loadError = ref("");
const mutation = ref<{ id: string; action: MutationAction } | null>(null);
const actionError = ref<{ id: string; message: string } | null>(null);
const approvalReservationId = ref<string | null>(null);
const approvalReason = ref("");
const approvalValidationError = ref("");
const rejectionReservationId = ref<string | null>(null);
const rejectionReason = ref("");
const rejectionValidationError = ref("");
const holdExpirationState = ref<HoldExpirationState>("idle");
const expiredHoldCount = ref<number | null>(null);
const holdExpirationError = ref("");
let loadSequence = 0;

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const statusLabel = (status: OperatorReservationStatus) =>
  statusOptions.find((option) => option.value === status)?.label ?? status;
const activeFilterLabel = computed(
  () =>
    statusOptions.find((option) => option.value === activeFilter.value)?.label ??
    activeFilter.value,
);

const replaceReservation = (updated: OperatorReservationSummary) => {
  if (activeFilter.value !== "ALL" && updated.status !== activeFilter.value) {
    reservations.value = reservations.value.filter(
      (reservation) => reservation.id !== updated.id,
    );
    return;
  }
  reservations.value = reservations.value.map((reservation) =>
    reservation.id === updated.id ? updated : reservation,
  );
};

const loadReservations = async (
  status: OperatorReservationListStatus = activeFilter.value,
) => {
  const sequence = ++loadSequence;
  loadState.value = "loading";
  loadError.value = "";
  actionError.value = null;

  try {
    if (!$operatorAdapter) {
      throw new Error("예약 API 연결이 초기화되지 않았습니다.");
    }
    const loaded = await $operatorAdapter.listReservations(
      workspaceSlug.value,
      status,
    );
    const rooms = selectedPropertyId.value === "all"
      ? []
      : await $operatorAdapter.listRooms(workspaceSlug.value, selectedPropertyId.value);
    if (sequence !== loadSequence) return;
    scopedRoomIds.value = new Set(rooms.map((room) => room.id));
    reservations.value = [...loaded];
    loadState.value = "ready";
  } catch (error) {
    if (sequence !== loadSequence) return;
    reservations.value = [];
    loadError.value = errorMessage(
      error,
      "예약 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
    loadState.value = "error";
  }
};

const selectStatus = (status: OperatorReservationListStatus) => {
  if (status === activeFilter.value && loadState.value === "ready") return;
  activeFilter.value = status;
  approvalReservationId.value = null;
  rejectionReservationId.value = null;
  void loadReservations(status);
};

const openApproval = (reservationId: string) => {
  approvalReservationId.value = reservationId;
  approvalReason.value = "";
  approvalValidationError.value = "";
  rejectionReservationId.value = null;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
  actionError.value = null;
};

const closeApproval = () => {
  approvalReservationId.value = null;
  approvalReason.value = "";
  approvalValidationError.value = "";
};

const approveReservation = async (reservation: OperatorReservationSummary) => {
  if (!$operatorAdapter || mutation.value) return;
  const reason = approvalReason.value.trim();
  if (!reason) {
    approvalValidationError.value = "승인 사유를 입력해 주세요.";
    return;
  }
  mutation.value = { id: reservation.id, action: "approve" };
  actionError.value = null;
  approvalValidationError.value = "";

  try {
    const updated = await $operatorAdapter.approveReservation(
      workspaceSlug.value,
      reservation.id,
      reason,
    );
    replaceReservation(updated);
    closeApproval();
  } catch (error) {
    actionError.value = {
      id: reservation.id,
      message: errorMessage(error, "예약을 승인하지 못했습니다."),
    };
  } finally {
    mutation.value = null;
  }
};

const openRejection = (reservationId: string) => {
  rejectionReservationId.value = reservationId;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
  approvalReservationId.value = null;
  approvalReason.value = "";
  approvalValidationError.value = "";
  actionError.value = null;
};

const closeRejection = () => {
  rejectionReservationId.value = null;
  rejectionReason.value = "";
  rejectionValidationError.value = "";
};

const rejectReservation = async (reservation: OperatorReservationSummary) => {
  if (!$operatorAdapter || mutation.value) return;
  const reason = rejectionReason.value.trim();
  if (!reason) {
    rejectionValidationError.value = "거절 사유를 입력해 주세요.";
    return;
  }

  mutation.value = { id: reservation.id, action: "reject" };
  actionError.value = null;
  rejectionValidationError.value = "";

  try {
    const updated = await $operatorAdapter.rejectReservation(
      workspaceSlug.value,
      reservation.id,
      reason,
    );
    replaceReservation(updated);
    closeRejection();
  } catch (error) {
    actionError.value = {
      id: reservation.id,
      message: errorMessage(error, "예약을 거절하지 못했습니다."),
    };
  } finally {
    mutation.value = null;
  }
};

const openHoldExpirationConfirmation = () => {
  holdExpirationState.value = "confirming";
  expiredHoldCount.value = null;
  holdExpirationError.value = "";
};

const closeHoldExpirationConfirmation = () => {
  if (holdExpirationState.value === "running") return;
  holdExpirationState.value = "idle";
};

const expireHolds = async () => {
  if (!$operatorAdapter || holdExpirationState.value === "running") return;
  holdExpirationState.value = "running";
  expiredHoldCount.value = null;
  holdExpirationError.value = "";

  try {
    const result = await $operatorAdapter.expireHolds(workspaceSlug.value);
    expiredHoldCount.value = result.expiredCount;
    holdExpirationState.value = "idle";
    await loadReservations(activeFilter.value);
  } catch (error) {
    holdExpirationError.value = errorMessage(
      error,
      "만료된 HOLD를 정리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
    holdExpirationState.value = "confirming";
  }
};

onMounted(() => void loadReservations());
watch(workspaceSlug, () => {
  if (import.meta.client) void loadReservations();
});
watch(selectedPropertyId, () => {
  if (import.meta.client) void loadReservations();
});

const activeReservationId = computed(() => {
  if (loadState.value !== "ready") return null;
  const requestedId = toSingleQueryValue(route.query.reservation_id);
  return requestedId &&
    reservations.value.some((reservation) => reservation.id === requestedId)
    ? requestedId
    : null;
});

const hasInvalidReservationQuery = computed(
  () =>
    loadState.value === "ready" &&
    route.query.reservation_id !== undefined &&
    !activeReservationId.value,
);

const activeDateFilter = computed(() => {
  for (const option of dateQueryOptions) {
    const value = toSingleQueryValue(route.query[option.key]);
    if (value && isValidIsoDate(value)) {
      return { ...option, value } satisfies {
        key: string;
        mode: DateFilterMode;
        label: string;
        value: string;
      };
    }
  }

  return null;
});

const hasInvalidDateQuery = computed(() =>
  dateQueryOptions.some((option) => {
    if (route.query[option.key] === undefined) return false;
    const value = toSingleQueryValue(route.query[option.key]);
    return !value || !isValidIsoDate(value);
  }),
);

const visibleReservations = computed(() =>
  reservations.value.filter((reservation) => {
    if (selectedPropertyId.value !== "all" && !scopedRoomIds.value.has(reservation.roomId)) return false;
    const search = searchQuery.value.trim().toLowerCase();
    if (search && !`${reservation.guestName} ${reservation.roomName} ${reservation.id}`.toLowerCase().includes(search)) return false;
    if (
      activeReservationId.value &&
      reservation.id !== activeReservationId.value
    ) {
      return false;
    }

    const matchesStatus =
      activeFilter.value === "ALL" || reservation.status === activeFilter.value;
    const dateFilter = activeDateFilter.value;

    if (!matchesStatus || !dateFilter) return matchesStatus;
    if (dateFilter.mode === "arrival") {
      return reservation.checkIn === dateFilter.value;
    }
    if (dateFilter.mode === "departure") {
      return reservation.checkOut === dateFilter.value;
    }

    return (
      reservation.checkIn === dateFilter.value ||
      reservation.checkOut === dateFilter.value
    );
  }),
);

const formatDate = (value: string) => {
  if (!isValidIsoDate(value)) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
};

const formatPeriod = (reservation: OperatorReservationSummary) => {
  const compact = (value: string) =>
    isValidIsoDate(value) ? value.slice(5).replace("-", ".") : value;
  return `${compact(reservation.checkIn)} — ${compact(reservation.checkOut)}`;
};

const clearDateFilters = async () => {
  const query = { ...route.query };
  delete query.activity_date;
  delete query.arrival_date;
  delete query.departure_date;
  await router.replace({ query });
};

const clearReservationFilter = async () => {
  const query = { ...route.query };
  delete query.reservation_id;
  await router.replace({ query });
};
</script>

<template>
  <div class="reservations-page">
    <section class="page-intro">
      <div>
        <p class="eyebrow">운영 업무</p>
        <h1>예약 관리</h1>
        <p>예약 요청과 확정된 이용 일정을 확인하고 처리합니다.</p>
      </div>
      <div class="page-actions">
        <span v-if="loadState === 'ready'" class="reservation-count">
          {{ activeFilterLabel }} {{ visibleReservations.length }}건
        </span>
        <button
          class="hold-expiration-trigger"
          type="button"
          :disabled="holdExpirationState === 'running'"
          @click="openHoldExpirationConfirmation"
        >
          만료 HOLD 정리
        </button>
        <NuxtLink
          class="primary-action"
          :to="operatorRoutes.reservationNew(workspaceSlug)"
        >
          예약 요청 접수
        </NuxtLink>
      </div>
    </section>

    <section
      v-if="holdExpirationState === 'confirming' || holdExpirationState === 'running'"
      class="hold-expiration-card"
      aria-labelledby="hold-expiration-heading"
    >
      <div>
        <strong id="hold-expiration-heading">기한이 지난 예약 HOLD를 정리할까요?</strong>
        <span>서버 시간이 지난 REQUESTED 예약만 EXPIRED로 변경합니다. 이미 승인되거나 취소된 예약은 변경하지 않습니다.</span>
      </div>
      <div class="hold-expiration-actions">
        <button
          type="button"
          :disabled="holdExpirationState === 'running'"
          @click="expireHolds"
        >
          {{ holdExpirationState === "running" ? "정리 중" : "만료 HOLD 정리" }}
        </button>
        <button
          type="button"
          :disabled="holdExpirationState === 'running'"
          @click="closeHoldExpirationConfirmation"
        >
          취소
        </button>
      </div>
      <p v-if="holdExpirationError" class="hold-expiration-error" role="alert">
        {{ holdExpirationError }}
      </p>
    </section>

    <p
      v-if="expiredHoldCount !== null"
      class="hold-expiration-result"
      role="status"
      aria-live="polite"
    >
      만료된 HOLD {{ expiredHoldCount }}건을 정리했습니다.
    </p>

    <section
      v-if="activeDateFilter"
      class="query-context"
      aria-label="적용 중인 날짜 필터"
      aria-live="polite"
    >
      <span>
        <strong>{{ formatDate(activeDateFilter.value) }}</strong>
        {{ activeDateFilter.label }} 예약만 표시하고 있습니다.
      </span>
      <button type="button" @click="clearDateFilters">날짜 필터 해제</button>
    </section>

    <section
      v-if="activeReservationId"
      class="query-context"
      aria-label="적용 중인 예약 필터"
      aria-live="polite"
    >
      <span>
        <strong>{{ activeReservationId }}</strong>
        예약만 표시하고 있습니다.
      </span>
      <button type="button" @click="clearReservationFilter">
        예약 필터 해제
      </button>
    </section>

    <section v-if="hasInvalidDateQuery" class="query-warning" role="status">
      <span>유효하지 않은 날짜 Query는 적용하지 않았습니다.</span>
      <button type="button" @click="clearDateFilters">잘못된 Query 제거</button>
    </section>

    <section
      v-if="hasInvalidReservationQuery"
      class="query-warning"
      role="status"
    >
      <span>현재 목록에서 해당 예약을 찾을 수 없습니다.</span>
      <button type="button" @click="clearReservationFilter">
        예약 Query 제거
      </button>
    </section>

    <section
      v-if="loadState === 'loading'"
      class="state-panel"
      aria-live="polite"
      aria-busy="true"
    >
      <span class="spinner" aria-hidden="true" />
      <strong>예약 목록을 불러오고 있습니다.</strong>
      <p>서버에서 최신 예약 상태를 확인하고 있습니다.</p>
    </section>

    <section
      v-else-if="loadState === 'error'"
      class="state-panel state-panel--error"
      role="alert"
    >
      <strong>예약 목록을 불러오지 못했습니다.</strong>
      <p>{{ loadError }}</p>
      <button type="button" @click="loadReservations()">다시 시도</button>
    </section>

    <section v-else class="reservation-panel">
      <div class="reservation-search">
        <label for="reservation-search">예약 검색</label>
        <input id="reservation-search" v-model="searchQuery" type="search" placeholder="고객명, 객실, 예약번호 검색" />
      </div>
      <div class="filter-row" aria-label="예약 상태 필터">
        <button
          v-for="option in statusOptions"
          :key="option.value"
          type="button"
          :class="{ active: activeFilter === option.value }"
          :aria-pressed="activeFilter === option.value"
          @click="selectStatus(option.value)"
        >
          {{ option.label }}
        </button>
      </div>

      <p v-if="actionError" class="action-error" role="alert">
        {{ actionError.message }}
      </p>

      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>예약 번호</th>
              <th>입주자</th>
              <th>객실</th>
              <th>이용 기간</th>
              <th>상태 및 처리</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reservation in visibleReservations" :key="reservation.id">
              <td>
                <NuxtLink
                  class="reservation-link"
                  :to="operatorRoutes.reservation(workspaceSlug, reservation.id)"
                >
                  <code>{{ reservation.id }}</code>
                  <span>상세 보기</span>
                </NuxtLink>
              </td>
              <td><strong>{{ reservation.guestName }}</strong></td>
              <td>{{ reservation.roomName }}</td>
              <td>{{ formatPeriod(reservation) }}</td>
              <td class="status-cell">
                <div class="status-actions">
                  <span class="status-chip" :data-status="reservation.status">
                    {{ statusLabel(reservation.status) }}
                  </span>
                  <template v-if="reservation.status === 'REQUESTED'">
                    <button
                      class="table-action"
                      type="button"
                      :disabled="Boolean(mutation)"
                      :aria-expanded="approvalReservationId === reservation.id"
                      @click="openApproval(reservation.id)"
                    >
                      승인
                    </button>
                  </template>
                  <button
                    v-if="reservation.status === 'REQUESTED' || reservation.status === 'CONFIRMED'"
                    class="table-action table-action--secondary"
                    type="button"
                    :disabled="Boolean(mutation)"
                    :aria-expanded="rejectionReservationId === reservation.id"
                    @click="openRejection(reservation.id)"
                  >
                    거절
                  </button>
                </div>

                <form
                  v-if="approvalReservationId === reservation.id"
                  class="approval-form"
                  @submit.prevent="approveReservation(reservation)"
                >
                  <label :for="`approval-reason-${reservation.id}`">
                    승인 사유
                  </label>
                  <textarea
                    :id="`approval-reason-${reservation.id}`"
                    v-model="approvalReason"
                    rows="3"
                    maxlength="500"
                    :disabled="Boolean(mutation)"
                    :aria-describedby="`approval-help-${reservation.id}`"
                    @input="approvalValidationError = ''"
                  />
                  <span :id="`approval-help-${reservation.id}`" class="field-help">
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
                    <button type="submit" :disabled="Boolean(mutation)">
                      {{
                        mutation?.id === reservation.id &&
                        mutation.action === "approve"
                          ? "승인 처리 중"
                          : "승인 확정"
                      }}
                    </button>
                    <button
                      type="button"
                      :disabled="Boolean(mutation)"
                      @click="closeApproval"
                    >
                      취소
                    </button>
                  </div>
                </form>

                <form
                  v-if="rejectionReservationId === reservation.id"
                  class="rejection-form"
                  @submit.prevent="rejectReservation(reservation)"
                >
                  <label :for="`rejection-reason-${reservation.id}`">
                    거절 사유
                  </label>
                  <textarea
                    :id="`rejection-reason-${reservation.id}`"
                    v-model="rejectionReason"
                    rows="3"
                    maxlength="500"
                    :disabled="Boolean(mutation)"
                    aria-describedby="rejection-help"
                    @input="rejectionValidationError = ''"
                  />
                  <span id="rejection-help" class="field-help">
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
                    <button type="submit" :disabled="Boolean(mutation)">
                      {{
                        mutation?.id === reservation.id &&
                        mutation.action === "reject"
                          ? "거절 처리 중"
                          : "거절 확정"
                      }}
                    </button>
                    <button
                      type="button"
                      :disabled="Boolean(mutation)"
                      @click="closeRejection"
                    >
                      취소
                    </button>
                  </div>
                </form>
              </td>
            </tr>
            <tr v-if="visibleReservations.length === 0">
              <td colspan="5" class="empty-state">
                <strong>
                  {{
                    activeFilter === "ALL" && !searchQuery && reservations.length === 0
                      ? "등록된 예약이 없습니다."
                      : "조건에 맞는 예약이 없습니다."
                  }}
                </strong>
                <span>
                  {{
                    activeFilter === "ALL" && !searchQuery && reservations.length === 0
                      ? "새 예약 요청이 접수되면 이 목록에 표시됩니다."
                      : "상태 또는 날짜 필터를 변경해 다시 확인해 주세요."
                  }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="panel-footer" aria-live="polite">
        <span>현재 조건 {{ visibleReservations.length }}건</span>
        <button type="button" @click="loadReservations()">목록 새로고침</button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.reservations-page {
  display: grid;
  gap: 24px;
  color: var(--admin-charcoal);
}

.reservation-search { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--admin-border); }
.reservation-search label { color: var(--admin-muted); font-size: 12px; white-space: nowrap; }
.reservation-search input { width: min(100%, 420px); min-height: 38px; padding: 8px 12px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-ink); background: var(--admin-canvas); font: inherit; font-size: 13px; }

.page-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.eyebrow {
  margin: 0 0 7px;
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.reservation-count {
  color: var(--admin-muted);
  font-size: 11px;
  font-weight: 700;
}

.page-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.primary-action {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0 15px;
  border-radius: var(--admin-radius-control);
  background: var(--admin-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 850;
  text-decoration: none;
}

.hold-expiration-trigger {
  min-height: 40px;
  padding: 0 13px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
  color: var(--admin-primary);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
}

.hold-expiration-trigger:disabled {
  cursor: progress;
  opacity: 0.6;
}

.hold-expiration-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px 20px;
  padding: 16px 18px;
  border: 1px solid #ead7aa;
  border-radius: var(--admin-radius-control);
  background: #fff8e8;
}

.hold-expiration-card > div:first-child {
  display: grid;
  gap: 5px;
}

.hold-expiration-card strong {
  color: var(--admin-ink);
  font-size: 12px;
}

.hold-expiration-card span {
  color: #765f28;
  font-size: 10px;
  line-height: 1.6;
}

.hold-expiration-actions {
  display: flex;
  gap: 7px;
}

.hold-expiration-actions button {
  min-height: 34px;
  padding: 0 11px;
  border: 1px solid #8d6927;
  border-radius: 8px;
  background: #8d6927;
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.hold-expiration-actions button:last-child {
  background: transparent;
  color: #765f28;
}

.hold-expiration-actions button:disabled {
  cursor: progress;
  opacity: 0.6;
}

.hold-expiration-error,
.hold-expiration-result {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 10px;
  line-height: 1.5;
}

.hold-expiration-error {
  color: #a33d32;
}

.hold-expiration-result {
  padding: 11px 14px;
  border: 1px solid #cfe0da;
  border-radius: var(--admin-radius-control);
  background: #eef6f3;
  color: var(--admin-primary);
}

.query-context,
.query-warning {
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 14px;
  border: 1px solid #cfe0da;
  border-radius: var(--admin-radius-control);
  background: #eef6f3;
  color: #47615a;
  font-size: 11px;
}

.query-context strong {
  color: var(--admin-primary);
}

.query-warning {
  border-color: #ead7aa;
  background: #fff8e8;
  color: #765f28;
}

.query-context button,
.query-warning button {
  min-height: 32px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid currentcolor;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.reservation-panel,
.state-panel {
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.state-panel {
  display: grid;
  min-height: 280px;
  place-items: center;
  align-content: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
}

.state-panel p {
  max-width: 520px;
  margin: 0;
  color: var(--admin-muted);
  font-size: 12px;
}

.state-panel button {
  min-height: 40px;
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

.filter-row {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding: 16px 18px;
  border-bottom: 1px solid var(--admin-border);
}

.filter-row button {
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--admin-muted);
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.filter-row button:hover,
.filter-row button.active {
  background: var(--admin-surface-soft);
  color: var(--admin-primary);
}

.action-error {
  margin: 14px 18px 0;
  padding: 10px 12px;
  border: 1px solid #e9c9c2;
  border-radius: var(--admin-radius-control);
  background: #fff8f6;
  color: #a33d32;
  font-size: 11px;
}

.table-scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  min-width: 112px;
  padding: 15px 18px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  font-size: 11px;
  text-align: left;
  vertical-align: top;
  white-space: nowrap;
}

th {
  background: var(--admin-surface-soft);
  color: var(--admin-muted);
  font-size: 9px;
  letter-spacing: 0.04em;
}

.reservation-link {
  display: grid;
  gap: 4px;
  color: var(--admin-primary);
  font-size: 9px;
  font-weight: 700;
  text-decoration: none;
}

.reservation-link code {
  color: inherit;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

td strong {
  color: var(--admin-ink);
}

.status-cell {
  min-width: 310px;
  white-space: normal;
}

.status-actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.status-chip {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: var(--admin-radius-status);
  background: #edf1ef;
  color: #63706b;
  font-size: 9px;
  font-weight: 850;
}

.status-chip[data-status="REQUESTED"] {
  background: #fff3df;
  color: #8d6927;
}

.status-chip[data-status="CONFIRMED"] {
  background: #e6f2ee;
  color: var(--admin-primary);
}

.status-chip[data-status="CHECKED_IN"] {
  background: #edf1ff;
  color: #4f62a0;
}

.status-chip[data-status="CANCELLED"],
.status-chip[data-status="REJECTED"],
.status-chip[data-status="EXPIRED"],
.status-chip[data-status="NO_SHOW"] {
  background: #faece9;
  color: #9b463a;
}

.table-action {
  min-height: 28px;
  padding: 0 9px;
  border: 1px solid var(--admin-primary);
  border-radius: 7px;
  background: var(--admin-primary);
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 9px;
  font-weight: 850;
}

.table-action--secondary {
  background: #fff;
  color: var(--admin-primary);
}

.table-action:disabled,
.approval-actions button:disabled,
.rejection-actions button:disabled {
  cursor: progress;
  opacity: 0.6;
}

.approval-form,
.rejection-form {
  display: grid;
  gap: 7px;
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-surface-soft);
}

.approval-form label,
.rejection-form label {
  color: var(--admin-ink);
  font-size: 10px;
  font-weight: 800;
}

.approval-form textarea,
.rejection-form textarea {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  padding: 9px 10px;
  border: 1px solid var(--admin-border);
  border-radius: 8px;
  background: #fff;
  color: var(--admin-ink);
  font: inherit;
  font-size: 11px;
}

.approval-form textarea:focus-visible,
.rejection-form textarea:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
}

.field-help,
.field-error {
  color: var(--admin-muted);
  font-size: 9px;
  line-height: 1.5;
}

.field-error {
  color: #a33d32;
}

.approval-actions,
.rejection-actions {
  display: flex;
  gap: 6px;
}

.approval-actions button,
.rejection-actions button {
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid #b85b4f;
  border-radius: 7px;
  background: #b85b4f;
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 9px;
  font-weight: 800;
}

.approval-actions button {
  border-color: var(--admin-primary);
  background: var(--admin-primary);
}

.approval-actions button:last-child,
.rejection-actions button:last-child {
  border-color: var(--admin-border);
  background: #fff;
  color: var(--admin-charcoal);
}

.empty-state {
  height: 180px;
  text-align: center;
  white-space: normal;
}

.empty-state strong,
.empty-state span {
  display: block;
}

.empty-state strong {
  font-size: 13px;
}

.empty-state span {
  margin-top: 7px;
  color: var(--admin-muted);
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 18px;
  color: var(--admin-muted);
  font-size: 9px;
}

.panel-footer button {
  border: 0;
  background: transparent;
  color: var(--admin-primary);
  cursor: pointer;
  font: inherit;
  font-weight: 800;
}

@media (max-width: 650px) {
  .page-intro {
    align-items: flex-start;
  }

  .reservation-count {
    white-space: nowrap;
  }

  .page-actions {
    align-items: flex-end;
    flex-direction: column;
  }

  .query-context,
  .query-warning,
  .hold-expiration-card {
    align-items: flex-start;
    grid-template-columns: 1fr;
    flex-direction: column;
    gap: 9px;
  }

  .hold-expiration-actions {
    width: 100%;
  }

  .hold-expiration-actions button {
    flex: 1;
  }

  .panel-footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
}
</style>
