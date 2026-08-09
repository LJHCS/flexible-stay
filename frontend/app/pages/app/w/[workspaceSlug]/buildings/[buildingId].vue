<script setup lang="ts">
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  DoorOpen,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
} from "@lucide/vue";
import type {
  OperatorJsonList,
  OperatorJsonObject,
  OperatorPropertyAdapter,
  OperatorPropertyDetail,
  OperatorPropertyStatus,
  OperatorRoom,
  OperatorRoomType,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

const buildingId = computed(() => String(route.params.buildingId));
const building = ref<OperatorPropertyDetail | null>(null);
const roomTypes = ref<OperatorRoomType[]>([]);
const rooms = ref<OperatorRoom[]>([]);
const isLoading = ref(true);
const loadError = ref("");
const saveState = ref<"idle" | "saving" | "saved">("idle");
const formError = ref("");
const isRoomCreatorOpen = ref(false);
const isCreatingRoom = ref(false);
const roomCreateError = ref("");

const roomDraft = reactive({
  roomTypeId: "",
  roomNumber: "",
  floor: "",
  status: "AVAILABLE",
  isPublished: true,
  floorInformationJson: "",
});

const form = reactive({
  name: "",
  neighborhood: "",
  address: "",
  timezone: "Asia/Seoul",
  status: "DRAFT" as OperatorPropertyStatus,
  overview: "",
  overviewImage: "",
  precautions: "",
  locationJson: "",
  infraJson: "",
  spotsJson: "",
  accommodationPolicyJson: "",
});

const publishedRoomCount = computed(
  () => rooms.value.filter((room) => room.isPublished).length,
);

const statusLabel = computed(
  () =>
    ({ ACTIVE: "운영 중", DRAFT: "작성 중", PAUSED: "운영 중지" })[
      building.value?.status ?? form.status
    ],
);

const roomTypeById = computed(
  () => new Map(roomTypes.value.map((roomType) => [roomType.id, roomType])),
);

const selectedRoomTypeHasActiveRate = computed(() =>
  (roomTypeById.value.get(roomDraft.roomTypeId)?.ratePlans ?? []).some(
    (ratePlan) => ["ACTIVE", "PUBLISHED"].includes(ratePlan.status),
  ),
);

const roomAssetStatusLabel = (status: string) =>
  ({
    AVAILABLE: "운영 가능",
    ACTIVE: "운영 가능",
    OUT_OF_SERVICE: "운영 제외",
    RETIRED: "사용 종료",
  })[status] ?? status;

const stringifyJson = (value: unknown) =>
  value === null ? "" : JSON.stringify(value, null, 2);

const toErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

function fillForm(value: OperatorPropertyDetail) {
  form.name = value.name;
  form.neighborhood = value.neighborhood;
  form.address = value.address;
  form.timezone = value.timezone;
  form.status = value.status;
  form.overview = value.overview;
  form.overviewImage = value.overviewImage;
  form.precautions = value.precautions;
  form.locationJson = stringifyJson(value.location);
  form.infraJson = stringifyJson(value.infra);
  form.spotsJson = stringifyJson(value.spots);
  form.accommodationPolicyJson = stringifyJson(value.accommodationPolicy);
}

function parseJsonObject(label: string, value: string): OperatorJsonObject | null {
  if (!value.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`${label} JSON 문법을 확인해 주세요.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label}은 JSON 객체 형식이어야 합니다.`);
  }
  return parsed as OperatorJsonObject;
}

function parseJsonList(label: string, value: string): OperatorJsonList | null {
  if (!value.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`${label} JSON 문법을 확인해 주세요.`);
  }
  if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new Error(`${label}은 JSON 객체 배열 형식이어야 합니다.`);
  }
  return parsed as OperatorJsonList;
}

