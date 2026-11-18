<script setup lang="ts">
import {
  ArrowRight,
  DoorOpen,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
} from "@lucide/vue";
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type { OperatorReservationSummary } from "~/features/operator/reservations/types";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import { dateInSeoul } from "../types";
import { matchesStayTab, type StayTab } from "../stay-list";
import OperationsDialog from "./OperationsDialog.vue";

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedPropertyId, selectedProperty } = useOperatorPropertyScope();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter & OperatorReservationAdapter;
};
const reservations = ref<OperatorReservationSummary[]>([]);
const roomIds = ref<Set<string>>(new Set());
const loading = ref(true);
const error = ref("");
const notice = ref("");
const search = ref("");
const tabs = [
  { id: "arrivals", label: "입주 예정" },
  { id: "departures", label: "퇴실 예정" },
  { id: "residents", label: "입주 중" },
  { id: "completed", label: "처리 완료" },
] as const;
const tab = ref<StayTab>(
  tabs.some((item) => item.id === route.query.tab)
    ? (route.query.tab as StayTab)
    : "arrivals",
);
const date = ref(
  typeof route.query.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(route.query.date)
    ? route.query.date
    : dateInSeoul(),
);
const includeOverdue = ref(true);
const selected = ref<OperatorReservationSummary | null>(null);
const confirmed = ref(false);
const memo = ref("");
const saving = ref(false);
const actionError = ref("");
let sequence = 0;

const scoped = computed(() =>
  reservations.value.filter(
    (reservation) =>
      selectedPropertyId.value === "all" ||
      roomIds.value.has(reservation.roomId),
  ),
);
const count = (mode: StayTab) =>
  scoped.value.filter((reservation) =>
    matchesStayTab(reservation, mode, date.value, includeOverdue.value),
  ).length;
const filtered = computed(() =>
  scoped.value
    .filter(
      (reservation) =>
        matchesStayTab(
          reservation,
          tab.value,
          date.value,
          includeOverdue.value,
        ) &&
        `${reservation.guestName} ${reservation.roomName} ${reservation.id}`
          .toLowerCase()
          .includes(search.value.trim().toLowerCase()),
    )
    .sort((a, b) =>
      tab.value === "departures"
        ? a.checkOut.localeCompare(b.checkOut)
        : a.checkIn.localeCompare(b.checkIn),
    ),
);
const actionLabel = computed(() =>
  selected.value?.status === "CONFIRMED" ? "입주 처리" : "퇴실 처리",
);

async function load() {
  const current = ++sequence;
  loading.value = true;
  error.value = "";
  try {
    if (!$operatorAdapter) throw new Error("예약 정보를 불러올 수 없습니다.");
    const [bookings, rooms] = await Promise.all([
      $operatorAdapter.listReservations(workspaceSlug.value, "ALL"),
      selectedPropertyId.value === "all"
        ? Promise.resolve([])
        : $operatorAdapter.listRooms(
            workspaceSlug.value,
            selectedPropertyId.value,
          ),
    ]);
    if (current !== sequence) return;
    reservations.value = [...bookings];
    roomIds.value = new Set(rooms.map((room) => room.id));
  } catch (cause) {
    if (current !== sequence) return;
    reservations.value = [];
    error.value =
      cause instanceof Error
        ? cause.message
        : "입퇴실 목록을 불러오지 못했습니다.";
  } finally {
    if (current === sequence) loading.value = false;
  }
}
function openAction(reservation: OperatorReservationSummary) {
  selected.value = reservation;
  confirmed.value = false;
  memo.value = "";
  actionError.value = "";
}
async function applyAction() {
  if (!$operatorAdapter || !selected.value || !confirmed.value || saving.value)
    return;
  const reservation = selected.value;
  const slug = workspaceSlug.value;
  const label = actionLabel.value;
  saving.value = true;
  actionError.value = "";
  try {
    const updated =
      reservation.status === "CONFIRMED"
        ? await $operatorAdapter.checkInReservation(
            slug,
            reservation.id,
            memo.value.trim() || undefined,
          )
        : await $operatorAdapter.checkOutReservation(
            slug,
            reservation.id,
            memo.value.trim() || undefined,
          );
    if (slug !== workspaceSlug.value) return;
    reservations.value = reservations.value.map((item) =>
      item.id === updated.id ? updated : item,
    );
    selected.value = null;
    notice.value = `${reservation.guestName} 고객의 ${label}를 완료했습니다.`;
  } catch (cause) {
    actionError.value =
      cause instanceof Error
        ? cause.message
        : "처리하지 못했습니다. 다시 확인해 주세요.";
  } finally {
    saving.value = false;
  }
}
function isLate(reservation: OperatorReservationSummary) {
  return (
    (tab.value === "arrivals" && reservation.checkIn < dateInSeoul()) ||
    (tab.value === "departures" && reservation.checkOut < dateInSeoul())
  );
}
watch([date, tab], () => {
  void router.replace({
    query: { ...route.query, date: date.value || undefined, tab: tab.value },
  });
});
watch([workspaceSlug, selectedPropertyId], () => {
  selected.value = null;
  notice.value = "";
  void load();
});
onMounted(() => void load());
onBeforeUnmount(() => {
  sequence += 1;
});
</script>

