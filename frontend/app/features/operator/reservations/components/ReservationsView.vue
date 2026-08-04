<script setup lang="ts">
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type {
  OperatorReservationStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter: OperatorReservationAdapter;
};

const legacyFilters = [
  "전체",
  "예약 확정",
  "입주 예정",
  "거주 중",
  "퇴실 예정",
] as const;
void legacyFilters;
const filters = [
  "ALL",
  "REQUESTED",
  "CONFIRMED",
  "IN_HOUSE",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
] as const;
type ReservationFilter = (typeof filters)[number];
type ReservationStatus = OperatorReservationStatus;
type DateFilterMode = "activity" | "arrival" | "departure";

interface ReservationListItem {
  id: string;
  guest: string;
  room: string;
  arrivalDate: string;
  departureDate: string;
  status: ReservationStatus | string;
}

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

const legacyReservations: ReservationListItem[] = [
  {
    id: "reservation-401",
    guest: "이서윤",
    room: "진성빌딩 · 스탠다드 401",
    arrivalDate: "2026-07-10",
    departureDate: "2026-08-15",
    status: "거주 중",
  },
  {
    id: "reservation-402",
    guest: "박민서",
    room: "진성빌딩 · 스탠다드 402",
    arrivalDate: "2026-07-30",
    departureDate: "2026-08-28",
    status: "입주 예정",
  },
  {
    id: "reservation-404",
    guest: "윤지호",
    room: "진성빌딩 · 코너 404",
    arrivalDate: "2026-08-04",
    departureDate: "2026-08-20",
    status: "예약 확정",
  },
  {
    id: "reservation-301",
    guest: "최지호",
    room: "진성빌딩 · 가든 301",
    arrivalDate: "2026-08-01",
    departureDate: "2026-08-31",
    status: "예약 확정",
  },
  {
    id: "reservation-302",
    guest: "강하늘",
    room: "진성빌딩 · 스탠다드 302",
    arrivalDate: "2026-07-12",
    departureDate: "2026-08-10",
    status: "거주 중",
  },
  {
    id: "reservation-303",
    guest: "한예린",
    room: "진성빌딩 · 컴팩트 303",
    arrivalDate: "2026-07-01",
    departureDate: "2026-07-30",
    status: "퇴실 예정",
  },
  {
    id: "reservation-201",
    guest: "김도윤",
    room: "진성빌딩 · 스탠다드 201",
    arrivalDate: "2026-08-06",
    departureDate: "2026-09-05",
    status: "예약 확정",
  },
  {
    id: "reservation-202",
    guest: "정가람",
    room: "진성빌딩 · 가든 202",
    arrivalDate: "2026-07-20",
    departureDate: "2026-08-02",
    status: "거주 중",
  },
];

const reservations = ref<ReservationListItem[]>(legacyReservations);
const approvingReservationId = ref<string | null>(null);

const toReservationListItem = (
  reservation: OperatorReservationSummary,
): ReservationListItem => ({
  id: reservation.id,
  guest: reservation.guestName,
  room: reservation.roomName,
  arrivalDate: reservation.checkIn,
  departureDate: reservation.checkOut,
  status: reservation.status,
});

const loadReservations = async () => {
  try {
    reservations.value = [
      ...(await $operatorAdapter.listReservations(workspaceSlug.value)),
    ].map(toReservationListItem);
  } catch {
    reservations.value = legacyReservations;
  }
};

const approveReservation = async (reservation: ReservationListItem) => {
  approvingReservationId.value = reservation.id;
  try {
    const updated = await $operatorAdapter.approveReservation(
      workspaceSlug.value,
      reservation.id,
    );
    reservations.value = reservations.value.map((item) =>
      item.id === updated.id ? toReservationListItem(updated) : item,
    );
  } finally {
    approvingReservationId.value = null;
  }
};

onMounted(loadReservations);

const activeReservationId = computed(() => {
  const requestedId = toSingleQueryValue(route.query.reservation_id);
  return requestedId &&
    reservations.value.some((reservation) => reservation.id === requestedId)
    ? requestedId
    : null;
});

const hasInvalidReservationQuery = computed(
  () =>
    route.query.reservation_id !== undefined && !activeReservationId.value,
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
    if (
      activeReservationId.value &&
      reservation.id !== activeReservationId.value
    ) {
      return false;
    }

    const matchesStatus =
      activeFilter.value === "ALL" ||
      reservation.status === activeFilter.value;
    const dateFilter = activeDateFilter.value;

    if (!matchesStatus || !dateFilter) return matchesStatus;
    if (dateFilter.mode === "arrival") {
      return reservation.arrivalDate === dateFilter.value;
    }
    if (dateFilter.mode === "departure") {
      return reservation.departureDate === dateFilter.value;
    }

    return (
      reservation.arrivalDate === dateFilter.value ||
      reservation.departureDate === dateFilter.value
    );
  }),
);

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));

