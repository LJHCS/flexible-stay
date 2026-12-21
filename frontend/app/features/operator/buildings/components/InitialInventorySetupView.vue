<script setup lang="ts">
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  DoorOpen,
  Plus,
  Trash2,
  WandSparkles,
} from "@lucide/vue";
import type {
  CreateInitialInventoryResult,
  OperatorJsonList,
  OperatorJsonObject,
  OperatorPropertyAdapter,
  OperatorPropertyStatus,
  OperatorStayRuleDraft,
  OperatorStructuredValue,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import StayRuleEditor from "~/features/operator/room-types/components/StayRuleEditor.vue";
import { operatorRoutes } from "~/routes/operator-routes";

import { normalizeRoomNumber, parseRoomNumbers } from "../room-numbers";

const props = defineProps<{
  existing?: { id: string; name: string };
  takenNumbers?: string[];
}>();
const emit = defineEmits<{
  close: [];
  added: [count: number];
}>();

type SaveState = "idle" | "saving" | "saved";
type RegistrationMode = "building-only" | "with-inventory";

interface RoomTypeDraft {
  id: string;
  name: string;
  capacity: number;
  parking: string;
  direction: string;
  area: number | null;
  furnitureJson: string;
  facilityJson: string;
  floorPlanJson: string;
  roomInfoJson: string;
  ratePlanName: string;
  baseDailyRent: number | null;
  defaultDeposit: number;
  defaultCleaningFee: number;
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  ratePlanStatus: string;
  validFrom: string;
  validTo: string;
  stayRules: OperatorStayRuleDraft[];
  floor: string;
  roomStatus: string;
  floorInformationJson: string;
  firstRoomNumber: string;
  roomCount: number;
  roomNumbersText: string;
  isPublished: boolean;
}

const { workspaceSlug } = useOperatorWorkspaceRoute();
const { defaults: policyDefaults, warning: policyWarning } = useRatePlanDefaults(workspaceSlug, (): RoomTypeDraft[] => roomTypeDrafts.value);
let nextDraftId = 1;

const createRoomTypeDraft = (): RoomTypeDraft => ({
  id: `room-type-draft-${nextDraftId++}`,
  name: "",
  capacity: 1,
  parking: "",
  direction: "",
  area: null,
  furnitureJson: "",
  facilityJson: "",
  floorPlanJson: "",
  roomInfoJson: "",
  ratePlanName: "기본 일 요금",
  baseDailyRent: null,
  defaultDeposit: 0,
  defaultCleaningFee: 0,
  defaultCheckInTime: policyDefaults.value.checkInTime,
  defaultCheckOutTime: policyDefaults.value.checkOutTime,
  ratePlanStatus: "ACTIVE",
  validFrom: "",
  validTo: "",
  stayRules: [],
  floor: "",
  roomStatus: "AVAILABLE",
  floorInformationJson: "",
  firstRoomNumber: "",
  roomCount: 1,
  roomNumbersText: "",
  isPublished: true,
});


const route = useRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};
const { upsertProperty, selectProperty } = useOperatorPropertyScope();

const isFirstProperty = computed(() => route.query.source === "first");
const backRoute = computed(() =>
  isFirstProperty.value
    ? operatorRoutes.dashboard(workspaceSlug.value)
    : operatorRoutes.buildings(workspaceSlug.value),
);

const buildingForm = reactive({
  region: "",
  name: "",
  address: "",
  timezone: "Asia/Seoul",
  overview: "",
  overviewImage: "",
  locationJson: "",
  infraJson: "",
  spotsJson: "",
  status: "DRAFT" as OperatorPropertyStatus,
  accommodationPolicyJson: "",
  precautions: "",
});
const registrationMode = ref<RegistrationMode>(props.existing ? "with-inventory" : "building-only");
const roomTypeDrafts = ref<RoomTypeDraft[]>([createRoomTypeDraft()]);
const saveState = ref<SaveState>("idle");
const errorMessage = ref("");
const createdResult = ref<CreateInitialInventoryResult | null>(null);

const splitRoomNumbers = (value: string) =>
  value
    .split(/[,\s]+/u)
    .map((roomNumber) => roomNumber.trim())
    .filter(Boolean);

function roomNumbersForDraft(draft: RoomTypeDraft) {
  if (!props.existing) return [...new Set(splitRoomNumbers(draft.roomNumbersText))];
  try {
    return parseRoomNumbers(draft.roomNumbersText);
  } catch {
    return [];
  }
}

function parseJsonObject(label: string, value: string): OperatorJsonObject | null {
  if (!value.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`${label}은 올바른 JSON이어야 합니다.`);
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
    throw new Error(`${label}은 올바른 JSON이어야 합니다.`);
  }
  if (
    !Array.isArray(parsed) ||
    parsed.some((item) => !item || typeof item !== "object" || Array.isArray(item))
  ) {
    throw new Error(`${label}은 JSON 객체 배열 형식이어야 합니다.`);
  }
  return parsed as OperatorJsonList;
}