async function loadBuilding() {
  isLoading.value = true;
  loadError.value = "";
  building.value = null;
  roomTypes.value = [];
  rooms.value = [];
  try {
    if (!$operatorAdapter) throw new Error("데이터 어댑터를 불러오지 못했습니다.");
    const detail = await $operatorAdapter.getProperty(
      workspaceSlug.value,
      buildingId.value,
    );
    if (!detail) return;
    const [listedRoomTypes, loadedRooms] = await Promise.all([
      $operatorAdapter.listRoomTypes(workspaceSlug.value, buildingId.value),
      $operatorAdapter.listRooms(workspaceSlug.value, buildingId.value),
    ]);
    const loadedRoomTypes = await Promise.all(
      listedRoomTypes.map(async (roomType) =>
        (await $operatorAdapter.getRoomType(
          workspaceSlug.value,
          buildingId.value,
          roomType.id,
        )) ?? roomType,
      ),
    );
    building.value = detail;
    roomTypes.value = [...loadedRoomTypes];
    rooms.value = [...loadedRooms];
    fillForm(detail);
  } catch (error) {
    loadError.value = toErrorMessage(error, "지점 상세 정보를 불러오지 못했습니다.");
  } finally {
    isLoading.value = false;
  }
}

async function saveBuilding() {
  formError.value = "";
  if (!form.name.trim() || !form.address.trim() || !form.timezone.trim()) {
    formError.value = "지점명, 주소, 시간대는 필수입니다.";
    return;
  }
  if (!$operatorAdapter || !building.value) return;

  saveState.value = "saving";
  try {
    const updated = await $operatorAdapter.updateProperty({
      workspaceSlug: workspaceSlug.value,
      propertyId: building.value.id,
      patch: {
        name: form.name.trim(),
        neighborhood: form.neighborhood.trim() || null,
        address: form.address.trim(),
        timezone: form.timezone.trim(),
        status: form.status,
        overview: form.overview.trim() || null,
        overviewImage: form.overviewImage.trim() || null,
        precautions: form.precautions.trim() || null,
        location: parseJsonObject("위치 정보", form.locationJson),
        infra: parseJsonList("공용 인프라", form.infraJson),
        spots: parseJsonList("주변 장소", form.spotsJson),
        accommodationPolicy: parseJsonObject(
          "숙박 정책",
          form.accommodationPolicyJson,
        ),
      },
    });
    building.value = updated;
    fillForm(updated);
    saveState.value = "saved";
    window.setTimeout(() => {
      saveState.value = "idle";
    }, 1800);
  } catch (error) {
    saveState.value = "idle";
    formError.value = toErrorMessage(error, "지점 정보를 저장하지 못했습니다.");
  }
}

function openRoomCreator() {
  roomCreateError.value = "";
  roomDraft.roomTypeId = roomTypes.value[0]?.id ?? "";
  roomDraft.roomNumber = "";
  roomDraft.floor = "";
  roomDraft.status = "AVAILABLE";
  roomDraft.isPublished = selectedRoomTypeHasActiveRate.value;
  roomDraft.floorInformationJson = "";
  isRoomCreatorOpen.value = true;
}

async function createRoom() {
  roomCreateError.value = "";
  if (!roomDraft.roomTypeId || !roomDraft.roomNumber.trim()) {
    roomCreateError.value = "객실 타입과 객실 번호를 입력해 주세요.";
    return;
  }
  if (roomDraft.isPublished && !selectedRoomTypeHasActiveRate.value) {
    roomCreateError.value =
      "운영 중인 RatePlan이 없는 객실 타입은 판매 노출할 수 없습니다.";
    return;
  }
  if (!$operatorAdapter || !building.value) return;
  isCreatingRoom.value = true;
  try {
    const floorInformation = parseJsonObject(
      "층별 정보",
      roomDraft.floorInformationJson,
    );
    const created = await $operatorAdapter.createRoom({
      workspaceSlug: workspaceSlug.value,
      buildingId: building.value.id,
      room: {
        roomTypeId: roomDraft.roomTypeId,
        roomNumber: roomDraft.roomNumber.trim(),
        floor: roomDraft.floor.trim() || null,
        status: roomDraft.status,
        isPublished: roomDraft.isPublished,
        floorInformation,
      },
    });
    rooms.value = [...rooms.value, created].sort((left, right) =>
      left.roomNumber.localeCompare(right.roomNumber, "ko", { numeric: true }),
    );
    building.value = { ...building.value, roomCount: rooms.value.length };
    isRoomCreatorOpen.value = false;
  } catch (error) {
    roomCreateError.value = toErrorMessage(error, "객실을 등록하지 못했습니다.");
  } finally {
    isCreatingRoom.value = false;
  }
}

