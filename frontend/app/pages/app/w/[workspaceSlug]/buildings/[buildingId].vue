<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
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
import { normalizeRoomNumber, nextRoomNumber } from "~/features/operator/buildings/room-numbers";
import InitialInventorySetupView from "~/features/operator/buildings/components/InitialInventorySetupView.vue";
import RoomBulkCreator from "~/features/operator/buildings/components/RoomBulkCreator.vue";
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
const isBulkRoomCreatorOpen = ref(false);
const isAddingProducts = ref(false);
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

const roomSuccess = ref("");
const inventory = ref<HTMLElement | null>(null);
const numberInput = ref<HTMLInputElement | null>(null);
const taken = computed(() => new Set(rooms.value.map(r => normalizeRoomNumber(r.roomNumber))));
const numberTaken = computed(() => taken.value.has(normalizeRoomNumber(roomDraft.roomNumber)));

function focusRoom() {
  nextTick(() => {
    numberInput.value?.focus({preventScroll:true});
    numberInput.value?.select();
    inventory.value?.scrollIntoView({block:"start"});
  });
}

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
const hasActiveRatePlan = computed(() =>
  roomTypes.value.some((roomType) =>
    roomType.ratePlans.some((ratePlan) =>
      ["ACTIVE", "PUBLISHED"].includes(ratePlan.status),
    ),
  ),
);
const propertyInformationComplete = computed(() =>
  Boolean(
    building.value?.name.trim() &&
      building.value.address.trim() &&
      building.value.timezone.trim(),
  ),
);
const setupCompletedCount = computed(
  () =>
    [
      propertyInformationComplete.value,
      roomTypes.value.length > 0,
      rooms.value.length > 0,
      hasActiveRatePlan.value,
    ].filter(Boolean).length,
);
const setupProgress = computed(() => setupCompletedCount.value * 25);
const roomTypeSetupRoute = computed(() =>
  roomTypes.value.length
    ? {
        path: operatorRoutes.roomTypes(workspaceSlug.value),
        query: { buildingId: buildingId.value, setup: "1" },
      }
    : {
        path: operatorRoutes.roomTypeNew(workspaceSlug.value),
        query: { buildingId: buildingId.value, setup: "1" },
      },
);
const ratePlanSetupRoute = computed(() => {
  if (roomTypes.value.length === 1) {
    return {
      path: operatorRoutes.roomType(
        workspaceSlug.value,
        roomTypes.value[0]!.id,
      ),
      query: { buildingId: buildingId.value, setup: "1" },
    };
  }
  return roomTypeSetupRoute.value;
});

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
  isAddingProducts.value = false;
  isLoading.value = true;
  isRoomCreatorOpen.value = false;
  isBulkRoomCreatorOpen.value = false;
  roomSuccess.value = "";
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
    if (route.query.create_room === "bulk") {
      if (loadedRoomTypes.length) openBulkRoomCreator();
      else addProducts();
    } else if (route.query.create_room === "1") {
      if (loadedRoomTypes.length) openRoomCreator();
      else focusRoom();
    }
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
  roomSuccess.value = "";
  roomDraft.roomTypeId = roomTypes.value[0]?.id ?? "";
  roomDraft.roomNumber = "";
  roomDraft.floor = "";
  roomDraft.status = "AVAILABLE";
  roomDraft.isPublished = selectedRoomTypeHasActiveRate.value;
  roomDraft.floorInformationJson = "";
  isBulkRoomCreatorOpen.value = false;
  isRoomCreatorOpen.value = true;
  focusRoom();
}

function openBulkRoomCreator() {
  roomSuccess.value = "";
  isRoomCreatorOpen.value = false;
  isBulkRoomCreatorOpen.value = true;
  focusRoom();
}

function addProducts() {
  isRoomCreatorOpen.value = false;
  isBulkRoomCreatorOpen.value = false;
  roomSuccess.value = "";
  isAddingProducts.value = true;
  focusRoom();
}

async function finishAdding(count: number) {
  const query = { ...route.query };
  delete query.create_room;
  await navigateTo({ path: route.path, query }, { replace: true });
  await loadBuilding();
  roomSuccess.value = count + "개 객실과 새 상품을 등록했습니다.";
  focusRoom();
}

function addCreatedRooms(createdRooms: OperatorRoom[]) {
  const createdIds = new Set(createdRooms.map((room) => room.id));
  rooms.value = [
    ...rooms.value.filter((room) => !createdIds.has(room.id)),
    ...createdRooms,
  ].sort((left, right) =>
    left.roomNumber.localeCompare(right.roomNumber, "ko", { numeric: true }),
  );
  if (building.value) {
    building.value = { ...building.value, roomCount: rooms.value.length };
  }
}