function parseStructuredValue(
  label: string,
  value: string,
): OperatorStructuredValue | null {
  if (!value.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`${label}은 올바른 JSON이어야 합니다.`);
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error(`${label}은 JSON 객체 또는 객체 배열 형식이어야 합니다.`);
  }
  if (
    Array.isArray(parsed) &&
    parsed.some((item) => !item || typeof item !== "object" || Array.isArray(item))
  ) {
    throw new Error(`${label} 배열의 각 항목은 JSON 객체여야 합니다.`);
  }
  return parsed as OperatorStructuredValue;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stayRuleValidationError(
  rules: OperatorStayRuleDraft[],
  prefix: string,
): string {
  for (const [index, rule] of rules.entries()) {
    const label = `${prefix} 체류 규칙 ${index + 1}`;
    if (!rule.name.trim()) return `${label}의 이름을 입력해 주세요.`;
    if (!Number.isInteger(Number(rule.minStayDays)) || Number(rule.minStayDays) < 1) {
      return `${label}의 최소 숙박일은 1일 이상의 정수여야 합니다.`;
    }
    if (
      !Number.isFinite(Number(rule.discountRate)) ||
      Number(rule.discountRate) < 0 ||
      Number(rule.discountRate) > 100
    ) {
      return `${label}의 할인율은 0% 이상 100% 이하여야 합니다.`;
    }
    const overrides: Array<[string, unknown]> = [
      ["보증금", rule.depositOverride],
      ["청소비", rule.cleaningFeeOverride],
    ];
    for (const [field, value] of overrides) {
      const parsed = toNullableNumber(value);
      if (value !== null && value !== "" && (parsed === null || parsed < 0)) {
        return `${label}의 ${field} override는 0 이상이어야 합니다.`;
      }
    }
  }
  return "";
}

function normalizeStayRules(rules: OperatorStayRuleDraft[]): OperatorStayRuleDraft[] {
  return rules.map((rule) => ({
    name: rule.name.trim(),
    minStayDays: Number(rule.minStayDays),
    discountRate: Number(rule.discountRate),
    depositOverride: toNullableNumber(rule.depositOverride),
    cleaningFeeOverride: toNullableNumber(rule.cleaningFeeOverride),
    checkInTimeOverride: null,
    checkOutTimeOverride: null,
    status: "ACTIVE",
  }));
}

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

const totalStayRuleCount = computed(() =>
  roomTypeDrafts.value.reduce((sum, draft) => sum + draft.stayRules.length, 0),
);

const duplicateRoomNumbers = computed(() => {
  const seen = new Set((props.takenNumbers ?? []).map(normalizeRoomNumber));
  const duplicates = new Set<string>();
  for (const draft of roomTypeDrafts.value) {
    for (const roomNumber of roomNumbersForDraft(draft)) {
      const key = props.existing ? normalizeRoomNumber(roomNumber) : `${draft.floor.trim()}:${roomNumber}`;
      if (seen.has(key)) duplicates.add(roomNumber);
      seen.add(key);
    }
  }
  return [...duplicates].sort((a, b) =>
    a.localeCompare(b, "ko", { numeric: true }),
  );
});