<template>
  <div class="ops-page">
    <header class="ops-page-header">
      <div>
        <span class="ops-kicker">운영 업무</span>
        <h1>입주·퇴실</h1>
        <p class="ops-description">
          입퇴실 일정과 준비사항을 확인하고 실제 입주·퇴실을 기록하세요.
        </p>
      </div>
      <div class="ops-actions">
        <button class="ops-button" :disabled="loading" @click="load">
          <RefreshCw :size="15" />새로고침</button
        ><NuxtLink
          class="ops-button"
          :to="operatorRoutes.reservations(workspaceSlug)"
          >예약 관리<ArrowRight :size="15"
        /></NuxtLink>
      </div>
    </header>
    <p v-if="notice" class="ops-notice" role="status">{{ notice }}</p>
    <dl class="ops-summary">
      <div>
        <dt>입주 대기</dt>
        <dd>{{ loading ? "—" : count("arrivals") }}<small>건</small></dd>
      </div>
      <div>
        <dt>퇴실 대기</dt>
        <dd>{{ loading ? "—" : count("departures") }}<small>건</small></dd>
      </div>
      <div>
        <dt>현재 입주 중</dt>
        <dd>{{ loading ? "—" : count("residents") }}<small>건</small></dd>
      </div>
      <div>
        <dt>입퇴실 처리 완료</dt>
        <dd>{{ loading ? "—" : count("completed") }}<small>건</small></dd>
      </div>
    </dl>
    <section class="ops-panel" aria-label="입주·퇴실 목록">
      <nav class="ops-tabs" aria-label="입퇴실 구분">
        <button
          v-for="item in tabs"
          :key="item.id"
          :class="{ active: tab === item.id }"
          :aria-pressed="tab === item.id"
          @click="tab = item.id"
        >
          {{ item.label }}<span>{{ count(item.id) }}</span>
        </button>
      </nav>
      <div class="ops-toolbar">
        <label class="ops-search"
          ><Search :size="17" /><input
            v-model="search"
            type="search"
            aria-label="입퇴실 검색"
            placeholder="고객명, 객실, 예약번호 검색" /></label
        ><label v-if="tab !== 'residents'"
          >기준일<input v-model="date" type="date" /></label
        ><button
          v-if="tab !== 'residents'"
          class="ops-button small"
          @click="date = date ? '' : dateInSeoul()"
        >
          {{ date ? "전체 일정" : "오늘" }}</button
        ><label v-if="tab === 'arrivals' || tab === 'departures'"
          ><input v-model="includeOverdue" type="checkbox" />미처리 일정
          포함</label
        >
      </div>
      <div v-if="loading" class="ops-empty" role="status">
        입퇴실 일정을 불러오는 중입니다.
      </div>
      <div v-else-if="error" class="ops-empty" role="alert">
        <strong>일정을 불러오지 못했습니다.</strong>
        <p>{{ error }}</p>
        <button class="ops-button" @click="load">다시 시도</button>
      </div>
      <div v-else-if="!filtered.length" class="ops-empty">
        <DoorOpen :size="32" /><strong>{{
          search ? "검색 결과가 없습니다." : "해당하는 입퇴실 일정이 없습니다."
        }}</strong>
        <p>{{ selectedProperty.name }}의 예약과 선택한 날짜를 확인해 주세요.</p>
        <NuxtLink
          class="ops-button"
          :to="operatorRoutes.reservations(workspaceSlug)"
          >예약 목록 확인</NuxtLink
        >
      </div>
      <div v-else class="ops-table-scroll">
        <table class="ops-table">
          <thead>
            <tr>
              <th>고객·객실</th>
              <th>입주일</th>
              <th>퇴실일</th>
              <th>현재 상태</th>
              <th>확인·처리</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reservation in filtered" :key="reservation.id">
              <td>
                <NuxtLink
                  :to="
                    operatorRoutes.reservation(workspaceSlug, reservation.id)
                  "
                  >{{ reservation.guestName }}</NuxtLink
                ><small>{{ reservation.roomName }}</small>
              </td>
              <td>{{ reservation.checkIn }}</td>
              <td>{{ reservation.checkOut }}</td>
              <td>
                <span
                  class="ops-badge"
                  :class="isLate(reservation) ? 'red' : 'green'"
                  >{{
                    isLate(reservation)
                      ? "일정 지남 · 미처리"
                      : reservation.status === "CONFIRMED"
                        ? "입주 대기"
                        : reservation.status === "CHECKED_IN"
                          ? "입주 중"
                          : "퇴실 완료"
                  }}</span
                >
              </td>
              <td>
                <div class="ops-actions">
                  <NuxtLink
                    class="ops-button small"
                    :to="
                      operatorRoutes.reservation(workspaceSlug, reservation.id)
                    "
                    >예약·준비사항</NuxtLink
                  ><button
                    v-if="
                      tab === 'arrivals' && reservation.checkIn <= dateInSeoul()
                    "
                    class="ops-button small primary"
                    @click="openAction(reservation)"
                  >
                    <LogIn :size="14" />입주 처리</button
                  ><button
                    v-if="tab === 'departures'"
                    class="ops-button small primary"
                    @click="openAction(reservation)"
                  >
                    <LogOut :size="14" />퇴실 처리
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="ops-panel-footer">
        <span
          >{{ selectedProperty.name }} ·
          {{ tab === "residents" ? "현재 입주 중" : date || "전체 일정" }} ·
          {{ filtered.length }}건</span
        ><span>예약 관리와 같은 예약 기록을 사용합니다.</span>
      </footer>
    </section>
    <OperationsDialog
      :open="Boolean(selected)"
      :title="actionLabel"
      :busy="saving"
      @close="selected = null"
      ><form v-if="selected" class="ops-form" @submit.prevent="applyAction">
        <dl class="ops-detail">
          <div>
            <dt>고객</dt>
            <dd>{{ selected.guestName }}</dd>
          </div>
          <div>
            <dt>객실</dt>
            <dd>{{ selected.roomName }}</dd>
          </div>
          <div>
            <dt>입주일</dt>
            <dd>{{ selected.checkIn }}</dd>
          </div>
          <div>
            <dt>퇴실일</dt>
            <dd>{{ selected.checkOut }}</dd>
          </div>
        </dl>
        <p class="ops-help">
          {{
            selected.status === "CONFIRMED"
              ? "고객 도착, 계약·납부와 객실 준비 여부를 확인한 뒤 입주를 기록하세요."
              : "실제 퇴실 여부와 점검 사항을 확인하세요. 청소·수리와 보증금 반환은 별도 업무로 이어서 처리합니다."
          }}
        </p>
        <label
          >처리 메모<textarea
            v-model="memo"
            rows="3"
            maxlength="1000"
            placeholder="인수인계나 확인한 내용을 기록해 주세요."
          /></label
        ><label class="checkbox"
          ><input v-model="confirmed" type="checkbox" required />실제
          {{ selected.status === "CONFIRMED" ? "입주" : "퇴실" }} 여부와 필요한
          확인사항을 점검했습니다.</label
        >
        <p v-if="actionError" class="ops-notice error" role="alert">
          {{ actionError }}
        </p>
        <div class="ops-actions">
          <button
            type="button"
            class="ops-button"
            :disabled="saving"
            @click="selected = null"
          >
            취소</button
          ><button
            type="submit"
            class="ops-button primary"
            :disabled="saving || !confirmed"
          >
            {{ saving ? "처리 중" : actionLabel }}
          </button>
        </div>
      </form></OperationsDialog
    >
  </div>
</template>
<style src="~/assets/css/operator-workspace/operations.css"></style>
