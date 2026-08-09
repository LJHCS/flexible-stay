<script setup lang="ts">
import { CalendarDays, DoorOpen, RotateCw } from "@lucide/vue";
import type {
  OperatorPropertyAdapter,
  OperatorRoom,
  OperatorRoomType,
} from "~/adapters/operator/property-adapter";
import {
  formatRoomFloor,
  getTodayInTimeZone,
  roomOperationsStatusOptions,
  type OperatorRoomOperationsAdapter,
} from "~/adapters/operator/room-operations-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import type { RoomOperationsRoom } from "~/features/operator/rooms/types";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $roomOperationsAdapter, $operatorAdapter } = useNuxtApp() as unknown as {
  $roomOperationsAdapter?: OperatorRoomOperationsAdapter;
  $operatorAdapter?: OperatorPropertyAdapter;
};
const roomId = computed(() => String(route.params.roomId));
const selectedDate = computed(() => {
  const value = typeof route.query.date === "string" ? route.query.date : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : getTodayInTimeZone();
});
const room = ref<RoomOperationsRoom | null>(null);
const loadState = ref<"loading" | "ready" | "error">("loading");
const loadError = ref("");
const inventoryRoom = ref<OperatorRoom | null>(null);
const inventoryRoomType = ref<OperatorRoomType | null>(null);
const inventorySaveState = ref<"idle" | "saving" | "saved">("idle");
const inventoryError = ref("");
const inventoryForm = reactive({
  status: "AVAILABLE",
  isPublished: true,
});
const roomTypeHasActiveRate = computed(() =>
  (inventoryRoomType.value?.ratePlans ?? []).some((ratePlan) =>
    ["ACTIVE", "PUBLISHED"].includes(ratePlan.status),
  ),
);
let loadSequence = 0;

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

async function loadRoom() {
  const sequence = ++loadSequence;
  loadState.value = "loading";
  loadError.value = "";
  inventoryRoom.value = null;
  inventoryRoomType.value = null;
  try {
    if (!$roomOperationsAdapter || !$operatorAdapter) {
      throw new Error("객실 데이터 연결을 초기화하지 못했습니다.");
    }
    const snapshot = await $roomOperationsAdapter.getOperations(
      workspaceSlug.value,
      {
        selectedDate: selectedDate.value,
        fromDate: addDays(selectedDate.value, -62),
        toDate: addDays(selectedDate.value, 63),
      },
    );
    if (sequence !== loadSequence) return;
    const resolvedRoom = snapshot.rooms.find(({ id }) => id === roomId.value) ?? null;
    room.value = resolvedRoom;
    if (resolvedRoom) {
      const [loadedInventoryRoom, loadedRoomType] = await Promise.all([
        $operatorAdapter.getRoom(
          workspaceSlug.value,
          resolvedRoom.buildingId,
          resolvedRoom.id,
        ),
        $operatorAdapter.getRoomType(
          workspaceSlug.value,
          resolvedRoom.buildingId,
          resolvedRoom.roomTypeId,
        ),
      ]);
      inventoryRoom.value = loadedInventoryRoom;
      inventoryRoomType.value = loadedRoomType;
      if (sequence !== loadSequence) return;
      if (inventoryRoom.value) {
        inventoryForm.status = inventoryRoom.value.status;
        inventoryForm.isPublished = inventoryRoom.value.isPublished;
      }
    }
    loadState.value = "ready";
  } catch (error) {
    if (sequence !== loadSequence) return;
    room.value = null;
    loadError.value =
      error instanceof Error
        ? error.message
        : "객실 정보를 불러오지 못했습니다.";
    loadState.value = "error";
  }
}