const validationError = computed(() => {
  if (!props.existing && !buildingForm.name.trim()) return "지점명을 입력해 주세요.";
  if (!props.existing && !buildingForm.address.trim()) return "주소를 입력해 주세요.";
  if (registrationMode.value === "building-only") {
    try {
      parseJsonObject("위치", buildingForm.locationJson);
      parseJsonList("인프라", buildingForm.infraJson);
      parseJsonList("주변 명소", buildingForm.spotsJson);
      parseJsonObject("숙소 정책", buildingForm.accommodationPolicyJson);
    } catch (error) {
      return toErrorMessage(error);
    }
    return "";
  }
  if (!props.existing && !buildingForm.region.trim()) return "초기 등록에는 지역을 입력해 주세요.";
  if (!roomTypeDrafts.value.length) return "객실 타입을 1개 이상 등록해 주세요.";

  for (const [index, draft] of roomTypeDrafts.value.entries()) {
    const label = `${index + 1}번째 객실 타입`;
    if (!draft.name.trim()) return `${label} 이름을 입력해 주세요.`;
    if (draft.capacity < 1) return `${label}의 최대 인원은 1명 이상이어야 합니다.`;
    if (draft.area !== null && (!Number.isFinite(Number(draft.area)) || Number(draft.area) < 0)) {
      return `${label}의 전용 면적은 0 이상이어야 합니다.`;
    }
    if (!draft.ratePlanName.trim()) return `${label}의 요금제 이름을 입력해 주세요.`;
    if (
      draft.baseDailyRent === null ||
      !Number.isFinite(Number(draft.baseDailyRent)) ||
      Number(draft.baseDailyRent) < 0
    ) {
      return `${label}의 1박 기준가를 입력해 주세요.`;
    }
    if (
      [draft.defaultDeposit, draft.defaultCleaningFee].some(
        (value) => !Number.isFinite(Number(value)) || Number(value) < 0,
      )
    ) {
      return `${label}의 기본 보증금과 청소비는 0 이상이어야 합니다.`;
    }
    if (draft.validFrom && draft.validTo && draft.validFrom > draft.validTo) {
      return `${label}의 적용 종료일은 시작일보다 빠를 수 없습니다.`;
    }
    const stayRuleError = stayRuleValidationError(draft.stayRules, label);
    if (stayRuleError) return stayRuleError;
    if (!draft.roomStatus.trim()) return `${label}의 객실 상태를 선택해 주세요.`;
    if (props.existing) {
      try {
        parseRoomNumbers(draft.roomNumbersText);
      } catch (error) {
        return toErrorMessage(error);
      }
    }
    if (roomNumbersForDraft(draft).length < 1) {
      return `${label}에 객실 번호를 1개 이상 입력해 주세요.`;
    }
    try {
      parseJsonList(`${label} 가구`, draft.furnitureJson);
      parseJsonList(`${label} 시설`, draft.facilityJson);
      parseStructuredValue(`${label} 평면도`, draft.floorPlanJson);
      parseJsonObject(`${label} 추가 객실 정보`, draft.roomInfoJson);
      parseJsonObject(`${label} 층별 정보`, draft.floorInformationJson);
    } catch (error) {
      return toErrorMessage(error);
    }
  }

  if (props.existing && totalRoomCount.value > 1000) return "한 번에 1,000개까지 등록할 수 있습니다.";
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
  const first = draft.firstRoomNumber.trim();
  const start = Number(first);
  const count = Math.max(1, Math.min(200, Math.trunc(Number(draft.roomCount) || 1)));
  draft.roomCount = count;
  if (!/^\d+$/.test(first) || !Number.isSafeInteger(start + count - 1)) {
    errorMessage.value = "첫 객실 번호를 숫자로 입력해 주세요.";
    return;
  }
  errorMessage.value = "";

  draft.roomNumbersText = Array.from({ length: count }, (_, index) =>
    String(start + index).padStart(first.length, "0"),
  ).join(", ");
}

function clearResult() {
  createdResult.value = null;
  saveState.value = "idle";
}

function selectRegistrationMode(mode: RegistrationMode) {
  if (saveState.value === "saving") return;
  registrationMode.value = mode;
  buildingForm.status = mode === "building-only" ? "DRAFT" : "ACTIVE";
  errorMessage.value = "";
  clearResult();
}

function toErrorMessage(error: unknown) {
  if ((error as {status?: number})?.status === 409) return "이미 등록된 객실 번호가 있습니다. 기존 호수를 확인해 주세요.";
  if (error instanceof Error && error.message) return error.message;
  return "초기 등록 저장 중 오류가 발생했습니다.";
}

async function submitSetup() {
  if (saveState.value !== "idle") return;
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
    if (registrationMode.value === "building-only") {
      const building = await $operatorAdapter.createProperty({
        workspaceSlug: workspaceSlug.value,
        property: {
          name: buildingForm.name.trim(),
          address: buildingForm.address.trim(),
          timezone: buildingForm.timezone,
          overview: buildingForm.overview.trim() || null,
          overviewImage: buildingForm.overviewImage.trim() || null,
          neighborhood: buildingForm.region.trim() || null,
          location: parseJsonObject("위치", buildingForm.locationJson),
          infra: parseJsonList("인프라", buildingForm.infraJson),
          spots: parseJsonList("주변 명소", buildingForm.spotsJson),
          status: buildingForm.status,
          accommodationPolicy: parseJsonObject(
            "숙소 정책",
            buildingForm.accommodationPolicyJson,
          ),
          precautions: buildingForm.precautions.trim() || null,
        },
      });
      createdResult.value = {
        building,
        roomTypeCount: 0,
        roomCount: 0,
      };
    } else {
      createdResult.value = await $operatorAdapter.createInitialInventory({
        workspaceSlug: workspaceSlug.value,
        building: props.existing ? { id: props.existing.id } : {
          name: buildingForm.name.trim(),
          region: buildingForm.region.trim(),
          address: buildingForm.address.trim(),
          timezone: buildingForm.timezone,
          overview: buildingForm.overview.trim() || null,
          status: buildingForm.status,
          precautions: buildingForm.precautions.trim() || null,
        },
        roomTypes: roomTypeDrafts.value.map((draft) => ({
          name: draft.name.trim(),
          capacity: Number(draft.capacity),
          parking: draft.parking.trim() || null,
          direction: draft.direction.trim() || null,
          area: draft.area === null ? null : Number(draft.area),
          furniture: parseJsonList("가구", draft.furnitureJson),
          facility: parseJsonList("시설", draft.facilityJson),
          floorPlan: parseStructuredValue("평면도", draft.floorPlanJson),
          roomInfo: parseJsonObject("추가 객실 정보", draft.roomInfoJson),
          ratePlanName: draft.ratePlanName.trim(),
          baseDailyRent:
            draft.baseDailyRent === null ? null : Number(draft.baseDailyRent),
          defaultDeposit: Number(draft.defaultDeposit),
          defaultCleaningFee: Number(draft.defaultCleaningFee),
          defaultCheckInTime: draft.defaultCheckInTime || null,
          defaultCheckOutTime: draft.defaultCheckOutTime || null,
          ratePlanStatus: draft.ratePlanStatus,
          validFrom: draft.validFrom || null,
          validTo: draft.validTo || null,
          stayRules: normalizeStayRules(draft.stayRules),
          rooms: roomNumbersForDraft(draft).map((roomNumber) => ({
            roomNumber,
            floor: draft.floor.trim(),
            status: draft.roomStatus,
            isPublished: draft.isPublished && draft.roomStatus === "AVAILABLE" && draft.ratePlanStatus === "ACTIVE",
            floorInformation: parseJsonObject(
              "층별 정보",
              draft.floorInformationJson,
            ),
          })),
        })),
      });
    }
    saveState.value = "saved";
    if (props.existing) {
      emit("added", createdResult.value.roomCount);
      return;
    }
    if (createdResult.value) {
      upsertProperty(createdResult.value.building);
      selectProperty(createdResult.value.building.id);
      await navigateTo({
        path: operatorRoutes.building(
          workspaceSlug.value,
          createdResult.value.building.id,
        ),
        query: {
          setup: "1",
          created: "1",
          source: isFirstProperty.value ? "first" : "additional",
        },
      });
    }
  } catch (error) {
    saveState.value = "idle";
    errorMessage.value = toErrorMessage(error);
  }
}
</script>

