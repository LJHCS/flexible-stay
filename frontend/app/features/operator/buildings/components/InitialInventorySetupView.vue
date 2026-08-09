<script setup lang="ts">
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  DoorOpen,
  Plus,
  Save,
  Trash2,
  WandSparkles,
} from "@lucide/vue";
import type {
  CreateInitialInventoryResult,
  OperatorPropertyAdapter,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

type SaveState = "idle" | "saving" | "saved";

interface RoomTypeDraft {
  id: string;
  name: string;
  capacity: number;
  area: number | null;
  baseDailyRent: number | null;
  floor: string;
  firstRoomNumber: string;
  roomCount: number;
  roomNumbersText: string;
  isPublished: boolean;
}

let nextDraftId = 1;

const createRoomTypeDraft = (): RoomTypeDraft => ({
  id: `room-type-draft-${nextDraftId++}`,
  name: "",
  capacity: 1,
  area: null,
  baseDailyRent: null,
  floor: "",
  firstRoomNumber: "",
  roomCount: 1,
  roomNumbersText: "",
  isPublished: true,
});

const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

const buildingForm = reactive({
  region: "",
  name: "",
  address: "",
  timezone: "Asia/Seoul",
});
const roomTypeDrafts = ref<RoomTypeDraft[]>([createRoomTypeDraft()]);
const saveState = ref<SaveState>("idle");
const errorMessage = ref("");
const createdResult = ref<CreateInitialInventoryResult | null>(null);

const splitRoomNumbers = (value: string) =>
  value
    .split(/[,\s]+/u)
    .map((roomNumber) => roomNumber.trim())
    .filter(Boolean);

const roomNumbersForDraft = (draft: RoomTypeDraft) =>
  [...new Set(splitRoomNumbers(draft.roomNumbersText))];

const totalRoomCount = computed(() =>
  roomTypeDrafts.value.reduce(
    (sum, draft) => sum + roomNumbersForDraft(draft).length,
    0,
  ),
);

const formattedTotalDailyRent = computed(() => {
  const total = roomTypeDrafts.value.reduce(
    (sum, draft) =>
      sum +
      roomNumbersForDraft(draft).length * Number(draft.baseDailyRent ?? 0),
    0,
  );
  return new Intl.NumberFormat("ko-KR").format(total);
});

const duplicateRoomNumbers = computed(() => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const draft of roomTypeDrafts.value) {
    for (const roomNumber of roomNumbersForDraft(draft)) {
      const key = `${draft.floor.trim()}:${roomNumber}`;
      if (seen.has(key)) duplicates.add(roomNumber);
      seen.add(key);
    }
  }
  return [...duplicates].sort((a, b) =>
    a.localeCompare(b, "ko", { numeric: true }),
  );
});

const validationError = computed(() => {
  if (!buildingForm.region.trim()) return "지역을 입력해 주세요.";
  if (!buildingForm.name.trim()) return "지점명을 입력해 주세요.";
  if (!buildingForm.address.trim()) return "주소를 입력해 주세요.";
  if (!roomTypeDrafts.value.length) return "객실 타입을 1개 이상 등록해 주세요.";

  for (const [index, draft] of roomTypeDrafts.value.entries()) {
    const label = `${index + 1}번째 객실 타입`;
    if (!draft.name.trim()) return `${label} 이름을 입력해 주세요.`;
    if (draft.capacity < 1) return `${label}의 최대 인원은 1명 이상이어야 합니다.`;
    if (
      draft.baseDailyRent === null ||
      !Number.isFinite(Number(draft.baseDailyRent)) ||
      Number(draft.baseDailyRent) < 0
    ) {
      return `${label}의 1박 기준가를 입력해 주세요.`;
    }
    if (roomNumbersForDraft(draft).length < 1) {
      return `${label}에 객실 번호를 1개 이상 입력해 주세요.`;
    }
  }

  if (duplicateRoomNumbers.value.length) {
    return `중복 객실 번호가 있습니다: ${duplicateRoomNumbers.value.join(", ")}`;
  }
  return "";
});

function addRoomType() {
  roomTypeDrafts.value = [...roomTypeDrafts.value, createRoomTypeDraft()];
}

function removeRoomType(id: string) {
  if (roomTypeDrafts.value.length === 1) return;
  roomTypeDrafts.value = roomTypeDrafts.value.filter((draft) => draft.id !== id);
}

function generateRoomNumbers(draft: RoomTypeDraft) {
  const start = Number(draft.firstRoomNumber);
  const count = Math.max(1, Math.min(200, Math.trunc(Number(draft.roomCount) || 1)));
  draft.roomCount = count;
  if (!Number.isInteger(start) || start < 0) return;

  draft.roomNumbersText = Array.from({ length: count }, (_, index) =>
    String(start + index),
  ).join(", ");
}

