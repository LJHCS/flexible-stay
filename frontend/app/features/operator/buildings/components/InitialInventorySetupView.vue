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
  defaultCheckInTime: "15:00",
  defaultCheckOutTime: "11:00",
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

const { workspaceSlug } = useOperatorWorkspaceRoute();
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
const registrationMode = ref<RegistrationMode>("building-only");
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
  if (!buildingForm.name.trim()) return "지점명을 입력해 주세요.";
  if (!buildingForm.address.trim()) return "주소를 입력해 주세요.";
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
  if (!buildingForm.region.trim()) return "초기 등록에는 지역을 입력해 주세요.";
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

function selectRegistrationMode(mode: RegistrationMode) {
  if (saveState.value === "saving") return;
  registrationMode.value = mode;
  buildingForm.status = mode === "building-only" ? "DRAFT" : "ACTIVE";
  errorMessage.value = "";
  clearResult();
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
        building: {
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
            isPublished: draft.isPublished,
            floorInformation: parseJsonObject(
              "층별 정보",
              draft.floorInformationJson,
            ),
          })),
        })),
      });
    }
    saveState.value = "saved";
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
  <div class="setup-page">
    <header class="page-header">
      <div>
        <NuxtLink :to="backRoute" class="back-link">
          {{ isFirstProperty ? "운영 홈으로 돌아가기" : "지점 관리로 돌아가기" }}
        </NuxtLink>
        <p class="eyebrow">{{ isFirstProperty ? "First property" : "New property" }}</p>
        <h1>{{ isFirstProperty ? "첫 지점 만들기" : "새 지점 추가" }}</h1>
        <p>지점을 초안으로 만든 뒤 상세 설정을 이어가거나, 객실 재고까지 한 번에 등록할 수 있습니다.</p>
      </div>
      <NuxtLink :to="backRoute" class="secondary-action">
        {{ isFirstProperty ? "운영 홈" : "지점 목록" }}
      </NuxtLink>
    </header>

    <section class="mode-selector" aria-labelledby="registration-mode-title">
      <header>
        <span>1</span>
        <div>
          <h2 id="registration-mode-title">등록 범위를 선택하세요</h2>
          <p>선택한 방식에 따라 필요한 정보만 요청합니다.</p>
        </div>
      </header>
      <div class="mode-options">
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
    </section>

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

    <section
      class="summary-grid"
      :class="{ 'summary-grid--building': registrationMode === 'building-only' }"
      aria-label="등록 요약"
    >
      <article>
        <span>지역</span>
        <strong>{{ buildingForm.region || "미입력" }}</strong>
      </article>
      <article v-if="registrationMode === 'with-inventory'">
        <span>객실 타입</span>
        <strong>{{ roomTypeDrafts.length }}개</strong>
      </article>
      <article v-if="registrationMode === 'with-inventory'">
        <span>객실 수</span>
        <strong>{{ totalRoomCount }}개</strong>
      </article>
      <article v-if="registrationMode === 'with-inventory'">
        <span>1일 총 기준가</span>
        <strong>{{ formattedTotalDailyRent }}원</strong>
      </article>
      <article v-else>
        <span>생성 상태</span>
        <strong>{{ buildingForm.status }}</strong>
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
            <span>지역 {{ registrationMode === "with-inventory" ? "(필수)" : "(선택)" }}</span>
            <input
              v-model="buildingForm.region"
              :required="registrationMode === 'with-inventory'"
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
          <label>
            <span>지점 상태</span>
            <select v-model="buildingForm.status">
              <option value="ACTIVE">운영 중</option>
              <option value="DRAFT">작성 중</option>
              <option value="PAUSED">중지</option>
            </select>
          </label>
          <label class="full">
            <span>지점 소개</span>
            <textarea v-model="buildingForm.overview" rows="4" placeholder="숙소와 운영 특징을 입력하세요." />
          </label>
          <label class="full">
            <span>주의사항</span>
            <textarea v-model="buildingForm.precautions" rows="4" placeholder="입실 전 확인할 주의사항" />
          </label>
        </div>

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
      </section>

      <section v-if="registrationMode === 'with-inventory'" class="form-panel">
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

          <details class="advanced-fields">
            <summary>객실 타입 상세 필드</summary>
            <p>초기 등록 API가 받는 주차·방향과 구조화된 가구·시설·평면도·추가 정보를 입력합니다.</p>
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
                <option value="OCCUPIED">투숙 중</option>
                <option value="MAINTENANCE">정비 중</option>
                <option value="BLOCKED">판매 중지</option>
              </select>
            </label>
            <label class="publish-toggle">
              <span>판매 공개</span>
              <span><input v-model="roomType.isPublished" type="checkbox" /> 생성 즉시 공개</span>
            </label>
            <label class="full">
              <span>층별 정보 JSON 객체</span>
              <textarea v-model="roomType.floorInformationJson" rows="4" spellcheck="false" placeholder='{ "wing": "A", "elevator": "east" }' />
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
        <span v-if="registrationMode === 'building-only'">지점을 {{ buildingForm.status }} 상태로 만든 뒤 상세 설정 화면으로 이동합니다.</span>
        <span v-else>객실과 요금제를 함께 생성합니다. 체류 규칙은 전송되지만 조회 API에서 다시 확인할 수 없습니다.</span>
        <button type="submit" :disabled="saveState === 'saving'">
          <Save :size="16" aria-hidden="true" />
          {{ saveState === "saving" ? "저장 중" : registrationMode === "building-only" ? "지점 만들고 설정 계속" : "등록하고 설정 확인" }}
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