async function createRoom(keepOpen = false) {
  if (isCreatingRoom.value || numberTaken.value) return;
  roomSuccess.value = "";
  roomCreateError.value = "";
  if (!roomDraft.roomTypeId || !roomDraft.roomNumber.trim()) {
    roomCreateError.value = "판매 상품과 객실 번호를 입력해 주세요.";
    return;
  }
  if (roomDraft.isPublished && !selectedRoomTypeHasActiveRate.value) {
    roomCreateError.value =
      "판매하려면 요금을 먼저 활성화하세요.";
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
    if (created.buildingId !== buildingId.value) return;
    addCreatedRooms([created]);
    roomSuccess.value = created.roomNumber + " 객실을 등록했습니다.";
    if (keepOpen) {
      roomDraft.roomNumber = nextRoomNumber(created.roomNumber, taken.value);
      roomDraft.floorInformationJson = "";
    } else isRoomCreatorOpen.value = false;
    focusRoom();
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
  () => [roomDraft.roomTypeId, roomDraft.status],
  () => {
    if (isRoomCreatorOpen.value && (!selectedRoomTypeHasActiveRate.value || roomDraft.status !== "AVAILABLE")) {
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
      <section class="setup-center" aria-labelledby="setup-center-title">
        <div v-if="route.query.created === '1'" class="setup-created" role="status">
          <CheckCircle2 :size="18" aria-hidden="true" />
          <div>
            <strong>{{ building.name }} 지점을 만들었습니다.</strong>
            <span>새 지점이 선택되었습니다. 아래 순서대로 상세 설정을 이어가세요.</span>
          </div>
        </div>

        <header class="setup-head">
          <div>
            <p class="eyebrow">Property setup</p>
            <h2 id="setup-center-title">지점 설정 센터</h2>
            <span>지점 정보부터 판매 가능한 객실과 요금까지 한곳에서 진행합니다.</span>
          </div>
          <div class="setup-progress-copy">
            <strong>{{ setupCompletedCount }}/4 완료</strong>
            <span>운영 준비 {{ setupProgress }}%</span>
          </div>
        </header>
        <div
          class="setup-progress-track"
          role="progressbar"
          aria-label="지점 운영 준비 진행률"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="setupProgress"
        >
          <span :style="{ width: `${setupProgress}%` }" />
        </div>

        <div class="setup-task-grid">
          <NuxtLink
            :to="{ path: operatorRoutes.building(workspaceSlug, buildingId), hash: '#property-information' }"
            class="setup-task"
            :class="{ complete: propertyInformationComplete }"
          >
            <span class="setup-task-icon"><Building2 :size="18" aria-hidden="true" /></span>
            <span><small>1단계</small><strong>지점 정보</strong><em>주소·소개·운영 정책</em></span>
            <CheckCircle2 v-if="propertyInformationComplete" :size="17" aria-label="완료" />
            <ArrowRight v-else :size="17" aria-hidden="true" />
          </NuxtLink>
          <NuxtLink
            :to="roomTypeSetupRoute"
            class="setup-task"
            :class="{ complete: roomTypes.length > 0 }"
          >
            <span class="setup-task-icon"><BedDouble :size="18" aria-hidden="true" /></span>
            <span><small>2단계</small><strong>판매 상품</strong><em>기본 정보·구조·가구·시설</em></span>
            <CheckCircle2 v-if="roomTypes.length" :size="17" aria-label="완료" />
            <ArrowRight v-else :size="17" aria-hidden="true" />
          </NuxtLink>
          <NuxtLink
            :to="roomTypes.length ? { path: operatorRoutes.building(workspaceSlug, buildingId), hash: '#room-inventory' } : roomTypeSetupRoute"
            class="setup-task"
            :class="{ complete: rooms.length > 0 }"
          >
            <span class="setup-task-icon"><DoorOpen :size="18" aria-hidden="true" /></span>
            <span><small>3단계</small><strong>실제 객실</strong><em>객실 번호·층·판매 상태</em></span>
            <CheckCircle2 v-if="rooms.length" :size="17" aria-label="완료" />
            <ArrowRight v-else :size="17" aria-hidden="true" />
          </NuxtLink>
          <NuxtLink
            :to="ratePlanSetupRoute"
            class="setup-task"
            :class="{ complete: hasActiveRatePlan }"
          >
            <span class="setup-task-icon"><CircleDollarSign :size="18" aria-hidden="true" /></span>
            <span><small>4단계</small><strong>요금·체류 조건</strong><em>기준 요금·체류 규칙</em></span>
            <CheckCircle2 v-if="hasActiveRatePlan" :size="17" aria-label="완료" />
            <ArrowRight v-else :size="17" aria-hidden="true" />
          </NuxtLink>
        </div>

        <footer class="setup-review">
          <div>
            <ClipboardCheck :size="18" aria-hidden="true" />
            <span><strong>판매 준비 검수</strong><small>운영 준비를 마친 뒤 공개 콘텐츠와 판매 조건을 확인합니다.</small></span>
          </div>
          <NuxtLink
            :to="{ path: operatorRoutes.listings(workspaceSlug), query: { buildingId } }"
            :class="{ disabled: setupCompletedCount < 4 }"
            :aria-disabled="setupCompletedCount < 4"
            @click="setupCompletedCount < 4 && $event.preventDefault()"
          >
            {{ setupCompletedCount < 4 ? "운영 준비 필요" : "판매 검수로 이동" }}
          </NuxtLink>
        </footer>
      </section>

      <section class="summary-grid" aria-label="지점 운영 요약">
        <article><Building2 :size="18" aria-hidden="true" /><span>판매 상품</span><strong>{{ roomTypes.length }}개</strong><NuxtLink :to="{ path: operatorRoutes.roomTypes(workspaceSlug), query: { buildingId } }">상품 관리</NuxtLink></article>
        <article><DoorOpen :size="18" aria-hidden="true" /><span>등록 객실</span><strong>{{ rooms.length }}개</strong><NuxtLink :to="{ path: operatorRoutes.rooms(workspaceSlug), query: { building_id: buildingId } }">객실 운영</NuxtLink></article>
        <article><CheckCircle2 :size="18" aria-hidden="true" /><span>고객 노출 객실</span><strong>{{ publishedRoomCount }}개</strong><small>공개 여부는 객실별로 관리합니다.</small></article>
      </section>

      <section ref="inventory" id="room-inventory" class="inventory-card">
        <header>
          <div>
            <p class="eyebrow">Physical inventory</p>
            <h2>객실 등록 및 관리</h2>
            <span>{{ building.name }} · 등록된 객실 {{ rooms.length }}개</span>
          </div>
          <div v-if="!isBulkRoomCreatorOpen && !isAddingProducts" class="inventory-header-actions">
            <button type="button" class="secondary-action" :disabled="isCreatingRoom" @click="addProducts">
              <Plus :size="15" aria-hidden="true" /> 상품·요금·객실 한 번에 등록
            </button>
            <button v-if="roomTypes.length" type="button" class="secondary-action" :disabled="isCreatingRoom" @click="openBulkRoomCreator">
              <Plus :size="15" aria-hidden="true" /> 객실 일괄 생성
            </button>
            <button v-if="roomTypes.length && !isRoomCreatorOpen" type="button" class="secondary-action" @click="openRoomCreator">
              <Plus :size="15" aria-hidden="true" /> 객실 1개 추가
            </button>
          </div>
        </header>

        <InitialInventorySetupView
          v-if="isAddingProducts"
          :existing="building"
          :taken-numbers="rooms.map(room => room.roomNumber)"
          @close="isAddingProducts = false"
          @added="finishAdding"
        />
        <RoomBulkCreator
          v-if="isBulkRoomCreatorOpen && building"
          :building-id="building.id"
          :room-types="roomTypes"
          :existing-rooms="rooms"
          @close="isBulkRoomCreatorOpen = false"
          @created="addCreatedRooms"
          @add-products="addProducts"
        />

        <p v-if="roomSuccess" class="room-success" role="status"><CheckCircle2 :size="16" />{{roomSuccess}}</p>
        <form v-if="isRoomCreatorOpen" @submit.prevent="createRoom()">
          <fieldset class="room-create-form" :disabled="isCreatingRoom">
          <label>
            <span>판매 상품</span>
            <select v-model="roomDraft.roomTypeId" required>
              <option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">
                {{ roomType.name }}
              </option>
            </select>
          </label>
          <label><span>객실 번호</span><input ref="numberInput" v-model="roomDraft.roomNumber" :aria-invalid="numberTaken" required maxlength="80" placeholder="예: 401" autocomplete="off" @input="roomCreateError = ''" /></label>
          <label><span>층</span><input v-model="roomDraft.floor" maxlength="40" placeholder="예: 4, B1" /></label>
          <label>
            <span>자산 상태</span>
            <select v-model="roomDraft.status">
              <option value="AVAILABLE">운영 가능</option>
              <option value="OUT_OF_SERVICE">운영 제외</option>
              <option value="RETIRED">사용 종료</option>
            </select>
          </label>
          <label class="published-toggle"><input v-model="roomDraft.isPublished" type="checkbox" :disabled="!selectedRoomTypeHasActiveRate || roomDraft.status !== 'AVAILABLE'" /><span>판매 노출 허용</span><small v-if="!selectedRoomTypeHasActiveRate">판매하려면 요금을 먼저 활성화하세요.</small></label>
          <details class="room-create-wide">
            <summary>층별 추가 정보 입력 (선택)</summary>
            <label><span>층별 정보 JSON</span>
            <textarea
              v-model="roomDraft.floorInformationJson"
              rows="4"
              spellcheck="false"
              placeholder='{ "wing": "A", "access_note": "엘리베이터 오른쪽" }'
            />
          </label></details>
          <p class="room-create-note">
            ‘등록 후 계속’은 판매 상품, 층, 상태, 노출 설정을 유지하고 다음 빈 호수를 제안합니다.
          </p>
          <p v-if="numberTaken" class="form-error" role="alert">이 지점에 이미 등록된 객실 번호입니다.</p>
          <p v-else-if="roomCreateError" class="form-error" role="alert"><AlertCircle :size="15" aria-hidden="true" />{{ roomCreateError }}</p>
          <div class="room-create-actions">
            <button type="button" @click="isRoomCreatorOpen = false">취소</button>
            <button type="button" :disabled="numberTaken || !roomDraft.roomNumber.trim()" @click="createRoom(true)">등록 후 계속</button>
            <button type="submit" :disabled="numberTaken || !roomDraft.roomNumber.trim()">{{ isCreatingRoom ? "등록 중" : "객실 등록" }}</button>
          </div>
          </fieldset>
        </form>

        <div v-if="rooms.length" class="inventory-table-wrap">
          <table>
            <thead><tr><th>객실</th><th>층</th><th>판매 상품</th><th>자산 상태</th><th>판매 설정</th><th><span class="sr-only">상세</span></th></tr></thead>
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
        <div v-else-if="!isRoomCreatorOpen && !isBulkRoomCreatorOpen && !isAddingProducts" class="inventory-empty">
          <strong>등록된 실제 객실이 없습니다.</strong>
          <p v-if="roomTypes.length">판매 상품을 선택해 첫 객실을 등록해 주세요.</p>
          <p v-else>위에서 판매 상품과 객실을 함께 등록하거나 상품부터 만들 수 있습니다.</p>
          <NuxtLink v-if="!roomTypes.length" :to="{ path: operatorRoutes.roomTypeNew(workspaceSlug), query: { buildingId } }">판매 상품 등록</NuxtLink>
        </div>
      </section>

      <form class="detail-form" @submit.prevent="saveBuilding">
        <section id="property-information" class="form-card">
          <header><div><p class="eyebrow">Property information</p><h2>지점 정보</h2></div><span>판매 상품과 물리 객실 재고의 속성은 이곳에서 덮어쓰지 않습니다.</span></header>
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
          <div><strong>대표 이미지 미리보기</strong><span>저장 후 고객 공개 API에서 사용할 수 있는 지점 대표 이미지입니다.</span></div>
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
          <span v-else>지점 정보만 저장하며 판매 상품과 실제 객실은 변경하지 않습니다.</span>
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
.setup-center { display: grid; gap: 16px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: linear-gradient(135deg, var(--admin-canvas), var(--admin-surface-soft)); }
.setup-created { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid #b9d7cb; border-radius: var(--admin-radius-control); color: var(--admin-primary); background: #eef7f3; }
.setup-created div { display: grid; gap: 3px; }
.setup-created strong { color: var(--admin-ink); font-size: 12px; }
.setup-created span { color: #526f67; font-size: 10px; }
.setup-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
.setup-head h2 { color: var(--admin-ink); font-size: 20px; }
.setup-head > div:first-child > span { display: block; margin-top: 6px; color: var(--admin-muted); font-size: 11px; }
.setup-progress-copy { display: grid; flex: 0 0 auto; gap: 3px; text-align: right; }
.setup-progress-copy strong { color: var(--admin-primary); font-size: 13px; }
.setup-progress-copy span { color: var(--admin-muted); font-size: 10px; }
.setup-progress-track { height: 7px; overflow: hidden; border-radius: 9999px; background: #dfe7e4; }
.setup-progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--admin-primary); transition: width 180ms ease; }
.setup-task-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
.setup-task { display: grid; min-width: 0; min-height: 98px; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: start; gap: 9px; padding: 13px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-muted); background: var(--admin-canvas); text-decoration: none; }
.setup-task:hover { border-color: var(--admin-border-strong); box-shadow: 0 7px 18px rgb(30 55 85 / 6%); }
.setup-task.complete { border-color: #c8ddd6; background: #f8fcfa; }
.setup-task-icon { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 9px; color: var(--admin-primary); background: var(--admin-surface-soft); }
.setup-task > span:nth-child(2) { display: grid; min-width: 0; gap: 4px; }
.setup-task small { color: var(--admin-primary); font-size: 9px; font-weight: 800; }
.setup-task strong { overflow: hidden; color: var(--admin-ink); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.setup-task em { overflow: hidden; color: var(--admin-muted); font-size: 9px; font-style: normal; line-height: 1.45; text-overflow: ellipsis; }
.setup-task > svg { margin-top: 7px; color: var(--admin-primary); }
.setup-review { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-top: 14px; border-top: 1px solid var(--admin-border); }
.setup-review > div { display: flex; align-items: center; gap: 10px; color: var(--admin-primary); }
.setup-review > div > span { display: grid; gap: 3px; }
.setup-review strong { color: var(--admin-ink); font-size: 11px; }
.setup-review small { color: var(--admin-muted); font-size: 9px; }
.setup-review > a { display: inline-flex; min-height: 38px; align-items: center; justify-content: center; padding: 0 13px; border-radius: var(--admin-radius-control); color: #fff; background: var(--admin-primary); font-size: 10px; font-weight: 750; text-decoration: none; }
.setup-review > a.disabled { color: var(--admin-muted); background: #e6eae9; cursor: not-allowed; }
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
.inventory-card { display: grid; gap: 16px; padding: 20px; scroll-margin-top: 90px; min-width: 0; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.inventory-card > header { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.inventory-card h2 { color: var(--admin-ink); font-size: 18px; }
.inventory-card header span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 10px; }
.inventory-header-actions { display: flex; flex-wrap:wrap; gap: 7px; }
.secondary-action,
.room-create-actions button { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; gap: 7px; padding: 0 13px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; cursor: pointer; }
.room-success {display:flex; align-items:center; gap:8px; color:var(--admin-primary); font-size:14px; margin:0}
.room-create-wide summary {cursor:pointer;font-size:13px; padding:8px 0}
.room-create-form { margin:0; border:0; min-width:0; display: grid; grid-template-columns: 1.3fr .7fr .7fr auto; align-items: end; gap: 10px; padding: 14px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.published-toggle { display: flex; min-height: 42px; align-items: center; flex-direction: row; gap: 8px; }
.published-toggle input { width: 17px; min-height: 17px; accent-color: var(--admin-primary); }
.published-toggle small { color: #a33d32; font-size: 9px; white-space: nowrap; }
.room-create-form .form-error,
.room-create-wide,
.room-create-note,
.room-create-actions { grid-column: 1 / -1; }
.room-create-wide textarea { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; }
.room-create-wide small { color: var(--admin-muted); font-size: 9px; font-weight: 500; }
.room-create-note { margin: 0; color: var(--admin-muted); font-size: 13px; }
.room-create-actions { display: flex; flex-wrap:wrap; justify-content: flex-end; gap: 7px; }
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
.form-card { padding: 20px; scroll-margin-top: 90px; min-width: 0; }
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
@media (max-width: 1100px) {
  .setup-task-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .page-head,
  .setup-head,
  .setup-review,
  .form-card > header,
  .save-bar { align-items: flex-start; flex-direction: column; }
  .inventory-card > header,
  .inventory-header-actions { width: 100%; align-items: stretch; flex-direction: column; }
  .setup-progress-copy { text-align: left; }
  .setup-task-grid { grid-template-columns: 1fr; }
  .setup-review > a { width: 100%; box-sizing: border-box; }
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

.inventory-card .room-create-form label span,
.inventory-card .room-create-form input,
.inventory-card .room-create-form select,
.inventory-card .room-create-form button { font-size:13px; }
@media(max-width:760px) {
  .inventory-card { padding:14px; }
  .room-create-actions button { padding:0 8px; font-size:12px; }
  .room-create-form {grid-template-columns:repeat(2,minmax(0,1fr));}
  .room-create-form > label:first-child, .room-create-form > label:nth-child(4), .room-create-form .published-toggle {grid-column:1/-1;}
  .room-create-form .published-toggle {flex-wrap:wrap;}
  .room-create-form > label {min-width:0;}
  .room-create-actions {justify-content:space-between;}
}
</style>