function clearResult() {
  createdResult.value = null;
  saveState.value = "idle";
}

function toErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "초기 등록 저장 중 오류가 발생했습니다.";
}

async function submitSetup() {
  errorMessage.value = "";
  const error = validationError.value;
  if (error) {
    errorMessage.value = error;
    return;
  }
  if (!$operatorAdapter) {
    errorMessage.value = "데이터 어댑터를 불러오지 못했습니다.";
    return;
  }

  saveState.value = "saving";
  try {
    createdResult.value = await $operatorAdapter.createInitialInventory({
      workspaceSlug: workspaceSlug.value,
      building: {
        name: buildingForm.name.trim(),
        region: buildingForm.region.trim(),
        address: buildingForm.address.trim(),
        timezone: buildingForm.timezone,
      },
      roomTypes: roomTypeDrafts.value.map((draft) => ({
        name: draft.name.trim(),
        capacity: Number(draft.capacity),
        area: draft.area === null ? null : Number(draft.area),
        baseDailyRent:
          draft.baseDailyRent === null ? null : Number(draft.baseDailyRent),
        rooms: roomNumbersForDraft(draft).map((roomNumber) => ({
          roomNumber,
          floor: draft.floor.trim(),
          isPublished: draft.isPublished,
        })),
      })),
    });
    saveState.value = "saved";
  } catch (error) {
    saveState.value = "idle";
    errorMessage.value = toErrorMessage(error);
  }
}
</script>