const formatPeriod = (reservation: ReservationListItem) => {
  const compact = (value: string) => value.slice(5).replace("-", ".");
  return `${compact(reservation.arrivalDate)} — ${compact(reservation.departureDate)}`;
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
        <p class="eyebrow">Reservations</p>
        <h1>예약 관리</h1>
        <p>예약부터 입주, 퇴실까지 예정된 흐름을 확인합니다.</p>
      </div>
      <NuxtLink
        :to="operatorRoutes.reservationNew(workspaceSlug)"
        class="primary-action"
      >
        예약 등록
      </NuxtLink>
    </section>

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

    <section
      v-if="hasInvalidDateQuery"
      class="query-warning"
      role="status"
    >
      <span>유효하지 않은 날짜 Query는 적용하지 않았습니다.</span>
      <button type="button" @click="clearDateFilters">잘못된 Query 제거</button>
    </section>

    <section
      v-if="hasInvalidReservationQuery"
      class="query-warning"
      role="status"
    >
      <span>존재하지 않는 예약 Query는 적용하지 않았습니다.</span>
      <button type="button" @click="clearReservationFilter">
        잘못된 Query 제거
      </button>
    </section>

    <section class="reservation-panel">
      <div class="filter-row" aria-label="예약 상태 필터">
        <button
          v-for="filter in filters"
          :key="filter"
          type="button"
          :class="{ active: activeFilter === filter }"
          :aria-pressed="activeFilter === filter"
          @click="activeFilter = filter"
        >
          {{ filter }}
        </button>
      </div>

      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>예약 번호</th>
              <th>입주자</th>
              <th>객실</th>
              <th>이용 기간</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reservation in visibleReservations" :key="reservation.id">
              <td><code>{{ reservation.id }}</code></td>
              <td><strong>{{ reservation.guest }}</strong></td>
              <td>{{ reservation.room }}</td>
              <td>{{ formatPeriod(reservation) }}</td>
              <td>
                <span class="status-chip" :data-status="reservation.status">
                  {{ reservation.status }}
                </span>
                <button
                  v-if="reservation.status === 'REQUESTED'"
                  class="table-action"
                  type="button"
                  :disabled="approvingReservationId === reservation.id"
                  @click="approveReservation(reservation)"
                >
                  {{ approvingReservationId === reservation.id ? "승인 중" : "승인" }}
                </button>
              </td>
            </tr>
            <tr v-if="visibleReservations.length === 0">
              <td colspan="5" class="empty-state">
                <strong>조건에 맞는 예약이 없습니다.</strong>
                <span>상태 또는 날짜 필터를 변경해 다시 확인해 주세요.</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="panel-footer">
        <span>샘플 예약 {{ visibleReservations.length }}건</span>
        <span>Mock 데이터 · 변경 내용은 DB에 저장되지 않습니다.</span>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.reservations-page {
  display: grid;
  gap: 24px;
}

.page-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.eyebrow {
  margin: 0 0 7px;
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: #6f7a76;
  font-size: 13px;
}

.primary-action {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  padding: 0 15px;
  border: 1px solid #176b5b;
  border-radius: 10px;
  background: #176b5b;
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  text-decoration: none;
}

.primary-action:hover {
  border-color: #0f584b;
  background: #0f584b;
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
  border-radius: 12px;
  background: #eef6f3;
  color: #47615a;
  font-size: 11px;
}

.query-context strong {
  color: #176b5b;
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

.reservation-panel {
  overflow: hidden;
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
}

.filter-row {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding: 16px 18px;
  border-bottom: 1px solid #e2e7e5;
}

.filter-row button {
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #75807c;
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.filter-row button:hover,
.filter-row button.active {
  background: #e7f1ee;
  color: #176b5b;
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
  border-bottom: 1px solid #e7ebe9;
  color: #5f6a66;
  font-size: 11px;
  text-align: left;
  white-space: nowrap;
}

th {
  background: #fafbfa;
  color: #8b9491;
  font-size: 9px;
  letter-spacing: 0.04em;
}

td code {
  color: #176b5b;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

td strong {
  color: #2c3934;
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
  color: #8b9491;
}

.status-chip {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: 99px;
  background: #edf1ef;
  color: #63706b;
  font-size: 9px;
  font-weight: 850;
}

.status-chip[data-status="예약 확정"],
.status-chip[data-status="입주 예정"] {
  background: #e6f2ee;
  color: #176b5b;
}

.status-chip[data-status="거주 중"] {
  background: #edf1ff;
  color: #4f62a0;
}

.status-chip[data-status="퇴실 예정"] {
  background: #fff3df;
  color: #8d6927;
}

.table-action {
  min-height: 28px;
  margin-left: 8px;
  padding: 0 9px;
  border: 1px solid #176b5b;
  border-radius: 7px;
  background: #176b5b;
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 9px;
  font-weight: 850;
}

.table-action:disabled {
  cursor: progress;
  opacity: 0.6;
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 18px;
  color: #919a97;
  font-size: 9px;
}

@media (max-width: 650px) {
  .page-intro {
    align-items: flex-start;
  }

  .primary-action {
    min-height: 38px;
    padding: 0 12px;
    white-space: nowrap;
  }

  .query-context,
  .query-warning {
    align-items: flex-start;
    flex-direction: column;
    gap: 9px;
  }

  .panel-footer {
    display: grid;
    gap: 4px;
  }
}
</style>
