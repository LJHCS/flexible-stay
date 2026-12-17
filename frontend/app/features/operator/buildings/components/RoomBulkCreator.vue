<script setup lang="ts">
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Layers3,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from "@lucide/vue";
import type {
  OperatorPropertyAdapter,
  OperatorRoom,
  OperatorRoomType,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";

import { normalizeRoomNumber, parseRoomNumbers } from "../room-numbers";

const props = defineProps<{
  buildingId: string;
  roomTypes: OperatorRoomType[];
  existingRooms: OperatorRoom[];
}>();

const emit = defineEmits<{
  close: [];
  created: [rooms: OperatorRoom[]];
  addProducts: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

type NumberMode = "AUTO" | "MANUAL";

type FloorDraft = {
  key: number;
  selected: boolean;
  enabled: boolean;
  floor: string;
  numberMode: NumberMode;
  roomCount: number;
  startNumber: number;
  manualNumbers: string;
  roomTypeId: string;
  status: string;
};

type PreviewRoom = {
  key: number;
  floor: string;
  roomNumber: string;
  roomTypeId: string;
  status: string;
  isPublished: boolean;
};

type FailedRoom = {
  room: PreviewRoom;
  message: string;
};

let nextFloorKey = 1;
let nextPreviewKey = 1;

const floorCount = ref(5);
const floors = ref<FloorDraft[]>([]);
const previewRooms = ref<PreviewRoom[]>([]);
const step = ref<"floors" | "preview" | "complete">("floors");
const formError = ref("");
const isSubmitting = ref(false);
const submitProgress = ref(0);
const submitTotal = ref(0);
const createdCount = ref(0);
const failedRooms = ref<FailedRoom[]>([]);

const applyRoomCount = ref(4);
const applyStartNumber = ref(1);
const applyRoomTypeId = ref("");
const applyStatus = ref("AVAILABLE");

const defaultRoomTypeId = computed(() => props.roomTypes[0]?.id ?? "");
const selectedFloorCount = computed(
  () => floors.value.filter((floor) => floor.selected).length,
);
const enabledFloorCount = computed(
  () => floors.value.filter((floor) => floor.enabled).length,
);
const existingRoomNumbers = computed(
  () =>
    new Set(
      props.existingRooms.map((room) => normalizeRoomNumber(room.roomNumber)),
    ),
);
const previewNumberCounts = computed(() => {
  const counts = new Map<string, number>();
  for (const room of previewRooms.value) {
    const roomNumber = normalizeRoomNumber(room.roomNumber);
    if (roomNumber) counts.set(roomNumber, (counts.get(roomNumber) ?? 0) + 1);
  }
  return counts;
});
const invalidPreviewCount = computed(
  () => previewRooms.value.filter((room) => previewIssue(room)).length,
);

const toErrorMessage = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : "객실을 등록하지 못했습니다.";

function hasActiveRatePlan(roomTypeId: string) {
  const roomType = props.roomTypes.find((candidate) => candidate.id === roomTypeId);
  return Boolean(
    roomType?.ratePlans.some((ratePlan) =>
      ["ACTIVE", "PUBLISHED"].includes(ratePlan.status),
    ),
  );
}

function makeFloorDraft(floorNumber: number): FloorDraft {
  return {
    key: nextFloorKey++,
    selected: false,
    enabled: true,
    floor: String(floorNumber),
    numberMode: "AUTO",
    roomCount: 4,
    startNumber: 1,
    manualNumbers: "",
    roomTypeId: defaultRoomTypeId.value,
    status: "AVAILABLE",
  };
}

function rebuildFloors() {
  const count = Math.max(1, Math.min(100, Math.trunc(Number(floorCount.value) || 1)));
  floorCount.value = count;
  floors.value = Array.from({ length: count }, (_, index) =>
    makeFloorDraft(index + 1),
  );
  formError.value = "";
}

function splitRoomNumbers(value: string) {
  return value
    .split(/[,\s]+/u)
    .map((roomNumber) => roomNumber.trim())
    .filter(Boolean);
}

const quick = ref(true);
const quickFloor = ref("");
const quickNumbers = ref("");
function quickPreview() {
  formError.value = "";
  try {
    const numbers = parseRoomNumbers(quickNumbers.value);
    if (!numbers.length || !quickFloor.value.trim() || !applyRoomTypeId.value)
      throw new Error("층과 객실 번호, 판매 상품을 모두 입력해 주세요.");
    previewRooms.value = numbers.map(roomNumber => ({
      key: nextPreviewKey++, roomNumber, floor: quickFloor.value.trim(),
      roomTypeId: applyRoomTypeId.value, status: "AVAILABLE",
      isPublished: hasActiveRatePlan(applyRoomTypeId.value),
    }));
    step.value = "preview";
  } catch (error) {
    formError.value = toErrorMessage(error);
  }
}
function skipExisting() {
  previewRooms.value = previewRooms.value.filter(room => !existingRoomNumbers.value.has(normalizeRoomNumber(room.roomNumber)));
}
const existingCount = computed(() => previewRooms.value.filter(room => existingRoomNumbers.value.has(normalizeRoomNumber(room.roomNumber))).length);

function floorRoomNumbers(floor: FloorDraft) {
  if (!floor.enabled) return [];
  if (floor.numberMode === "MANUAL") {
    return splitRoomNumbers(floor.manualNumbers);
  }
  const count = Math.max(0, Math.min(200, Math.trunc(Number(floor.roomCount) || 0)));
  const start = Math.max(0, Math.trunc(Number(floor.startNumber) || 0));
  return Array.from({ length: count }, (_, index) => {
    const suffix = String(start + index).padStart(2, "0");
    return `${floor.floor.trim()}${suffix}`;
  });
}

function floorPreviewLabel(floor: FloorDraft) {
  if (!floor.enabled) return "생성 안 함";
  const roomNumbers = floorRoomNumbers(floor);
  if (!roomNumbers.length) return "객실 번호 없음";
  if (roomNumbers.length <= 3) return roomNumbers.join(", ");
  return `${roomNumbers.slice(0, 2).join(", ")} 외 ${roomNumbers.length - 2}개`;
}

function applyToSelectedFloors() {
  const roomCount = Math.max(
    1,
    Math.min(200, Math.trunc(Number(applyRoomCount.value) || 1)),
  );
  const startNumber = Math.max(0, Math.trunc(Number(applyStartNumber.value) || 0));
  applyRoomCount.value = roomCount;
  applyStartNumber.value = startNumber;
  for (const floor of floors.value) {
    if (!floor.selected) continue;
    floor.enabled = true;
    floor.numberMode = "AUTO";
    floor.roomCount = roomCount;
    floor.startNumber = startNumber;
    floor.roomTypeId = applyRoomTypeId.value || defaultRoomTypeId.value;
    floor.status = applyStatus.value;
    floor.selected = false;
  }
}

function createPreview() {
  formError.value = "";
  failedRooms.value = [];
  const generated: PreviewRoom[] = [];

  for (const floor of floors.value) {
    if (!floor.enabled) continue;
    if (!floor.floor.trim()) {
      formError.value = "객실을 생성할 층의 이름을 입력해 주세요.";
      return;
    }
    if (!floor.roomTypeId) {
      formError.value = `${floor.floor}층의 판매 상품을 선택해 주세요.`;
      return;
    }
    const roomNumbers = floorRoomNumbers(floor);
    if (!roomNumbers.length) {
      formError.value = `${floor.floor}층의 객실 번호를 1개 이상 입력해 주세요.`;
      return;
    }
    for (const roomNumber of roomNumbers) {
      generated.push({
        key: nextPreviewKey++,
        floor: floor.floor.trim(),
        roomNumber,
        roomTypeId: floor.roomTypeId,
        status: floor.status,
        isPublished:
          floor.status === "AVAILABLE" && hasActiveRatePlan(floor.roomTypeId),
      });
    }
  }

  if (!generated.length) {
    formError.value = "생성할 층과 객실을 한 개 이상 설정해 주세요.";
    return;
  }
  if (generated.length > 1000) {
    formError.value = "한 번에 생성할 수 있는 객실은 최대 1,000개입니다.";
    return;
  }

  previewRooms.value = generated;
  step.value = "preview";
}

function previewIssue(room: PreviewRoom) {
  const roomNumber = normalizeRoomNumber(room.roomNumber);
  if (!room.floor.trim()) return "층을 입력해 주세요.";
  if (!roomNumber) return "객실 번호를 입력해 주세요.";
  if (!room.roomTypeId) return "판매 상품을 선택해 주세요.";
  if (existingRoomNumbers.value.has(roomNumber)) return "이미 등록된 객실 번호입니다.";
  if ((previewNumberCounts.value.get(roomNumber) ?? 0) > 1) {
    return "미리보기 안에서 중복된 객실 번호입니다.";
  }
  return "";
}

function handleRoomTypeChange(room: PreviewRoom) {
  if (!hasActiveRatePlan(room.roomTypeId)) room.isPublished = false;
}

function handleRoomStatusChange(room: PreviewRoom) {
  if (room.status !== "AVAILABLE") room.isPublished = false;
}

function removePreviewRoom(key: number) {
  previewRooms.value = previewRooms.value.filter((room) => room.key !== key);
}

async function submitRooms() {
  formError.value = "";
  failedRooms.value = [];
  if (!$operatorAdapter) {
    formError.value = "데이터 어댑터를 불러오지 못했습니다.";
    return;
  }
  if (!previewRooms.value.length || invalidPreviewCount.value) {
    formError.value = "오류가 표시된 객실을 먼저 수정해 주세요.";
    return;
  }

  isSubmitting.value = true;
  submitProgress.value = 0;
  const created: OperatorRoom[] = [];
  const failed: FailedRoom[] = [];
  const targets = [...previewRooms.value];
  submitTotal.value = targets.length;

  for (const room of targets) {
    try {
      const createdRoom = await $operatorAdapter.createRoom({
        workspaceSlug: workspaceSlug.value,
        buildingId: props.buildingId,
        room: {
          roomTypeId: room.roomTypeId,
          roomNumber: room.roomNumber.trim(),
          floor: room.floor.trim() || null,
          status: room.status,
          isPublished:
            room.isPublished &&
            room.status === "AVAILABLE" &&
            hasActiveRatePlan(room.roomTypeId),
          floorInformation: null,
        },
      });
      created.push(createdRoom);
    } catch (error) {
      failed.push({ room, message: toErrorMessage(error) });
    } finally {
      submitProgress.value += 1;
    }
  }

  createdCount.value += created.length;
  if (created.length) emit("created", created);
  failedRooms.value = failed;
  previewRooms.value = failed.map(({ room }) => room);
  step.value = failed.length ? "preview" : "complete";
  isSubmitting.value = false;
}

function startAnotherBatch() {
  createdCount.value = 0;
  quickNumbers.value = "";
  quickFloor.value = "";
  previewRooms.value = [];
  returnToFloors();
}

function returnToFloors() {
  formError.value = "";
  failedRooms.value = [];
  step.value = "floors";
}

watch(
  defaultRoomTypeId,
  (roomTypeId) => {
    if (!applyRoomTypeId.value) applyRoomTypeId.value = roomTypeId;
    for (const floor of floors.value) {
      if (!floor.roomTypeId) floor.roomTypeId = roomTypeId;
    }
  },
  { immediate: true },
);

rebuildFloors();
</script>

<template>
  <section class="bulk-creator" aria-labelledby="bulk-room-title">
    <header class="bulk-head">
      <div>
        <p class="eyebrow">Bulk room creation</p>
        <h3 id="bulk-room-title">객실 일괄 생성</h3>
        <span>한 층의 호수를 붙여넣거나 여러 층의 번호를 자동으로 만들 수 있습니다.</span>
      </div>
      <button type="button" class="icon-button" aria-label="일괄 생성 닫기" :disabled="isSubmitting" @click="emit('close')">
        <X :size="17" aria-hidden="true" />
      </button>
    </header>

    <ol class="steps" aria-label="객실 일괄 생성 단계">
      <li :class="{ active: step === 'floors', complete: step !== 'floors' }"><span>1</span>{{ quick ? "호수 입력" : "층별 입력" }}</li>
      <li :class="{ active: step === 'preview', complete: step === 'complete' }"><span>2</span>객실 확인</li>
      <li :class="{ active: step === 'complete' }"><span>3</span>등록 완료</li>
    </ol>

    <template v-if="step === 'floors'">
      <div class="mode-choice">
        <button type="button" :aria-pressed="quick" @click="quick=true; formError=''">호수 붙여넣기</button>
        <button type="button" :aria-pressed="!quick" @click="quick=false; formError=''">여러 층 자동 생성</button>
        <button type="button" @click="emit('addProducts')">새 상품·요금과 함께 등록</button>
      </div>
      <form v-if="quick" class="quick-input" @submit.prevent="quickPreview">
        <label>층<input v-model="quickFloor" maxlength="20" placeholder="예: 3, B1" required /></label>
        <label>판매 상품<select v-model="applyRoomTypeId" required><option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">{{roomType.name}}</option></select></label>
        <label>객실 번호<textarea v-model="quickNumbers" rows="3" placeholder="301~305, 307, 309" required /></label>
        <span>같은 층의 호수를 쉼표, 공백, 줄바꿈으로 구분하세요. 301~305는 5개 객실로 펼쳐집니다.</span>
        <p v-if="formError" class="bulk-error" role="alert">{{formError}}</p>
        <button class="primary" type="submit">객실 미리보기</button>
      </form>
      <template v-else>
      <div class="floor-builder">
        <label><span>지상층 수</span><input v-model.number="floorCount" type="number" min="1" max="100" /></label>
        <button type="button" @click="rebuildFloors"><Layers3 :size="15" aria-hidden="true" />층 목록 만들기</button>
        <span>객실이 없는 층은 ‘객실 생성’을 끄면 됩니다.</span>
      </div>

      <div v-if="selectedFloorCount" class="bulk-apply" role="group" aria-label="선택 층 설정 일괄 적용">
        <strong>선택한 {{ selectedFloorCount }}개 층에 적용</strong>
        <label><span>객실 수</span><input v-model.number="applyRoomCount" type="number" min="1" max="200" /></label>
        <label><span>시작 번호</span><input v-model.number="applyStartNumber" type="number" min="0" max="99" /></label>
        <label><span>판매 상품</span><select v-model="applyRoomTypeId"><option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">{{ roomType.name }}</option></select></label>
        <label><span>상태</span><select v-model="applyStatus"><option value="AVAILABLE">운영 가능</option><option value="OUT_OF_SERVICE">운영 제외</option><option value="RETIRED">사용 종료</option></select></label>
        <button type="button" @click="applyToSelectedFloors">설정 적용</button>
      </div>

      <div class="floor-table-wrap">
        <table class="floor-table">
          <thead><tr><th>선택</th><th>층</th><th>객실 생성</th><th>번호 방식</th><th>객실 번호 설정</th><th>판매 상품</th><th>상태</th><th>생성 결과</th></tr></thead>
          <tbody>
            <tr v-for="floor in floors" :key="floor.key" :class="{ disabled: !floor.enabled }">
              <td><input v-model="floor.selected" type="checkbox" :aria-label="`${floor.floor || '미지정'}층 선택`" /></td>
              <td><input v-model="floor.floor" class="floor-input" maxlength="20" :aria-label="`${floor.floor || '미지정'} 층 이름`" /></td>
              <td><label class="switch-label"><input v-model="floor.enabled" type="checkbox" /><span>{{ floor.enabled ? "생성" : "제외" }}</span></label></td>
              <td><select v-model="floor.numberMode" :disabled="!floor.enabled"><option value="AUTO">자동 생성</option><option value="MANUAL">직접 입력</option></select></td>
              <td>
                <div v-if="floor.numberMode === 'AUTO'" class="number-fields">
                  <label><span>수</span><input v-model.number="floor.roomCount" type="number" min="1" max="200" :disabled="!floor.enabled" /></label>
                  <label><span>시작</span><input v-model.number="floor.startNumber" type="number" min="0" max="99" :disabled="!floor.enabled" /></label>
                </div>
                <input v-else v-model="floor.manualNumbers" :disabled="!floor.enabled" placeholder="301, 302, 305" aria-label="객실 번호 직접 입력" />
              </td>
              <td><select v-model="floor.roomTypeId" :disabled="!floor.enabled"><option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">{{ roomType.name }}</option></select></td>
              <td><select v-model="floor.status" :disabled="!floor.enabled"><option value="AVAILABLE">운영 가능</option><option value="OUT_OF_SERVICE">운영 제외</option><option value="RETIRED">사용 종료</option></select></td>
              <td><span class="floor-result">{{ floorPreviewLabel(floor) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="formError" class="bulk-error" role="alert"><AlertCircle :size="15" aria-hidden="true" />{{ formError }}</p>
      <footer class="bulk-actions">
        <span>{{ enabledFloorCount }}개 층을 설정했습니다.</span>
        <div><button type="button" @click="emit('close')">취소</button><button type="button" class="primary" @click="createPreview">객실 미리보기</button></div>
      </footer>
      </template>
    </template>

    <template v-else-if="step === 'preview'">
      <div class="api-notice">
        <AlertCircle :size="17" aria-hidden="true" />
        <span>호수와 판매 노출 여부를 확인하세요. 등록 중 오류가 발생하면 실패한 객실만 다시 시도할 수 있습니다.</span>
      </div>

      <div class="preview-summary">
        <div><strong>{{ previewRooms.length }}개</strong><span>등록 대기 객실</span></div>
        <div><strong>{{ invalidPreviewCount }}개</strong><span>확인 필요</span></div>
        <div v-if="createdCount"><strong>{{ createdCount }}개</strong><span>이번 작업에서 등록 완료</span></div>
      </div>

      <div v-if="failedRooms.length" class="failed-list" role="alert">
        <strong>{{ failedRooms.length }}개 객실 등록에 실패했습니다.</strong>
        <span v-for="failed in failedRooms.slice(0, 5)" :key="failed.room.key">{{ failed.room.roomNumber }}: {{ failed.message }}</span>
      </div>

      <button v-if="existingCount" type="button" :disabled="isSubmitting" @click="skipExisting">이미 등록된 객실 {{ existingCount }}개 제외</button>
      <fieldset :disabled="isSubmitting" class="preview-table-wrap">
        <table class="preview-table">
          <thead><tr><th>층</th><th>객실 번호</th><th>판매 상품</th><th>상태</th><th>판매 노출</th><th>확인</th><th><span class="sr-only">삭제</span></th></tr></thead>
          <tbody>
            <tr v-for="room in previewRooms" :key="room.key" :class="{ invalid: previewIssue(room) }">
              <td data-field="층"><input v-model="room.floor" maxlength="20" aria-label="층" /></td>
              <td data-field="객실 번호"><input v-model="room.roomNumber" maxlength="80" aria-label="객실 번호" /></td>
              <td data-field="판매 상품"><select v-model="room.roomTypeId" aria-label="판매 상품" @change="handleRoomTypeChange(room)"><option v-for="roomType in roomTypes" :key="roomType.id" :value="roomType.id">{{ roomType.name }}</option></select></td>
              <td data-field="상태"><select v-model="room.status" aria-label="상태" @change="handleRoomStatusChange(room)"><option value="AVAILABLE">운영 가능</option><option value="OUT_OF_SERVICE">운영 제외</option><option value="RETIRED">사용 종료</option></select></td>
              <td data-field="판매 노출"><label class="publish-check"><input v-model="room.isPublished" type="checkbox" :disabled="room.status !== 'AVAILABLE' || !hasActiveRatePlan(room.roomTypeId)" /><span>{{ room.isPublished ? "노출" : "중지" }}</span></label></td>
              <td data-field="확인"><span v-if="previewIssue(room)" class="row-error">{{ previewIssue(room) }}</span><span v-else class="row-valid"><CheckCircle2 :size="14" aria-hidden="true" />정상</span></td>
              <td data-field="제외"><button type="button" class="remove-button" :aria-label="`${room.roomNumber} 객실 제외`" @click="removePreviewRoom(room.key)"><Trash2 :size="14" aria-hidden="true" /></button></td>
            </tr>
          </tbody>
        </table>
      </fieldset>

      <p v-if="formError" class="bulk-error" role="alert"><AlertCircle :size="15" aria-hidden="true" />{{ formError }}</p>
      <div v-if="isSubmitting" class="submit-progress" role="status"><LoaderCircle class="spin" :size="17" aria-hidden="true" /><span>{{ submitProgress }}/{{ submitTotal }} 객실을 처리하고 있습니다.</span></div>
      <footer class="bulk-actions">
        <button type="button" :disabled="isSubmitting" @click="returnToFloors"><ArrowLeft :size="14" aria-hidden="true" />층별 입력으로 돌아가기</button>
        <button type="button" class="primary" :disabled="isSubmitting || !previewRooms.length || invalidPreviewCount > 0" @click="submitRooms">{{ isSubmitting ? "등록 중" : `${previewRooms.length}개 객실 일괄 등록` }}</button>
      </footer>
    </template>

    <section v-else class="complete-panel" role="status">
      <CheckCircle2 :size="26" aria-hidden="true" />
      <div><strong>객실 {{ createdCount }}개를 등록했습니다.</strong><span>실제 객실 재고 목록에 생성 결과를 반영했습니다.</span></div>
      <button type="button" class="primary" @click="startAnotherBatch">다른 객실 계속 등록</button>
      <button type="button" @click="emit('close')">재고 목록 확인</button>
    </section>
  </section>
</template>

<style scoped>
.bulk-creator { display: grid; gap: 15px; padding: 16px; border: 1px solid var(--admin-border-strong); border-radius: var(--admin-radius-card); background: var(--admin-surface-soft); }
.bulk-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.bulk-head h3,
.bulk-head p { margin: 0; }
.bulk-head h3 { color: var(--admin-ink); font-size: 17px; }
.bulk-head > div > span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 10px; }
.eyebrow { margin-bottom: 5px !important; color: var(--admin-primary); font-size: 9px; font-weight: 800; text-transform: uppercase; }
button { display: inline-flex; min-height: 36px; box-sizing: border-box; align-items: center; justify-content: center; gap: 6px; padding: 0 11px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 10px; font-weight: 750; cursor: pointer; }
button:disabled { cursor: wait; opacity: .55; }
.icon-button,
.remove-button { width: 36px; padding: 0; }
.remove-button { color: #9b4136; }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: 0; padding: 0; list-style: none; }
.steps li { display: flex; min-height: 34px; align-items: center; gap: 7px; padding: 0 10px; border-radius: var(--admin-radius-control); color: var(--admin-muted); background: #e7ecea; font-size: 10px; font-weight: 700; }
.steps li span { display: grid; width: 20px; height: 20px; place-items: center; border-radius: 50%; background: #d7dfdc; font-size: 9px; }
.steps li.active { color: #fff; background: var(--admin-primary); }
.steps li.active span { color: var(--admin-primary); background: #fff; }
.steps li.complete { color: var(--admin-primary); background: #e1f0ea; }
.floor-builder { display: flex; align-items: flex-end; gap: 8px; padding: 12px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.floor-builder label { display: grid; gap: 5px; }
.floor-builder label span,
.bulk-apply label span,
.number-fields label span { color: var(--admin-muted); font-size: 9px; font-weight: 700; }
.floor-builder input { width: 120px; }
.floor-builder > span { margin-left: auto; color: var(--admin-muted); font-size: 9px; }
.bulk-apply { display: flex; align-items: flex-end; gap: 7px; padding: 12px; border: 1px solid #b9d7cb; border-radius: var(--admin-radius-control); background: #eef7f3; }
.bulk-apply strong { align-self: center; margin-right: auto; color: var(--admin-primary); font-size: 11px; }
.bulk-apply label { display: grid; gap: 5px; }
.bulk-apply input { width: 80px; }
.bulk-apply select { min-width: 120px; }
.bulk-apply > button,
.primary { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
input,
select { min-height: 36px; box-sizing: border-box; padding: 0 8px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); outline: 0; color: var(--admin-ink); background: #fff; font: inherit; font-size: 10px; }
input:focus,
select:focus { border-color: var(--admin-primary); box-shadow: 0 0 0 3px rgb(23 107 91 / 10%); }
.floor-table-wrap,
.preview-table-wrap { max-height: 480px; overflow: auto; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
table { width: 100%; border-collapse: collapse; font-size: 10px; }
th,
td { padding: 8px; border-bottom: 1px solid var(--admin-border); text-align: left; white-space: nowrap; }
th { position: sticky; z-index: 1; top: 0; color: var(--admin-muted); background: var(--admin-surface-soft); font-size: 9px; }
td input[type="checkbox"] { width: 15px; min-height: 15px; accent-color: var(--admin-primary); }
tr.disabled { opacity: .52; }
.floor-input { width: 62px; }
.switch-label,
.publish-check { display: inline-flex; align-items: center; gap: 5px; }
.number-fields { display: flex; gap: 5px; }
.number-fields label { display: grid; gap: 4px; }
.number-fields input { width: 62px; }
.floor-result { color: var(--admin-muted); font-size: 9px; }
.bulk-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.bulk-actions > span { color: var(--admin-muted); font-size: 10px; }
.bulk-actions > div { display: flex; gap: 7px; }
.bulk-error,
.api-notice { display: flex; align-items: flex-start; gap: 7px; margin: 0; padding: 10px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 10px; line-height: 1.5; }
.api-notice { border-color: #ead7ad; color: #755d28; background: #fff9e8; }
.preview-summary { display: flex; gap: 8px; }
.preview-summary > div { display: grid; min-width: 120px; gap: 3px; padding: 10px 12px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.preview-summary strong { color: var(--admin-ink); font-size: 15px; }
.preview-summary span { color: var(--admin-muted); font-size: 9px; }
.preview-table input { min-width: 85px; }
.preview-table select { min-width: 110px; }
.preview-table tr.invalid { background: #fff8f6; }
.row-error { display: block; max-width: 180px; color: #a33d32; white-space: normal; }
.row-valid { display: inline-flex; align-items: center; gap: 4px; color: var(--admin-primary); }
.failed-list { display: grid; gap: 4px; padding: 11px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 9px; }
.failed-list strong { font-size: 10px; }
.submit-progress { display: flex; align-items: center; gap: 7px; color: var(--admin-primary); font-size: 10px; }
.complete-panel { display: flex; min-height: 110px; align-items: center; gap: 12px; color: var(--admin-primary); }
.complete-panel div { display: grid; flex: 1; gap: 4px; }
.complete-panel strong { color: var(--admin-ink); font-size: 13px; }
.complete-panel span { color: var(--admin-muted); font-size: 10px; }
.complete-panel button { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.spin { animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 900px) {
  .floor-builder,
  .bulk-apply,
  .bulk-actions { align-items: stretch; flex-direction: column; }
  .floor-builder > span { margin-left: 0; }
  .bulk-apply strong { margin-right: 0; }
  .bulk-actions > div { display: grid; grid-template-columns: 1fr 1fr; }
  .preview-summary { display: grid; grid-template-columns: repeat(2, 1fr); }
}
.mode-choice {display:flex;gap:8px;flex-wrap:wrap}
.mode-choice [aria-pressed=true] {background:var(--admin-primary);color:white}
.quick-input {display:grid; gap:14px; grid-template-columns:1fr 2fr}
.quick-input > :nth-child(n+3) {grid-column:1/-1}
.quick-input label {display:grid;gap:6px;min-width:0;font-size:14px}
.quick-input textarea {font:inherit;padding:10px;border:1px solid var(--admin-border);border-radius:8px;resize:vertical;min-width:0}
.quick-input span {font-size:13px;color:var(--admin-muted)}
fieldset.preview-table-wrap {margin:0;padding:0;min-width:0}

.quick-input input, .quick-input select, .quick-input textarea {width:100%; min-width:0; box-sizing:border-box; font-size:14px;}
.bulk-creator {min-width:0}
.bulk-creator button {font-size:12px;min-height:40px}
@media(max-width:760px) {
  .bulk-creator {padding:12px}
  .preview-table, .preview-table tbody {display:block}
  .preview-table thead {position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
  .preview-table tr {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:12px;gap:10px;border-bottom:1px solid var(--admin-border)}
  .preview-table td {padding:0;white-space:normal;border:0;overflow-wrap:anywhere}
  .preview-table td:not(:last-child)::before {content:attr(data-field);display:block;font-size:12px;margin-bottom:4px;color:var(--admin-muted)}
  .preview-table td:nth-child(3) {grid-column:1/-1}
  .preview-table td:last-child {grid-column:2;display:flex;justify-content:flex-end;align-items:center}
  .preview-table td input:not([type=checkbox]), .preview-table td select {min-width:0;width:100%;box-sizing:border-box;font-size:13px}
  .preview-table td input[type=checkbox] {min-width:16px}
}
</style>