<template>
  <div class="setup-page">
    <header class="page-header">
      <div>
        <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)" class="back-link">
          지점 관리로 돌아가기
        </NuxtLink>
        <p class="eyebrow">Initial setup</p>
        <h1>숙소 초기 등록</h1>
        <p>지역, 객실 타입, 객실 번호를 운영 재고로 등록합니다.</p>
      </div>
      <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)" class="secondary-action">
        지점 목록
      </NuxtLink>
    </header>

    <section v-if="createdResult" class="result-panel" role="status">
      <CheckCircle2 :size="20" aria-hidden="true" />
      <div>
        <strong>{{ createdResult.building.name }} 등록 완료</strong>
        <span>
          객실 타입 {{ createdResult.roomTypeCount }}개,
          객실 {{ createdResult.roomCount }}개가 등록됐습니다.
        </span>
      </div>
      <div class="result-actions">
        <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">목록 보기</NuxtLink>
        <button type="button" @click="clearResult">계속 수정</button>
      </div>
    </section>

    <section class="summary-grid" aria-label="등록 요약">
      <article>
        <span>지역</span>
        <strong>{{ buildingForm.region || "미입력" }}</strong>
      </article>
      <article>
        <span>객실 타입</span>
        <strong>{{ roomTypeDrafts.length }}개</strong>
      </article>
      <article>
        <span>객실 수</span>
        <strong>{{ totalRoomCount }}개</strong>
      </article>
      <article>
        <span>1일 총 기준가</span>
        <strong>{{ formattedTotalDailyRent }}원</strong>
      </article>
    </section>

    <form class="setup-form" @submit.prevent="submitSetup">
      <section class="form-panel">
        <header class="panel-header">
          <Building2 :size="19" aria-hidden="true" />
          <div>
            <h2>지점 정보</h2>
            <p>운영 재고가 소속될 지역과 주소입니다.</p>
          </div>
        </header>

        <div class="field-grid">
          <label>
            <span>지역</span>
            <input
              v-model="buildingForm.region"
              required
              maxlength="80"
              placeholder="예: 서울 성동구 성수동"
            />
          </label>
          <label>
            <span>지점명</span>
            <input
              v-model="buildingForm.name"
              required
              maxlength="80"
              placeholder="예: 진성빌딩"
            />
          </label>
          <label class="full">
            <span>주소</span>
            <input
              v-model="buildingForm.address"
              required
              maxlength="160"
              placeholder="도로명 주소"
            />
          </label>
          <label>
            <span>시간대</span>
            <select v-model="buildingForm.timezone">
              <option value="Asia/Seoul">Asia/Seoul</option>
              <option value="UTC">UTC</option>
            </select>
          </label>
        </div>
      </section>

      <section class="form-panel">
        <header class="panel-header panel-header--spread">
          <div class="panel-title">
            <DoorOpen :size="19" aria-hidden="true" />
            <div>
              <h2>객실 타입과 번호</h2>
              <p>같은 타입으로 판매할 객실 번호를 묶어서 등록합니다.</p>
            </div>
          </div>
          <button type="button" class="icon-text-button" @click="addRoomType">
            <Plus :size="16" aria-hidden="true" />
            타입 추가
          </button>
        </header>

        <article
          v-for="(roomType, index) in roomTypeDrafts"
          :key="roomType.id"
          class="room-type-panel"
        >
          <header class="room-type-header">
            <strong>객실 타입 {{ index + 1 }}</strong>
            <button
              type="button"
              :disabled="roomTypeDrafts.length === 1"
              aria-label="객실 타입 삭제"
              title="객실 타입 삭제"
              @click="removeRoomType(roomType.id)"
            >
              <Trash2 :size="15" aria-hidden="true" />
            </button>
          </header>

          <div class="field-grid">
            <label class="full">
              <span>객실 타입명</span>
              <input
                v-model="roomType.name"
                required
                maxlength="60"
                placeholder="예: 스탠다드 스튜디오"
              />
            </label>
            <label>
              <span>최대 인원</span>
              <input v-model.number="roomType.capacity" type="number" min="1" max="20" />
            </label>
            <label>
              <span>전용 면적 (㎡)</span>
              <input v-model.number="roomType.area" type="number" min="0" step="0.1" />
            </label>
            <label>
              <span>1박 기준가</span>
              <input
                v-model.number="roomType.baseDailyRent"
                type="number"
                min="0"
                step="1000"
                required
              />
              <small>0원을 포함해 반드시 RatePlan을 생성합니다. 판매 전 실제 금액을 확인하세요.</small>
            </label>
            <label>
              <span>층</span>
              <input v-model="roomType.floor" maxlength="20" placeholder="예: 4" />
            </label>
          </div>

          <div class="generator-row">
            <label>
              <span>시작 호수</span>
              <input v-model="roomType.firstRoomNumber" inputmode="numeric" placeholder="401" />
            </label>
            <label>
              <span>객실 수</span>
              <input v-model.number="roomType.roomCount" type="number" min="1" max="200" />
            </label>
            <button type="button" @click="generateRoomNumbers(roomType)">
              <WandSparkles :size="15" aria-hidden="true" />
              번호 생성
            </button>
          </div>

          <label class="room-number-field">
            <span>
              객실 번호
              <small>{{ roomNumbersForDraft(roomType).length }}개</small>
            </span>
            <textarea
              v-model="roomType.roomNumbersText"
              rows="3"
              required
              placeholder="401, 402, 403"
            />
          </label>

          <div class="room-preview" aria-label="객실 번호 미리보기">
            <span
              v-for="roomNumber in roomNumbersForDraft(roomType).slice(0, 12)"
              :key="roomNumber"
            >
              {{ roomNumber }}호
            </span>
            <span v-if="roomNumbersForDraft(roomType).length > 12" class="more-chip">
              +{{ roomNumbersForDraft(roomType).length - 12 }}
            </span>
          </div>
        </article>
      </section>

      <p v-if="errorMessage" class="error-message" role="alert">
        <AlertCircle :size="16" aria-hidden="true" />
        {{ errorMessage }}
      </p>

      <footer class="submit-bar">
        <span>저장 후 객실 운영과 예약 가능 재고에 바로 포함됩니다.</span>
        <button type="submit" :disabled="saveState === 'saving'">
          <Save :size="16" aria-hidden="true" />
          {{ saveState === "saving" ? "저장 중" : "초기 등록 저장" }}
        </button>
      </footer>
    </form>
  </div>
</template>

<style scoped>
.setup-page {
  display: grid;
  gap: 20px;
  max-width: 1120px;
  color: var(--admin-charcoal);
}

.page-header,
.result-panel,
.submit-bar,
.panel-header,
.panel-header--spread,
.panel-title,
.room-type-header,
.generator-row,
.result-actions {
  display: flex;
  align-items: center;
}

.page-header {
  justify-content: space-between;
  gap: 18px;
}

.back-link {
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 700;
  text-decoration: none;
}

.eyebrow {
  margin: 10px 0 6px;
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0;
  text-transform: uppercase;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  color: var(--admin-ink);
  font-size: 32px;
  font-weight: 720;
  letter-spacing: 0;
}

.page-header p:last-child,
.panel-header p {
  margin-top: 6px;
  color: var(--admin-muted);
  font-size: 12px;
}