onMounted(loadBuilding);
watch([workspaceSlug, buildingId], () => {
  if (import.meta.client) loadBuilding();
});
watch(
  () => roomDraft.roomTypeId,
  () => {
    if (isRoomCreatorOpen.value && !selectedRoomTypeHasActiveRate.value) {
      roomDraft.isPublished = false;
    }
  },
);

useHead(() => ({
  title: `${building.value?.name ?? "지점 상세"} | Flexible Stay`,
}));
</script>

<template>
  <div class="building-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 관리로 돌아가기</NuxtLink>
        <p class="eyebrow">Building detail</p>
        <h1>{{ building?.name ?? "지점 상세" }}</h1>
        <p>{{ building?.neighborhood || building?.address || buildingId }}</p>
      </div>
      <span v-if="building" class="status" :data-status="building.status">
        {{ statusLabel }}
      </span>
    </header>

    <section v-if="isLoading" class="state-panel" aria-live="polite">
      <LoaderCircle class="spin" :size="20" aria-hidden="true" />
      <div><strong>지점 상세를 불러오는 중입니다.</strong><span>공통 정보와 객실 타입, 객실 수를 확인하고 있습니다.</span></div>
    </section>

    <section v-else-if="loadError" class="state-panel error-state" role="alert">
      <AlertCircle :size="20" aria-hidden="true" />
      <div><strong>지점 상세를 불러오지 못했습니다.</strong><span>{{ loadError }}</span></div>
      <button type="button" @click="loadBuilding"><RefreshCw :size="14" aria-hidden="true" />다시 시도</button>
    </section>

    <template v-else-if="building">
      <section class="summary-grid" aria-label="지점 운영 요약">
        <article><Building2 :size="18" aria-hidden="true" /><span>객실 타입</span><strong>{{ roomTypes.length }}개</strong><NuxtLink :to="{ path: operatorRoutes.roomTypes(workspaceSlug), query: { buildingId } }">타입 관리</NuxtLink></article>
        <article><DoorOpen :size="18" aria-hidden="true" /><span>등록 객실</span><strong>{{ rooms.length }}개</strong><NuxtLink :to="{ path: operatorRoutes.rooms(workspaceSlug), query: { building_id: buildingId } }">객실 운영</NuxtLink></article>
        <article><CheckCircle2 :size="18" aria-hidden="true" /><span>고객 노출 객실</span><strong>{{ publishedRoomCount }}개</strong><small>공개 여부는 객실별로 관리합니다.</small></article>
      </section>

      <section class="inventory-card">
        <header>
          <div>
            <p class="eyebrow">Physical inventory</p>
            <h2>실제 객실 재고</h2>
            <span>호수·층·자산 상태·판매 설정만 객실에 귀속됩니다.</span>
          </div>
          <button
            v-if="roomTypes.length"
            type="button"
            class="secondary-action"
            @click="openRoomCreator"
          >
            <Plus :size="15" aria-hidden="true" /> 객실 추가
          </button>
        </header>

        <form v-if="isRoomCreatorOpen" class="room-create-form" @submit.prevent="createRoom">
          <label>
            <span>객실 타입</span>
            <select v-model="roomDraft.roomTypeId" required>
              <option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">
                {{ roomType.name }}
              </option>
            </select>
          </label>
          <label><span>층</span><input v-model="roomDraft.floor" maxlength="40" placeholder="예: 4, B1" /></label>
          <label><span>객실 번호</span><input v-model="roomDraft.roomNumber" required maxlength="80" placeholder="예: 401" /></label>
          <label>
            <span>자산 상태</span>
            <select v-model="roomDraft.status">
              <option value="AVAILABLE">운영 가능</option>
              <option value="OUT_OF_SERVICE">운영 제외</option>
              <option value="RETIRED">사용 종료</option>
            </select>
          </label>
          <label class="published-toggle"><input v-model="roomDraft.isPublished" type="checkbox" :disabled="!selectedRoomTypeHasActiveRate" /><span>판매 노출 허용</span><small v-if="!selectedRoomTypeHasActiveRate">ACTIVE RatePlan 필요</small></label>
          <label class="room-create-wide">
            <span>층별 정보 JSON <small>선택</small></span>
            <textarea
              v-model="roomDraft.floorInformationJson"
              rows="4"
              spellcheck="false"
              placeholder='{ "wing": "A", "access_note": "엘리베이터 오른쪽" }'
            />
          </label>
          <p class="room-create-note">
            운영 제외·사용 종료 상태이거나 판매 노출이 꺼진 객실은 가용 재고에서 제외됩니다.
          </p>
          <p v-if="roomCreateError" class="form-error" role="alert"><AlertCircle :size="15" aria-hidden="true" />{{ roomCreateError }}</p>
          <div class="room-create-actions">
            <button type="button" @click="isRoomCreatorOpen = false">취소</button>
            <button type="submit" :disabled="isCreatingRoom">{{ isCreatingRoom ? "등록 중" : "객실 등록" }}</button>
          </div>
        </form>

        <div v-if="rooms.length" class="inventory-table-wrap">
          <table>
            <thead><tr><th>객실</th><th>층</th><th>객실 타입</th><th>자산 상태</th><th>판매 설정</th><th><span class="sr-only">상세</span></th></tr></thead>
            <tbody>
              <tr v-for="room in rooms" :key="room.id">
                <td><strong>{{ room.roomNumber }}호</strong></td>
                <td>{{ room.floor || "미지정" }}</td>
                <td>{{ roomTypeById.get(room.roomTypeId)?.name ?? "타입 미확인" }}</td>
                <td>{{ roomAssetStatusLabel(room.status) }}</td>
                <td>{{ room.isPublished ? "노출 허용" : "판매 중지" }}</td>
                <td><NuxtLink :to="{ path: operatorRoutes.room(workspaceSlug, room.id), query: { building_id: buildingId } }">설정</NuxtLink></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="inventory-empty">
          <strong>등록된 실제 객실이 없습니다.</strong>
          <p v-if="roomTypes.length">객실 타입을 선택해 첫 물리 객실 재고를 등록해 주세요.</p>
          <p v-else>먼저 이 지점에 객실 타입을 등록해 주세요.</p>
          <NuxtLink v-if="!roomTypes.length" :to="{ path: operatorRoutes.roomTypeNew(workspaceSlug), query: { buildingId } }">객실 타입 등록</NuxtLink>
        </div>
      </section>

      <form class="detail-form" @submit.prevent="saveBuilding">
        <section class="form-card">
          <header><div><p class="eyebrow">Common information</p><h2>지점 공통 정보</h2></div><span>판매 상품과 물리 객실 재고의 속성은 이곳에서 덮어쓰지 않습니다.</span></header>
          <div class="field-grid">
            <label><span>지점명</span><input v-model="form.name" required maxlength="120" /></label>
            <label><span>운영 상태</span><select v-model="form.status"><option value="DRAFT">작성 중</option><option value="ACTIVE">운영 중</option><option value="PAUSED">운영 중지</option></select></label>
            <label><span>지역</span><input v-model="form.neighborhood" maxlength="120" placeholder="예: 서울 성동구 성수동" /></label>
            <label><span>시간대</span><select v-model="form.timezone" required><option value="Asia/Seoul">Asia/Seoul</option><option value="UTC">UTC</option></select></label>
            <label class="full"><span>주소</span><input v-model="form.address" required maxlength="240" /></label>
            <label class="full"><span>소개</span><textarea v-model="form.overview" rows="5" maxlength="4000" placeholder="고객과 운영자가 함께 참고할 지점 소개" /></label>
            <label class="full"><span>대표 이미지 URL</span><input v-model="form.overviewImage" type="url" maxlength="2000" placeholder="https://" /></label>
            <label class="full"><span>주의사항</span><textarea v-model="form.precautions" rows="4" maxlength="4000" /></label>
          </div>
        </section>

        <section v-if="form.overviewImage" class="image-preview">
          <img :src="form.overviewImage" :alt="`${form.name} 대표 이미지 미리보기`" />
          <div><strong>대표 이미지 미리보기</strong><span>저장 후 고객 공개 API에서 사용할 수 있는 건물 공통 이미지입니다.</span></div>
        </section>

        <details class="advanced-card">
          <summary><span>구조화된 운영 정보</span><small>위치·인프라·주변 장소·숙박 정책 JSON</small></summary>
          <div class="advanced-grid">
            <label><span>위치 정보</span><textarea v-model="form.locationJson" rows="8" spellcheck="false" placeholder='{ "region": "서울 성동구" }' /></label>
            <label><span>공용 인프라</span><textarea v-model="form.infraJson" rows="8" spellcheck="false" placeholder='[{ "name": "공용 라운지" }]' /></label>
            <label><span>주변 장소</span><textarea v-model="form.spotsJson" rows="8" spellcheck="false" placeholder='[{ "name": "성수역", "walking_minutes": 8 }]' /></label>
            <label><span>숙박 정책</span><textarea v-model="form.accommodationPolicyJson" rows="8" spellcheck="false" placeholder='{ "minimum_stay_days": 7 }' /></label>
          </div>
        </details>

        <p v-if="formError" class="form-error" role="alert"><AlertCircle :size="16" aria-hidden="true" />{{ formError }}</p>
        <footer class="save-bar">
          <span v-if="saveState === 'saved'" role="status"><CheckCircle2 :size="15" aria-hidden="true" />저장했습니다.</span>
          <span v-else>건물 공통 정보만 저장하며 실제 객실 정보는 변경하지 않습니다.</span>
          <button type="submit" :disabled="saveState === 'saving'"><Save :size="15" aria-hidden="true" />{{ saveState === "saving" ? "저장 중" : "변경사항 저장" }}</button>
        </footer>
      </form>
    </template>

    <section v-else class="empty-state">
      <Building2 :size="24" aria-hidden="true" />
      <strong>해당 지점을 찾을 수 없습니다.</strong>
      <p>삭제되었거나 현재 워크스페이스에 속하지 않은 지점입니다.</p>
      <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 목록 보기</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.building-page,