async function saveInventorySettings() {
  inventoryError.value = "";
  if (!$operatorAdapter || !inventoryRoom.value || !room.value) return;
  if (inventoryForm.isPublished && !roomTypeHasActiveRate.value) {
    inventoryError.value =
      "활성 RatePlan이 없는 객실 타입은 판매 노출을 허용할 수 없습니다.";
    return;
  }
  inventorySaveState.value = "saving";
  try {
    inventoryRoom.value = await $operatorAdapter.updateRoom({
      workspaceSlug: workspaceSlug.value,
      buildingId: inventoryRoom.value.buildingId,
      roomId: inventoryRoom.value.id,
      patch: {
        status: inventoryForm.status,
        isPublished: inventoryForm.isPublished,
      },
    });
    await loadRoom();
    inventorySaveState.value = "saved";
    window.setTimeout(() => {
      inventorySaveState.value = "idle";
    }, 1800);
  } catch (error) {
    inventorySaveState.value = "idle";
    inventoryError.value =
      error instanceof Error ? error.message : "객실 설정을 저장하지 못했습니다.";
  }
}

watch([workspaceSlug, roomId, selectedDate], () => {
  if (import.meta.client) void loadRoom();
});
onMounted(() => void loadRoom());

const reservation = computed(
  () => room.value?.currentReservation ?? room.value?.nextReservation ?? null,
);
const statusLabel = computed(
  () =>
    roomOperationsStatusOptions.find(
      ({ value }) => value === room.value?.status,
    )?.label ?? "상태 미확인",
);
const selectedDateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${selectedDate.value}T12:00:00`)),
);

useHead(() => ({
  title: `${room.value ? `${room.value.roomNumber}호` : "객실 상세"} | Flexible Stay`,
}));
</script>

<template>
  <div class="room-page">
    <header class="page-head">
      <div>
        <NuxtLink
          :to="{ path: operatorRoutes.rooms(workspaceSlug), query: { date: selectedDate } }"
        >
          객실 운영으로 돌아가기
        </NuxtLink>
        <p class="eyebrow">Physical room inventory</p>
        <h1>{{ room ? `${room.roomNumber}호` : "객실 상세" }}</h1>
        <p v-if="room">{{ room.buildingName }} · {{ formatRoomFloor(room.floor) }} · {{ room.roomTypeName }} · {{ selectedDateLabel }} 기준</p>
        <p v-else>{{ roomId }}</p>
      </div>
      <span v-if="room" class="status" :class="room.status">{{ statusLabel }}</span>
    </header>

    <section v-if="loadState === 'loading'" class="state-panel" aria-live="polite">
      <span class="spinner" aria-hidden="true" />
      <strong>객실 정보를 불러오고 있습니다.</strong>
      <p>예약과 판매 제한 일정을 선택 날짜에 맞춰 계산합니다.</p>
    </section>

    <section v-else-if="loadState === 'error'" class="state-panel state-panel--error" role="alert">
      <strong>객실 정보를 불러오지 못했습니다.</strong>
      <p>{{ loadError }}</p>
      <button type="button" @click="loadRoom">
        <RotateCw :size="15" aria-hidden="true" /> 다시 시도
      </button>
    </section>

    <template v-else-if="room">
      <section class="summary-grid">
        <article>
          <span>화면 운영 상태</span>
          <strong>{{ statusLabel }}</strong>
          <small>{{ room.nextAction }}</small>
        </article>
        <article>
          <span>연결된 객실 타입</span>
          <strong>{{ room.roomTypeName }}</strong>
          <NuxtLink :to="operatorRoutes.roomType(workspaceSlug, room.roomTypeId)">
            판매 상품 정보 보기
          </NuxtLink>
        </article>
        <article>
          <span>연결 예약</span>
          <strong>{{ reservation?.guestName ?? "예약 없음" }}</strong>
          <NuxtLink
            v-if="reservation"
            :to="operatorRoutes.reservation(workspaceSlug, reservation.id)"
          >
            예약 상세 보기
          </NuxtLink>
          <small v-else>이 날짜에 연결된 예약이 없습니다.</small>
        </article>
      </section>

      <section class="detail-grid">
        <article>
          <h2>물리 객실 정보</h2>
          <p class="section-help">
            면적·가구·가격은 객실 타입에서 관리하고, 이 화면은 실제 호실 재고만 보여줍니다.
          </p>
          <dl>
            <div><dt>객실 ID</dt><dd>{{ room.id }}</dd></div>
            <div><dt>숙소 ID</dt><dd>{{ room.buildingId }}</dd></div>
            <div><dt>층 / 호수</dt><dd>{{ formatRoomFloor(room.floor) }} / {{ room.roomNumber }}호</dd></div>
            <div><dt>자산 상태</dt><dd>{{ room.assetStatus }}</dd></div>
            <div><dt>판매 설정</dt><dd>{{ room.salesEnabled ? "활성" : "중지" }}</dd></div>
            <div><dt>선택일 판매 가능</dt><dd>{{ room.isSellable ? "가능" : "불가" }}</dd></div>
            <div><dt>숙소 시간대</dt><dd>{{ room.timezone }}</dd></div>
          </dl>
        </article>
        <article>
          <h2>연결 일정</h2>
          <p class="section-help">예약과 객실 일정 블록에서 확인된 항목입니다.</p>
          <ol>
            <li v-for="activity in room.activity" :key="activity">
              <span />{{ activity }}
            </li>
          </ol>
        </article>
      </section>

      <form
        v-if="inventoryRoom"
        class="inventory-settings"
        @submit.prevent="saveInventorySettings"
      >
        <header>
          <div>
            <p class="eyebrow">Asset & sellability</p>
            <h2>객실 자산·판매 설정</h2>
            <span>재실·HOLD·정비 상태는 이 값에 저장하지 않고 일정에서 계산합니다.</span>
          </div>
          <span v-if="inventorySaveState === 'saved'" class="saved-message" role="status">
            저장했습니다.
          </span>
        </header>
        <div class="settings-grid">
          <label>
            <span>자산 생명주기</span>
            <select v-model="inventoryForm.status">
              <option value="AVAILABLE">운영 가능</option>
              <option value="OUT_OF_SERVICE">운영 제외</option>
              <option value="RETIRED">사용 종료</option>
            </select>
          </label>
          <label class="sales-toggle">
            <input
              v-model="inventoryForm.isPublished"
              type="checkbox"
              :disabled="!roomTypeHasActiveRate && !inventoryForm.isPublished"
            />
            <span>
              <strong>판매 노출 허용</strong>
              <small>해제하면 이 실제 객실은 가용 재고에서 제외됩니다.</small>
              <small v-if="!roomTypeHasActiveRate">활성 RatePlan이 필요합니다.</small>
            </span>
          </label>
        </div>
        <p class="settings-note">
          객실 번호·층·객실 타입은 예약 연결에 영향을 주는 식별 정보이므로 이 운영 화면에서는 읽기 전용입니다.
        </p>
        <p v-if="inventoryError" class="inventory-error" role="alert">{{ inventoryError }}</p>
        <footer>
          <NuxtLink
            :to="{ path: operatorRoutes.building(workspaceSlug, room.buildingId) }"
          >
            숙소 재고 목록
          </NuxtLink>
          <button type="submit" :disabled="inventorySaveState === 'saving'">
            {{ inventorySaveState === "saving" ? "저장 중" : "설정 저장" }}
          </button>
        </footer>
      </form>
    </template>

    <section v-else class="state-panel">
      <DoorOpen :size="24" aria-hidden="true" />
      <strong>{{ roomId }}에 해당하는 객실이 없습니다.</strong>
      <p>삭제되었거나 현재 워크스페이스에 속하지 않은 객실일 수 있습니다.</p>
      <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실 목록 보기</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.room-page { display: grid; gap: 20px; color: var(--admin-charcoal); }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: var(--admin-primary); font-size: 11px; font-weight: 700; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: var(--admin-primary); font-size: 10px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; color: var(--admin-ink); font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 6px 0 0; color: var(--admin-muted); font-size: 12px; }
.status { padding: 7px 10px; border-radius: var(--admin-radius-status); background: #e7f4ef; color: var(--admin-primary); font-size: 10px; font-weight: 800; }
.status.maintenance, .status.blocked { background: #fff0df; color: #955a27; }
.status.occupied, .status.move_in, .status.move_out { background: #eaf0fb; color: #3a6095; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-grid article { display: grid; gap: 8px; padding: 18px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.summary-grid span, .summary-grid small { color: var(--admin-muted); font-size: 11px; }
.summary-grid strong { font-size: 17px; }
.summary-grid a { color: var(--admin-primary); font-size: 11px; font-weight: 700; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.detail-grid article, .state-panel { padding: 22px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.inventory-settings { display: grid; gap: 17px; padding: 22px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.inventory-settings > header,
.inventory-settings > footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.inventory-settings header span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 11px; }
.inventory-settings .saved-message { margin: 0; color: var(--admin-primary); font-weight: 700; }
.settings-grid { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: 12px; }
.settings-grid label { display: grid; gap: 7px; }
.settings-grid label > span { color: var(--admin-charcoal); font-size: 11px; font-weight: 700; }
.settings-grid select { width: 100%; min-height: 42px; padding: 0 11px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-ink); background: #fff; font: inherit; font-size: 12px; }
.sales-toggle { display: flex !important; min-height: 42px; align-items: center; flex-direction: row; gap: 10px !important; padding: 10px 12px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); }
.sales-toggle input { width: 17px; height: 17px; flex: 0 0 auto; accent-color: var(--admin-primary); }
.sales-toggle span { display: grid; gap: 2px; }
.sales-toggle strong { color: var(--admin-ink); font-size: 11px; }
.sales-toggle small { color: var(--admin-muted); font-size: 10px; font-weight: 500; }
.settings-note { margin: 0; padding: 10px 12px; border-radius: var(--admin-radius-control); color: var(--admin-muted); background: var(--admin-surface-soft); font-size: 10px; line-height: 1.6; }
.inventory-error { margin: 0; padding: 10px 12px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 11px; }
.inventory-settings footer a,
.inventory-settings footer button { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 700; text-decoration: none; }
.inventory-settings footer button { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); cursor: pointer; }
.inventory-settings footer button:disabled { cursor: wait; opacity: .6; }
h2 { margin: 0; color: var(--admin-ink); font-size: 16px; }
.section-help { margin: 7px 0 0; color: var(--admin-muted); font-size: 11px; line-height: 1.6; }
dl { display: grid; gap: 10px; margin: 17px 0 0; }
dl div { display: flex; justify-content: space-between; gap: 14px; padding-bottom: 9px; border-bottom: 1px solid var(--admin-border); }
dt { color: var(--admin-muted); font-size: 11px; }
dd { max-width: 68%; margin: 0; overflow-wrap: anywhere; font-size: 11px; font-weight: 700; text-align: right; }
ol { display: grid; gap: 12px; margin: 17px 0 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: 9px; color: #5f6d68; font-size: 11px; }
li span { width: 7px; height: 7px; flex: 0 0 auto; border-radius: 50%; background: var(--admin-primary); }
.state-panel { display: grid; min-height: 280px; place-items: center; align-content: center; gap: 10px; text-align: center; }
.state-panel p { max-width: 480px; margin: 0; color: var(--admin-muted); font-size: 12px; }
.state-panel a, .state-panel button { display: inline-flex; min-height: 40px; align-items: center; gap: 7px; margin-top: 5px; padding: 0 14px; border: 1px solid var(--admin-primary); border-radius: var(--admin-radius-control); color: #fff; background: var(--admin-primary); font-size: 12px; font-weight: 700; text-decoration: none; }
.state-panel--error { border-color: #dfb5aa; background: #fff9f7; }
.spinner { width: 26px; height: 26px; border: 3px solid #d9e8e3; border-top-color: var(--admin-primary); border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 720px) { .page-head { align-items: flex-start; } .summary-grid, .detail-grid, .settings-grid { grid-template-columns: 1fr; } .inventory-settings > header, .inventory-settings > footer { align-items: stretch; flex-direction: column; } .inventory-settings footer a, .inventory-settings footer button { width: 100%; box-sizing: border-box; } }
</style>