.mode-selector {
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.mode-selector > header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mode-selector > header > span {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 9999px;
  color: #fff;
  background: var(--admin-primary);
  font-size: 11px;
  font-weight: 800;
}

.mode-selector p {
  margin-top: 4px;
  color: var(--admin-muted);
  font-size: 11px;
}

.mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.mode-options button {
  display: flex;
  min-height: 88px;
  align-items: flex-start;
  gap: 11px;
  padding: 15px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-align: left;
  cursor: pointer;
}

.mode-options button:hover,
.mode-options button.active {
  border-color: var(--admin-primary);
  background: #f1f8f5;
  box-shadow: 0 0 0 2px rgb(23 107 91 / 8%);
}

.mode-options button > svg {
  flex: 0 0 auto;
  color: var(--admin-primary);
}

.mode-options button > span {
  display: grid;
  gap: 5px;
}

.mode-options strong {
  color: var(--admin-ink);
  font-size: 12px;
}

.mode-options small {
  color: var(--admin-muted);
  font-size: 10px;
  line-height: 1.5;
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

.summary-grid--building {
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.advanced-fields {
  padding: 13px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-surface-soft);
}

.advanced-fields summary {
  color: var(--admin-ink);
  font-size: 12px;
  font-weight: 750;
  cursor: pointer;
}

.advanced-fields > p {
  margin: 7px 0 13px;
  color: var(--admin-muted);
  font-size: 10px;
  line-height: 1.55;
}

.advanced-fields:not([open]) > p,
.advanced-fields:not([open]) > .field-grid {
  display: none;
}

.schema-limit {
  margin: 0;
  padding: 11px;
  border: 1px solid #ead7ad;
  border-radius: var(--admin-radius-control);
  color: #755d28;
  background: #fff9e8;
  font-size: 10px;
  line-height: 1.55;
}

.room-options {
  padding: 13px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.publish-toggle > span:last-child {
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  border: 1px solid #d7dedb;
  border-radius: var(--admin-radius-control);
  background: #fff;
  font-weight: 500;
}

.publish-toggle input {
  width: 17px;
  min-height: 17px;
  margin: 0;
  accent-color: var(--admin-primary);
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