.detail-form { display: grid; gap: 18px; color: var(--admin-charcoal); }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: var(--admin-primary); font-size: 11px; font-weight: 750; text-decoration: none; }
.eyebrow { margin: 9px 0 6px; color: var(--admin-primary); font-size: 10px; font-weight: 800; text-transform: uppercase; }
h1,
h2,
p { margin: 0; }
h1 { color: var(--admin-ink); font-size: 32px; font-weight: 720; }
.page-head p:last-child { margin-top: 6px; color: var(--admin-muted); font-size: 12px; }
.status { padding: 7px 10px; border-radius: var(--admin-radius-status); color: var(--admin-primary); background: #e7f4ef; font-size: 10px; font-weight: 800; }
.status[data-status="DRAFT"] { color: #765f28; background: #fff4d8; }
.status[data-status="PAUSED"] { color: #8c443a; background: #fcecea; }
.state-panel { display: flex; min-height: 120px; align-items: center; gap: 12px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.state-panel div { display: grid; flex: 1; gap: 4px; }
.state-panel strong { color: var(--admin-ink); }
.state-panel span { color: var(--admin-muted); font-size: 11px; }
.state-panel button,
.empty-state a,
.save-bar button { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; cursor: pointer; }
.error-state { border-color: #e9c9c2; color: #a33d32; background: #fff8f6; }
.spin { animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.summary-grid article { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px 9px; padding: 16px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.summary-grid svg { grid-row: 1 / 3; color: var(--admin-primary); }
.summary-grid span,
.summary-grid small { color: var(--admin-muted); font-size: 10px; }
.summary-grid strong { color: var(--admin-ink); font-size: 19px; }
.summary-grid a { grid-column: 1 / -1; color: var(--admin-primary); font-size: 10px; font-weight: 750; }
.summary-grid small { grid-column: 1 / -1; }
.inventory-card { display: grid; gap: 16px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.inventory-card > header { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.inventory-card h2 { color: var(--admin-ink); font-size: 18px; }
.inventory-card header span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 10px; }
.secondary-action,
.room-create-actions button { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; gap: 7px; padding: 0 13px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; cursor: pointer; }
.room-create-form { display: grid; grid-template-columns: 1.3fr .7fr .7fr auto; align-items: end; gap: 10px; padding: 14px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.published-toggle { display: flex; min-height: 42px; align-items: center; flex-direction: row; gap: 8px; }
.published-toggle input { width: 17px; min-height: 17px; accent-color: var(--admin-primary); }
.published-toggle small { color: #a33d32; font-size: 9px; white-space: nowrap; }
.room-create-form .form-error,
.room-create-wide,
.room-create-note,
.room-create-actions { grid-column: 1 / -1; }
.room-create-wide textarea { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; }
.room-create-wide small { color: var(--admin-muted); font-size: 9px; font-weight: 500; }
.room-create-note { margin: 0; color: var(--admin-muted); font-size: 10px; }
.room-create-actions { display: flex; justify-content: flex-end; gap: 7px; }
.room-create-actions button[type="submit"] { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.inventory-table-wrap { overflow-x: auto; }
.inventory-table-wrap table { width: 100%; border-collapse: collapse; font-size: 11px; }
.inventory-table-wrap th,
.inventory-table-wrap td { padding: 11px 10px; border-bottom: 1px solid var(--admin-border); text-align: left; white-space: nowrap; }
.inventory-table-wrap th { color: var(--admin-muted); background: var(--admin-surface-soft); font-size: 10px; font-weight: 700; }
.inventory-table-wrap td { color: var(--admin-charcoal); }
.inventory-table-wrap td:last-child { text-align: right; }
.inventory-table-wrap a,
.inventory-empty a { color: var(--admin-primary); font-weight: 750; }
.inventory-empty { display: grid; justify-items: start; gap: 7px; padding: 18px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-control); }
.inventory-empty strong { color: var(--admin-ink); font-size: 12px; }
.inventory-empty p { color: var(--admin-muted); font-size: 11px; }
.form-card,
.advanced-card,
.image-preview,
.save-bar { border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.form-card { padding: 20px; }
.form-card > header { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; margin-bottom: 20px; }
.form-card h2 { color: var(--admin-ink); font-size: 18px; }
.form-card > header > span { color: var(--admin-muted); font-size: 10px; }
.field-grid,
.advanced-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
label { display: grid; gap: 7px; min-width: 0; }
label.full { grid-column: 1 / -1; }
label > span { color: var(--admin-charcoal); font-size: 11px; font-weight: 750; }
input,
select,
textarea { width: 100%; box-sizing: border-box; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); outline: 0; color: var(--admin-ink); background: #fff; font: inherit; font-size: 12px; }
input,
select { min-height: 42px; padding: 0 11px; }
textarea { resize: vertical; padding: 11px; line-height: 1.55; }
input:focus,
select:focus,
textarea:focus { border-color: var(--admin-primary); box-shadow: 0 0 0 3px rgb(23 107 91 / 10%); }
.image-preview { display: grid; grid-template-columns: 180px 1fr; overflow: hidden; }
.image-preview img { width: 100%; height: 130px; object-fit: cover; }
.image-preview div { display: grid; align-content: center; gap: 6px; padding: 18px; }
.image-preview strong { color: var(--admin-ink); }
.image-preview span { color: var(--admin-muted); font-size: 11px; }
.advanced-card { overflow: hidden; }
.advanced-card summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; cursor: pointer; color: var(--admin-ink); font-size: 12px; font-weight: 750; }
.advanced-card summary small { color: var(--admin-muted); font-size: 10px; font-weight: 500; }
.advanced-grid { padding: 0 18px 18px; }
.advanced-grid textarea { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; }
.form-error { display: flex; align-items: center; gap: 7px; padding: 12px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 11px; }
.save-bar { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px; }
.save-bar > span { display: inline-flex; align-items: center; gap: 6px; color: var(--admin-muted); font-size: 10px; }
.save-bar button { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.save-bar button:hover { background: var(--admin-primary-hover); }
.save-bar button:disabled { cursor: wait; opacity: .6; }
.empty-state { display: grid; justify-items: start; gap: 9px; padding: 28px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.empty-state strong { color: var(--admin-ink); }
.empty-state p { color: var(--admin-muted); font-size: 11px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 760px) {
  .page-head,
  .form-card > header,
  .save-bar { align-items: flex-start; flex-direction: column; }
  .summary-grid,
  .room-create-form,
  .field-grid,
  .advanced-grid,
  .image-preview { grid-template-columns: 1fr; }
  label.full { grid-column: auto; }
  .image-preview img { height: 200px; }
  .save-bar button,
  .secondary-action,
  .state-panel button { width: 100%; }
  .inventory-card > header { align-items: stretch; flex-direction: column; }
}
</style>