<template>
  <div class="setup-page" :class="{ appending: existing }">
    <p v-if="policyWarning" role="alert">{{ policyWarning }}</p>
    <header v-if="!existing" class="page-header">
      <div>
        <h1>{{ isFirstProperty ? "첫 지점을 등록하세요" : "새 지점을 추가하세요" }}</h1>
        <p>필수 정보부터 입력하고 상세 설정은 이어서 완료할 수 있어요.</p>
      </div>
    </header>

    <section v-if="!existing" class="setup-progress" aria-label="지점 등록 진행률">
      <progress :value="1" :max="3">1 / 3</progress>
      <strong>1 / 3 지점 정보</strong>
    </section>

    <div class="setup-workspace">
      <aside v-if="!existing" class="setup-rail" aria-label="지점 등록 단계">
        <ol>
          <li class="done">
            <CheckCircle2 :size="26" aria-hidden="true" />
            <div><strong>등록 범위</strong><small>{{ registrationMode === "building-only" ? "지점만 먼저 생성합니다" : "객실까지 함께 생성합니다" }}</small></div>
          </li>
          <li class="active" aria-current="step">
            <span>2</span>
            <div><strong>지점 정보</strong><small>기본 정보를 입력합니다</small></div>
          </li>
          <li>
            <span>3</span>
            <div><strong>객실 설정</strong><small>객실과 요금제를 설정합니다</small></div>
          </li>
          <li>
            <span>4</span>
            <div><strong>확인 및 생성</strong><small>입력 내용을 검토하고 생성합니다</small></div>
          </li>
        </ol>
      </aside>

      <div class="setup-content">
        <details v-if="!existing" class="mode-selector">
          <summary>
            <Building2 v-if="registrationMode === 'building-only'" :size="21" aria-hidden="true" />
            <DoorOpen v-else :size="21" aria-hidden="true" />
            <span>
              <strong>{{ registrationMode === "building-only" ? "지점만 먼저 생성합니다" : "객실까지 한 번에 등록합니다" }}</strong>
              <small v-if="registrationMode === 'building-only'">상세한 정책 정보는 지점이 생성된 후에 각 메뉴에서 입력할 수 있습니다.</small>
              <small v-else>지점, 객실 타입, 기본 요금제와 실제 호실을 함께 등록합니다.</small>
            </span>
            <b>등록 범위 변경</b>
          </summary>
          <div class="mode-options" aria-labelledby="registration-mode-title">
            <h2 id="registration-mode-title">등록 범위를 선택하세요</h2>
            <button
              type="button"
              :aria-pressed="registrationMode === 'building-only'"
              :class="{ active: registrationMode === 'building-only' }"
              @click="selectRegistrationMode('building-only')"
            >
              <Building2 :size="19" aria-hidden="true" />
              <span><strong>지점만 생성</strong><small>상태와 상세 정보를 지정해 지점을 만든 뒤 객실 타입과 객실을 나중에 추가합니다.</small></span>
            </button>
            <button
              type="button"
              :aria-pressed="registrationMode === 'with-inventory'"
              :class="{ active: registrationMode === 'with-inventory' }"
              @click="selectRegistrationMode('with-inventory')"
            >
              <DoorOpen :size="19" aria-hidden="true" />
              <span><strong>객실까지 한 번에</strong><small>지점, 객실 타입, 기본 요금제와 실제 호실을 함께 등록합니다.</small></span>
            </button>
          </div>
        </details>

        <section v-if="createdResult" class="result-panel" role="status">
          <CheckCircle2 :size="20" aria-hidden="true" />
          <div>
            <strong>{{ createdResult.building.name }} 등록 완료</strong>
            <span v-if="registrationMode === 'building-only'">
              {{ createdResult.building.status }} 지점으로 저장됐습니다. 객실 재고는 생성하지 않았습니다.
            </span>
            <span v-else>
              객실 타입 {{ createdResult.roomTypeCount }}개, 객실 {{ createdResult.roomCount }}개가 등록됐습니다.
              <template v-if="totalStayRuleCount"> 체류 규칙 {{ totalStayRuleCount }}개도 요청에 포함했지만 현재 조회 API로는 다시 확인할 수 없습니다.</template>
            </span>
          </div>
          <div class="result-actions">
            <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">목록 보기</NuxtLink>
            <NuxtLink
              :to="{ path: operatorRoutes.building(workspaceSlug, createdResult.building.id), query: { setup: '1' } }"
            >
              설정 계속하기
            </NuxtLink>
          </div>
        </section>

        <section v-if="registrationMode === 'with-inventory'" class="summary-grid" aria-label="등록 요약">
          <article v-if="existing"><span>등록 지점</span><strong>{{ existing.name }}</strong></article>
          <article v-else><span>지역</span><strong>{{ buildingForm.region || "미입력" }}</strong></article>
          <article><span>객실 타입</span><strong>{{ roomTypeDrafts.length }}개</strong></article>
          <article><span>객실 수</span><strong>{{ totalRoomCount }}개</strong></article>
          <article><span>1일 총 기준가</span><strong>{{ formattedTotalDailyRent }}원</strong></article>
        </section>

        <form class="setup-form" @submit.prevent="submitSetup">
          <section v-if="!existing" class="form-panel">
            <header class="panel-header">
              <div>
                <h2>지점 정보</h2>
                <p>운영에 필요한 기본 정보를 먼저 입력해 주세요.</p>
              </div>
            </header>

            <div class="field-grid">
              <label>
                <span>지역 {{ registrationMode === "with-inventory" ? "(필수)" : "(선택)" }}</span>
                <input
                  v-model="buildingForm.region"
                  :required="registrationMode === 'with-inventory'"
                  maxlength="80"
                  placeholder="예: 서울 성동구 성수동"
                />
              </label>
              <label>
                <span>지점명 <em>*</em></span>
                <input
                  v-model="buildingForm.name"
                  required
                  maxlength="80"
                  placeholder="예: 진성빌딩"
                />
              </label>
              <label class="full">
                <span>주소 <em>*</em></span>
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
              <label>
                <span>지점 상태</span>
                <select v-model="buildingForm.status">
                  <option value="ACTIVE">운영 중</option>
                  <option value="DRAFT">작성 중</option>
                  <option value="PAUSED">중지</option>
                </select>
              </label>
            </div>

            <details class="optional-fields" open>
              <summary>선택 정보</summary>
              <div class="field-grid">
                <label>
                  <span>지점 소개</span>
                  <textarea v-model="buildingForm.overview" rows="4" placeholder="숙소와 운영 특징을 입력하세요." />
                </label>
                <label>
                  <span>주의사항</span>
                  <textarea v-model="buildingForm.precautions" rows="4" placeholder="입실 전 확인할 주의사항" />
                </label>
              </div>
            </details>

            <details v-if="registrationMode === 'building-only'" class="advanced-fields">
              <summary>지점 상세 필드 입력</summary>
              <p>일반 지점 생성 API가 받는 이미지·위치·인프라·명소·숙소 정책을 함께 저장합니다.</p>
              <div class="field-grid">
                <label class="full">
                  <span>대표 이미지 URL</span>
                  <input v-model="buildingForm.overviewImage" type="url" placeholder="https://..." />
                </label>
                <label><span>위치 JSON 객체</span><textarea v-model="buildingForm.locationJson" rows="6" spellcheck="false" placeholder='{ "lat": 37.5, "lng": 127.0 }' /></label>
                <label><span>숙소 정책 JSON 객체</span><textarea v-model="buildingForm.accommodationPolicyJson" rows="6" spellcheck="false" placeholder='{ "pets": false }' /></label>
                <label><span>인프라 JSON 객체 배열</span><textarea v-model="buildingForm.infraJson" rows="6" spellcheck="false" placeholder='[{ "name": "엘리베이터" }]' /></label>
                <label><span>주변 명소 JSON 객체 배열</span><textarea v-model="buildingForm.spotsJson" rows="6" spellcheck="false" placeholder='[{ "name": "성수역" }]' /></label>
              </div>
            </details>
            <p v-else class="schema-limit">
              초기 일괄 등록 API는 대표 이미지·위치·인프라·명소·숙소 정책을 받지 않습니다. 이 필드가 필요하면 “지점만 생성”을 선택하거나 생성 후 지점 상세에서 보완하세요.
            </p>

            <div class="inline-summary" aria-label="현재 등록 요약">
              <span>지역 <strong>{{ buildingForm.region || "미입력" }}</strong></span>
              <span>생성 상태 <strong>{{ buildingForm.status }}</strong></span>
              <span>입력 내용은 지점 생성 후에도 수정할 수 있습니다.</span>
            </div>
          </section>

      <section v-if="registrationMode === 'with-inventory'" class="form-panel">
        <header class="panel-header panel-header--spread">
          <div class="panel-title">
            <DoorOpen :size="19" aria-hidden="true" />
            <div>
              <h2>{{ existing ? "새 상품·요금·객실 함께 등록" : "객실 타입과 번호" }}</h2>
              <p>같은 상품으로 판매할 객실 번호를 묶어 입력하세요. 상품을 더 만들려면 타입 추가를 누르세요.</p>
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
                step="1"
                required
              />
              <small>입력한 금액으로 기본 요금제가 생성됩니다.</small>
            </label>
            <label>
              <span>층</span>
              <input v-model="roomType.floor" maxlength="20" placeholder="예: 4" />
            </label>
          </div>

          <details class="advanced-fields">
            <summary>객실 타입 상세 필드</summary>
            <p>필요한 항목만 입력하세요.</p>
            <div class="field-grid">
              <label><span>주차 안내</span><input v-model="roomType.parking" maxlength="240" placeholder="예: 사전 문의" /></label>
              <label><span>방향</span><input v-model="roomType.direction" maxlength="120" placeholder="예: 남향" /></label>
              <label><span>가구 JSON 객체 배열</span><textarea v-model="roomType.furnitureJson" rows="6" spellcheck="false" placeholder='[{ "name": "퀸 침대" }]' /></label>
              <label><span>시설 JSON 객체 배열</span><textarea v-model="roomType.facilityJson" rows="6" spellcheck="false" placeholder='[{ "name": "전용 욕실" }]' /></label>
              <label><span>평면도 JSON</span><textarea v-model="roomType.floorPlanJson" rows="6" spellcheck="false" placeholder='{ "image_url": "https://..." }' /></label>
              <label><span>추가 객실 정보 JSON 객체</span><textarea v-model="roomType.roomInfoJson" rows="6" spellcheck="false" placeholder='{ "bath_type": "PRIVATE" }' /></label>
            </div>
          </details>

          <details class="advanced-fields" open>
            <summary>초기 요금제와 체류 규칙</summary>
            <p>1박 기준가와 함께 RatePlanCreate의 기본 금액·시간·기간·상태·체류 규칙을 전송합니다.</p>
            <div class="field-grid">
              <label class="full"><span>요금제 이름</span><input v-model="roomType.ratePlanName" required maxlength="100" /></label>
              <label><span>요금제 상태</span><select v-model="roomType.ratePlanStatus"><option value="ACTIVE">운영 중</option><option value="DRAFT">작성 중</option><option value="PAUSED">중지</option></select></label>
              <label><span>기본 보증금</span><input v-model.number="roomType.defaultDeposit" type="number" min="0" step="10000" /></label>
              <label><span>기본 청소비</span><input v-model.number="roomType.defaultCleaningFee" type="number" min="0" step="10000" /></label>
              <label><span>기본 체크인</span><input v-model="roomType.defaultCheckInTime" type="time" /></label>
              <label><span>기본 체크아웃</span><input v-model="roomType.defaultCheckOutTime" type="time" /></label>
              <label><span>적용 시작일</span><input v-model="roomType.validFrom" type="date" /></label>
              <label><span>적용 종료일</span><input v-model="roomType.validTo" type="date" /></label>
              <StayRuleEditor v-model="roomType.stayRules" />
            </div>
          </details>

          <div class="field-grid room-options">
            <label>
              <span>생성 객실 상태</span>
              <select v-model="roomType.roomStatus">
                <option value="AVAILABLE">이용 가능</option>
                <option value="OUT_OF_SERVICE">운영 제외</option>
                <option value="RETIRED">사용 종료</option>
              </select>
            </label>
            <label class="publish-toggle">
              <span>판매 공개</span>
              <span v-if="roomType.roomStatus === 'AVAILABLE' && roomType.ratePlanStatus === 'ACTIVE'"><input v-model="roomType.isPublished" type="checkbox" /> 판매 노출 허용</span>
              <small v-else>운영 중인 요금제와 이용 가능한 객실만 노출됩니다.</small>
            </label>
            <details class="full"><summary>층별 추가 정보 (선택)</summary>
              <label><span>층별 정보 JSON 객체</span>
              <textarea v-model="roomType.floorInformationJson" rows="4" spellcheck="false" placeholder='{ "wing": "A", "elevator": "east" }' />
            </label></details>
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
              :placeholder="existing ? '401~405, 407' : '401, 402, 403'"
            />
          </label>

          <p v-if="existing">쉼표나 줄바꿈으로 구분하세요. 401~405는 5개 객실로 등록됩니다.</p>
          <div class="room-preview" aria-label="객실 번호 미리보기">
            <span
              v-for="(roomNumber, i) in roomNumbersForDraft(roomType).slice(0, 12)"
              :key="i"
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
            <span v-if="existing" class="submit-context">기존 객실은 유지됩니다. 상품 {{roomTypeDrafts.length}}개와 객실 {{totalRoomCount}}개를 추가합니다.</span>
            <span v-else-if="registrationMode === 'building-only'" class="submit-context">지점을 {{ buildingForm.status }} 상태로 만든 뒤 상세 설정 화면으로 이동합니다.</span>
            <span v-else class="submit-context">객실과 요금제를 함께 생성합니다. 체류 규칙은 전송되지만 조회 API에서 다시 확인할 수 없습니다.</span>
            <button v-if="existing" type="button" class="submit-secondary" :disabled="saveState === 'saving'" @click="emit('close')">취소</button>
            <NuxtLink v-else :to="backRoute" class="submit-secondary">이전</NuxtLink>
            <button type="submit" :disabled="saveState === 'saving'">
              {{ saveState === "saving" ? "저장 중" : existing ? "상품·객실 추가" : registrationMode === "building-only" ? "지점 만들고 설정 계속" : "등록하고 설정 확인" }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.setup-page {
  display: grid;
  gap: 16px;
  width: 100%;
  max-width: 1180px;
  margin-inline: auto;
  color: #26364d;
}

.page-header {
  padding: 6px 2px 2px;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  color: #10203d;
  font-size: clamp(28px, 3vw, 38px);
  font-weight: 760;
  letter-spacing: -0.035em;
  line-height: 1.22;
}

.page-header p {
  margin-top: 10px;
  color: #6f7d91;
  font-size: 14px;
  line-height: 1.55;
}

.setup-progress {
  display: grid;
  grid-template-columns: 108px 1fr;
  align-items: center;
  gap: 18px;
  min-height: 42px;
  padding: 0 18px;
  border: 1px solid #e1e7ef;
  border-radius: 11px;
  background: #fff;
}

.setup-progress progress {
  width: 100%;
  height: 7px;
  overflow: hidden;
  border: 0;
  border-radius: 9999px;
  background: #eaf0f7;
}

.setup-progress progress::-webkit-progress-bar {
  border-radius: 9999px;
  background: #eaf0f7;
}

.setup-progress progress::-webkit-progress-value {
  border-radius: 9999px;
  background: #1769e0;
}

.setup-progress progress::-moz-progress-bar {
  border-radius: 9999px;
  background: #1769e0;
}

.setup-progress strong {
  color: #33445d;
  font-size: 12px;
}

.setup-workspace {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  align-items: start;
  gap: 14px;
}

.setup-rail {
  position: sticky;
  top: 18px;
  align-self: start;
  min-height: calc(100vh - 260px);
  max-height: calc(100vh - 36px);
  box-sizing: border-box;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding: 24px 18px;
  border: 1px solid #e1e7ef;
  border-radius: 12px;
  background: #fff;
}

.setup-rail ol {
  display: grid;
  gap: 26px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.setup-rail li {
  position: relative;
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  align-items: start;
  gap: 11px;
  color: #8a96a8;
}

.setup-rail li:not(:last-child)::after {
  position: absolute;
  top: 31px;
  left: 13px;
  width: 1px;
  height: 23px;
  background: #dce4ed;
  content: "";
}

.setup-rail li > span,
.setup-rail li > svg {
  display: grid;
  width: 28px;
  height: 28px;
  box-sizing: border-box;
  place-items: center;
  flex: 0 0 auto;
  border: 1px solid #d9e1eb;
  border-radius: 9999px;
  color: #748299;
  background: #fff;
  font-size: 11px;
  font-weight: 800;
}

.setup-rail li.done > svg {
  border-color: #bde4d3;
  color: #179861;
  background: #eefaf4;
  padding: 5px;
}

.setup-rail li.active > span {
  border-color: #1769e0;
  color: #fff;
  background: #1769e0;
  box-shadow: 0 7px 18px rgb(23 105 224 / 18%);
}

.setup-rail li > div {
  display: grid;
  gap: 4px;
  padding-top: 1px;
}

.setup-rail strong {
  color: #33445d;
  font-size: 12px;
}

.setup-rail .active strong {
  color: #1769e0;
}

.setup-rail small {
  color: #8794a7;
  font-size: 10px;
  line-height: 1.45;
}

.setup-content {
  display: grid;
  min-width: 0;
  align-content: start;
  border: 1px solid #e1e7ef;
  border-radius: 12px;
  background: #fff;
}

.setup-form {
  display: grid;
  min-width: 0;
  gap: 0;
}

.mode-selector,
.form-panel,
.room-type-panel,
.result-panel,
.summary-grid article {
  border: 1px solid #e1e7ef;
  background: #fff;
}

.mode-selector,
.form-panel,
.result-panel {
  border-radius: 12px;
}

.mode-selector {
  margin: 16px 16px 0;
  overflow: hidden;
  background: #f7f9fc;
}

.mode-selector > summary {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 58px;
  padding: 0 18px;
  cursor: pointer;
  list-style: none;
}

.mode-selector > summary::-webkit-details-marker {
  display: none;
}

.mode-selector > summary > svg {
  width: 36px;
  height: 36px;
  box-sizing: border-box;
  padding: 8px;
  border-radius: 9px;
  color: #1769e0;
  background: #eef4ff;
}

.mode-selector > summary > span {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.mode-selector > summary strong {
  color: #1d2d48;
  font-size: 13px;
}

.mode-selector > summary small {
  color: #7b889b;
  font-size: 10px;
  line-height: 1.5;
}

.mode-selector > summary b {
  color: #1769e0;
  font-size: 11px;
}

.mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 16px 18px 18px;
  border-top: 1px solid #e8edf3;
}

.mode-options h2 {
  grid-column: 1 / -1;
  margin-bottom: 2px;
  font-size: 13px;
}

.mode-options button {
  display: flex;
  min-height: 86px;
  align-items: flex-start;
  gap: 11px;
  padding: 14px;
  border: 1px solid #dfe6ef;
  border-radius: 9px;
  color: #34445b;
  background: #fff;
  text-align: left;
  cursor: pointer;
}

.setup-content > .result-panel,
.setup-content > .summary-grid {
  margin: 14px 16px 0;
}

.mode-options button:hover,
.mode-options button.active {
  border-color: #1769e0;
  background: #f4f8ff;
  box-shadow: 0 0 0 2px rgb(23 105 224 / 7%);
}

.mode-options button > svg {
  flex: 0 0 auto;
  color: #1769e0;
}

.mode-options button > span {
  display: grid;
  gap: 5px;
}

.mode-options strong {
  color: #1d2d48;
  font-size: 12px;
}

.mode-options small {
  color: #778598;
  font-size: 10px;
  line-height: 1.5;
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
  border-radius: 8px;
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
  border: 1px solid #dce4ed;
  color: #34445b;
  background: #fff;
}

.secondary-action:hover,
.result-actions button:hover,
.icon-text-button:hover,
.generator-row button:hover {
  border-color: #b9c5d4;
  background: #f7f9fc;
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
  border-radius: 9px;
}

.summary-grid span {
  color: #7f8b9e;
  font-size: 10px;
}

.summary-grid strong {
  overflow: hidden;
  color: #1d2d48;
  font-size: 18px;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-color: #b9d7cb;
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
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 7px;
}

.result-actions a,
.submit-bar button {
  padding: 0 14px;
  border: 1px solid #1769e0;
  color: #fff;
  background: #1769e0;
}

.result-actions a:hover,
.submit-bar button:hover {
  background: #0f58c6;
}

.form-panel,
.room-type-panel {
  display: grid;
  gap: 20px;
  padding: 20px;
}

.setup-form > .form-panel {
  border: 0;
  border-radius: 0;
}

.setup-form > .form-panel + .form-panel {
  border-top: 1px solid #e1e7ef;
}

.panel-header {
  display: flex;
  align-items: center;
}

.panel-header > svg,
.panel-title > svg {
  flex: 0 0 auto;
  color: #1769e0;
}

.panel-header--spread {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.panel-title {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 10px;
}

h2 {
  color: #172844;
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.panel-header p {
  margin-top: 6px;
  color: #7a879a;
  font-size: 11px;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.optional-fields,
.advanced-fields {
  overflow: hidden;
  border: 1px solid #e1e7ef;
  border-radius: 9px;
  background: #fff;
}

.optional-fields summary,
.advanced-fields summary {
  padding: 13px 14px;
  color: #26364d;
  font-size: 12px;
  font-weight: 750;
  cursor: pointer;
}

.optional-fields > .field-grid {
  padding: 2px 14px 14px;
}

.advanced-fields > p {
  margin: 0;
  padding: 0 14px 12px;
  color: #7b889a;
  font-size: 10px;
  line-height: 1.55;
}

.advanced-fields > .field-grid {
  padding: 0 14px 14px;
}

.optional-fields:not([open]) > .field-grid,
.advanced-fields:not([open]) > p,
.advanced-fields:not([open]) > .field-grid {
  display: none;
}

.inline-summary {
  display: flex;
  min-height: 42px;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px 20px;
  padding: 0 14px;
  border: 1px solid #dbe7fb;
  border-radius: 9px;
  color: #67768c;
  background: #f6f9ff;
  font-size: 10px;
}

.inline-summary strong {
  margin-left: 5px;
  color: #26364d;
  font-size: 11px;
}

.inline-summary > span:last-child {
  margin-left: auto;
}

.schema-limit {
  margin: 0;
  padding: 11px;
  border: 1px solid #ead7ad;
  border-radius: 9px;
  color: #755d28;
  background: #fff9e8;
  font-size: 10px;
  line-height: 1.55;
}

.room-options {
  padding: 13px;
  border: 1px solid #e1e7ef;
  border-radius: 9px;
  background: #fff;
}

.publish-toggle > span:last-child {
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  background: #fff;
  font-weight: 500;
}

.publish-toggle input {
  width: 17px;
  min-height: 17px;
  margin: 0;
  accent-color: #1769e0;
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
  color: #34445b;
  font-size: 12px;
  font-weight: 700;
}

label em {
  color: #e04949;
  font-style: normal;
}

input,
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  outline: 0;
  background: #fff;
  color: #172844;
  font: inherit;
  font-size: 13px;
}

input,
select {
  min-height: 46px;
  padding: 0 12px;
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
  border-color: #1769e0;
  box-shadow: 0 0 0 3px rgb(23 105 224 / 11%);
}

.room-type-panel {
  border-radius: 10px;
  background: #f9fbfd;
}

.room-type-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.room-type-header strong {
  color: #1d2d48;
  font-size: 13px;
}

.room-type-header button {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  color: #7b889a;
  background: #fff;
}

.room-type-header button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.generator-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px;
  border: 1px solid #e1e7ef;
  border-radius: 9px;
  background: #fff;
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
  color: #1769e0;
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
  border: 1px solid #dce4ed;
  border-radius: 9999px;
  color: #52615c;
  background: #fff;
  font-size: 10px;
  font-weight: 650;
}

.room-preview .more-chip {
  color: #1769e0;
  background: #eef4ff;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 13px;
  border: 1px solid #f0c8bf;
  border-radius: 9px;
  color: #96372d;
  background: #fff1ef;
  font-size: 12px;
}

.error-message svg {
  flex: 0 0 auto;
}

.submit-bar {
  position: sticky;
  z-index: 5;
  bottom: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border: 0;
  border-top: 1px solid #dce4ed;
  border-radius: 0 0 11px 11px;
  background: rgb(255 255 255 / 96%);
  box-shadow: 0 -8px 24px rgb(28 47 78 / 6%);
  backdrop-filter: blur(10px);
}

.submit-context {
  color: #778598;
  font-size: 11px;
}

.submit-secondary {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  border: 1px solid #cfd8e4;
  border-radius: 8px;
  color: #34445b;
  background: #fff;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.submit-bar button:disabled {
  cursor: progress;
  opacity: 0.65;
}

@media (max-width: 1040px) {
  .setup-workspace {
    grid-template-columns: 1fr;
  }

  .setup-rail {
    position: static;
    min-height: auto;
    max-height: none;
    overflow: visible;
    scrollbar-gutter: auto;
    padding: 15px 16px;
  }

  .setup-rail ol {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .setup-rail li {
    grid-template-columns: 28px minmax(0, 1fr);
  }

  .setup-rail li::after {
    display: none;
  }
}

@media (max-width: 760px) {
  .setup-rail ol {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .panel-header--spread,
  .result-panel {
    align-items: flex-start;
    flex-direction: column;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .mode-options {
    grid-template-columns: 1fr;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  label.full {
    grid-column: auto;
  }

  .result-actions,
  .secondary-action {
    width: 100%;
  }

  .inline-summary > span:last-child {
    width: 100%;
    margin-left: 0;
  }

  .submit-bar {
    grid-template-columns: 1fr auto auto;
  }

  .submit-context {
    grid-column: 1 / -1;
  }
}

@media (max-width: 520px) {
  .setup-page {
    gap: 12px;
  }

  .page-header {
    padding-inline: 0;
  }

  .setup-progress {
    grid-template-columns: 84px 1fr;
    padding: 0 12px;
  }

  .setup-rail ol {
    grid-template-columns: 1fr;
  }

  .mode-selector > summary {
    grid-template-columns: 36px minmax(0, 1fr);
    padding: 12px 14px;
  }

  .mode-selector > summary b {
    grid-column: 2;
  }

  .mode-options {
    grid-template-columns: 1fr;
  }

  .mode-options h2 {
    grid-column: auto;
  }

  .summary-grid {
    grid-template-columns: 1fr;
  }

  .form-panel,
  .room-type-panel {
    padding: 16px;
  }

  .generator-row {
    align-items: stretch;
    flex-direction: column;
  }

  .generator-row label,
  .generator-row button {
    width: 100%;
  }

  .submit-bar {
    grid-template-columns: 1fr 1fr;
  }

  .submit-bar button,
  .submit-secondary {
    width: 100%;
  }
}
.appending .setup-workspace {grid-template-columns:minmax(0,1fr)}
.appending, .appending .setup-content, .appending .setup-form, .appending .form-panel, .appending .room-type-panel {min-width:0;box-sizing:border-box}
</style>