.secondary-action,
.result-actions a,
.result-actions button,
.icon-text-button,
.generator-row button,
.submit-bar button {
  display: inline-flex;
  min-height: 40px;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border-radius: var(--admin-radius-control);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.secondary-action,
.result-actions button,
.icon-text-button,
.generator-row button {
  padding: 0 12px;
  border: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
}

.secondary-action:hover,
.result-actions button:hover,
.icon-text-button:hover,
.generator-row button:hover {
  border-color: var(--admin-border-strong);
  background: var(--admin-surface-soft);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.summary-grid article {
  display: grid;
  gap: 6px;
  padding: 14px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.summary-grid span {
  color: var(--admin-muted);
  font-size: 10px;
}

.summary-grid strong {
  overflow: hidden;
  color: var(--admin-ink);
  font-size: 18px;
  font-weight: 720;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-panel {
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border: 1px solid #b9d7cb;
  border-radius: var(--admin-radius-control);
  color: #24584e;
  background: #eef7f3;
}

.result-panel > svg {
  flex: 0 0 auto;
}

.result-panel div:first-of-type {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 3px;
}

.result-panel strong,
.result-panel span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-panel span {
  font-size: 11px;
}

.result-actions {
  flex: 0 0 auto;
  gap: 7px;
}

.result-actions a,
.submit-bar button {
  padding: 0 14px;
  border: 1px solid var(--admin-primary);
  color: #fff;
  background: var(--admin-primary);
}

.result-actions a:hover,
.submit-bar button:hover {
  background: var(--admin-primary-hover);
}

.setup-form {
  display: grid;
  gap: 14px;
}

.form-panel,
.room-type-panel {
  display: grid;
  gap: 18px;
  padding: 18px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.panel-header {
  gap: 10px;
}

.panel-header > svg,
.panel-title > svg {
  flex: 0 0 auto;
  color: var(--admin-primary);
}

.panel-header--spread {
  justify-content: space-between;
  gap: 16px;
}

.panel-title {
  min-width: 0;
  gap: 10px;
}

h2 {
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

label {
  display: grid;
  min-width: 0;
  gap: 7px;
}

label.full {
  grid-column: 1 / -1;
}

label span,
.room-number-field > span {
  color: var(--admin-charcoal);
  font-size: 11px;
  font-weight: 700;
}

input,
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #d7dedb;
  border-radius: var(--admin-radius-control);
  outline: 0;
  background: #fff;
  color: var(--admin-ink);
  font: inherit;
  font-size: 13px;
}

input,
select {
  min-height: 42px;
  padding: 0 11px;
}

textarea {
  min-height: 86px;
  resize: vertical;
  padding: 11px;
  line-height: 1.5;
}

input:focus,
select:focus,
textarea:focus {
  border-color: var(--admin-primary);
  box-shadow: 0 0 0 3px rgb(23 107 91 / 12%);
}

.room-type-panel {
  background: #fbfcfb;
}

.room-type-header {
  justify-content: space-between;
  gap: 10px;
}

.room-type-header strong {
  color: var(--admin-ink);
  font-size: 13px;
}

.room-type-header button {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  color: var(--admin-muted);
  background: var(--admin-canvas);
}

.room-type-header button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.generator-row {
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.generator-row label {
  width: 130px;
}

.generator-row button {
  align-self: end;
}

.room-number-field > span {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.room-number-field small {
  color: var(--admin-primary);
  font-size: 10px;
}

.room-preview {
  display: flex;
  min-height: 34px;
  flex-wrap: wrap;
  gap: 6px;
}

.room-preview span {
  display: inline-flex;
  min-height: 26px;
  align-items: center;
  padding: 0 8px;
  border: 1px solid var(--admin-border);
  border-radius: 9999px;
  color: #52615c;
  background: var(--admin-canvas);
  font-size: 10px;
  font-weight: 650;
}

.room-preview .more-chip {
  color: var(--admin-primary);
  background: #e7f4ef;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 13px;
  border: 1px solid #f0c8bf;
  border-radius: var(--admin-radius-control);
  color: #96372d;
  background: #fff1ef;
  font-size: 12px;
}

.error-message svg {
  flex: 0 0 auto;
}

.submit-bar {
  justify-content: space-between;
  gap: 16px;
  padding: 14px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.submit-bar span {
  color: var(--admin-muted);
  font-size: 11px;
}

.submit-bar button:disabled {
  cursor: progress;
  opacity: 0.65;
}

@media (max-width: 860px) {
  .page-header,
  .panel-header--spread,
  .submit-bar,
  .result-panel {
    align-items: flex-start;
    flex-direction: column;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  label.full {
    grid-column: auto;
  }

  .result-actions,
  .secondary-action,
  .submit-bar button {
    width: 100%;
  }
}

@media (max-width: 520px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }

  .generator-row {
    align-items: stretch;
    flex-direction: column;
  }

  .generator-row label,
  .generator-row button {
    width: 100%;
  }
}
</style>
