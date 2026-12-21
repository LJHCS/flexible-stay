<script setup lang="ts">
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
} from "@lucide/vue";
import type {
  OperatorJsonList,
  OperatorJsonObject,
  OperatorPropertyAdapter,
  OperatorPropertySummary,
  OperatorRatePlan,
  OperatorRoomType,
  OperatorStayRuleDraft,
  OperatorStructuredValue,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import StayRuleEditor from "~/features/operator/room-types/components/StayRuleEditor.vue";
import { operatorRoutes } from "~/routes/operator-routes";

const props = defineProps<{ roomTypeId: string }>();
const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

const roomType = ref<OperatorRoomType | null>(null);
const building = ref<OperatorPropertySummary | null>(null);
const isLoading = ref(true);
const loadError = ref("");
const saveState = ref<"idle" | "saving" | "saved">("idle");
const formError = ref("");
const ratePlanError = ref("");
const ratePlanWriteNotice = ref("");
const isCreatingRatePlan = ref(false);
const activeSection = ref("basics");

const form = reactive({
  name: "",
  capacity: 1,
  area: 0,
  parking: "",
  direction: "",
  furnitureJson: "",
  facilityJson: "",
  floorPlanJson: "",
  roomInfoJson: "",
});

const ratePlanForm = reactive({
  name: "추가 일 요금",
  baseDailyRent: 0,
  defaultDeposit: 0,
  defaultCleaningFee: 0,
  defaultCheckInTime: "15:00",
  defaultCheckOutTime: "11:00",
  status: "ACTIVE",
  validFrom: "",
  validTo: "",
  stayRules: [] as OperatorStayRuleDraft[],
});

const sections = [
  { id: "basics", label: "판매 상품" },
  { id: "structure", label: "구조·가구" },
  { id: "facilities", label: "시설·추가 정보" },
  { id: "rates", label: "RatePlan" },
];

const completedFieldCount = computed(
  () =>
    [form.name, form.capacity > 0, form.area >= 0, building.value].filter(Boolean)
      .length,
);
const completionPercent = computed(() => completedFieldCount.value * 25);
const primaryRatePlan = computed(
  () =>
    roomType.value?.ratePlans.find((ratePlan) => ratePlan.status === "ACTIVE") ??
    roomType.value?.ratePlans[0] ??
    null,
);

const formatWon = (value: number) =>
  new Intl.NumberFormat("ko-KR").format(value);
const stringifyJson = (value: unknown) =>
  value === null ? "" : JSON.stringify(value, null, 2);
const toErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

function fillForm(value: OperatorRoomType) {
  form.name = value.name;
  form.capacity = value.capacity;
  form.area = value.area ?? 0;
  form.parking = value.parking;
  form.direction = value.direction;
  form.furnitureJson = stringifyJson(value.furniture);
  form.facilityJson = stringifyJson(value.facility);
  form.floorPlanJson = stringifyJson(value.floorPlan);
  form.roomInfoJson = stringifyJson(value.roomInfo);
}

function parseJsonList(label: string, value: string): OperatorJsonList | null {
  if (!value.trim()) return null;
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new Error(`${label}은 JSON 객체 배열 형식이어야 합니다.`);
  }
  return parsed as OperatorJsonList;
}

function parseJsonObject(label: string, value: string): OperatorJsonObject | null {
  if (!value.trim()) return null;
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label}은 JSON 객체 형식이어야 합니다.`);
  }
  return parsed as OperatorJsonObject;
}

function parseStructuredValue(value: string): OperatorStructuredValue | null {
  if (!value.trim()) return null;
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("평면도는 JSON 객체 또는 객체 배열 형식이어야 합니다.");
  }
  if (Array.isArray(parsed) && parsed.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new Error("평면도 배열의 각 항목은 JSON 객체여야 합니다.");
  }
  return parsed as OperatorStructuredValue;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stayRuleValidationError(rules: OperatorStayRuleDraft[]): string {
  for (const [index, rule] of rules.entries()) {
    const label = `체류 규칙 ${index + 1}`;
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

async function findRoomType(
  properties: OperatorPropertySummary[],
): Promise<{ roomType: OperatorRoomType; building: OperatorPropertySummary } | null> {
  if (!$operatorAdapter) return null;
  const hintedBuildingId =
    typeof route.query.buildingId === "string" ? route.query.buildingId : "";
  const hintedBuilding = properties.find(
    (property) => property.id === hintedBuildingId,
  );
  if (hintedBuilding) {
    const detail = await $operatorAdapter.getRoomType(
      workspaceSlug.value,
      hintedBuilding.id,
      props.roomTypeId,
    );
    if (detail) return { roomType: detail, building: hintedBuilding };
  }

  const groups = await Promise.all(
    properties.map(async (property) => ({
      property,
      roomTypes: await $operatorAdapter.listRoomTypes(
        workspaceSlug.value,
        property.id,
      ),
    })),
  );
  const matchedGroup = groups.find(({ roomTypes }) =>
    roomTypes.some((candidate) => candidate.id === props.roomTypeId),
  );
  if (!matchedGroup) return null;
  const detail = await $operatorAdapter.getRoomType(
    workspaceSlug.value,
    matchedGroup.property.id,
    props.roomTypeId,
  );
  return detail
    ? { roomType: detail, building: matchedGroup.property }
    : null;
}

async function loadRoomType() {
  isLoading.value = true;
  loadError.value = "";
  roomType.value = null;
  building.value = null;
  try {
    if (!$operatorAdapter) throw new Error("데이터 어댑터를 불러오지 못했습니다.");
    const properties = [
      ...(await $operatorAdapter.listProperties(workspaceSlug.value)),
    ];
    const resolved = await findRoomType(properties);
    if (!resolved) return;
    roomType.value = resolved.roomType;
    building.value = resolved.building;
    fillForm(resolved.roomType);
  } catch (error) {
    loadError.value = toErrorMessage(error, "객실 타입 상세를 불러오지 못했습니다.");
  } finally {
    isLoading.value = false;
  }
}

async function handleSave() {
  formError.value = "";
  if (!form.name.trim() || Number(form.capacity) < 1) {
    formError.value = "객실 타입 이름과 최대 인원을 확인해 주세요.";
    return;
  }
  if (!$operatorAdapter || !roomType.value || !building.value) return;

  saveState.value = "saving";
  try {
    const updated = await $operatorAdapter.updateRoomType({
      workspaceSlug: workspaceSlug.value,
      buildingId: building.value.id,
      roomTypeId: roomType.value.id,
      patch: {
        name: form.name.trim(),
        capacity: Number(form.capacity),
        area: form.area === null || form.area === undefined ? null : Number(form.area),
        parking: form.parking.trim() || null,
        direction: form.direction.trim() || null,
        furniture: parseJsonList("가구", form.furnitureJson),
        facility: parseJsonList("시설", form.facilityJson),
        floorPlan: parseStructuredValue(form.floorPlanJson),
        roomInfo: parseJsonObject("추가 객실 정보", form.roomInfoJson),
      },
    });
    if (!updated.ratePlans.length) updated.ratePlans = roomType.value.ratePlans;
    roomType.value = updated;
    fillForm(updated);
    saveState.value = "saved";
    window.setTimeout(() => {
      saveState.value = "idle";
    }, 1800);
  } catch (error) {
    saveState.value = "idle";
    formError.value = toErrorMessage(error, "객실 타입을 저장하지 못했습니다.");
  }
}

function resetRatePlanForm() {
  ratePlanForm.name = "추가 일 요금";
  ratePlanForm.baseDailyRent = 0;
  ratePlanForm.defaultDeposit = 0;
  ratePlanForm.defaultCleaningFee = 0;
  ratePlanForm.defaultCheckInTime = policyDefaults.value.checkInTime;
  ratePlanForm.defaultCheckOutTime = policyDefaults.value.checkOutTime;
  ratePlanForm.status = "ACTIVE";
  ratePlanForm.validFrom = "";
  ratePlanForm.validTo = "";
  ratePlanForm.stayRules = [];
}

function overlapsActiveRatePlan() {
  if (!roomType.value || ratePlanForm.status !== "ACTIVE") return false;
  const proposedStart = ratePlanForm.validFrom || "0000-01-01";
  const proposedEnd = ratePlanForm.validTo || "9999-12-31";

  return roomType.value.ratePlans.some((ratePlan) => {
    if (!["ACTIVE", "PUBLISHED"].includes(ratePlan.status)) return false;
    const existingStart = ratePlan.validFrom || "0000-01-01";
    const existingEnd = ratePlan.validTo || "9999-12-31";
    return proposedStart <= existingEnd && existingStart <= proposedEnd;
  });
}

async function addRatePlan() {
  ratePlanError.value = "";
  ratePlanWriteNotice.value = "";
  if (!ratePlanForm.name.trim() || Number(ratePlanForm.baseDailyRent) < 0) {
    ratePlanError.value = "요금제 이름과 1박 기준가를 확인해 주세요.";
    return;
  }
  if (
    [ratePlanForm.defaultDeposit, ratePlanForm.defaultCleaningFee].some(
      (value) => !Number.isFinite(Number(value)) || Number(value) < 0,
    )
  ) {
    ratePlanError.value = "기본 보증금과 청소비는 0 이상이어야 합니다.";
    return;
  }
  if (
    ratePlanForm.validFrom &&
    ratePlanForm.validTo &&
    ratePlanForm.validFrom > ratePlanForm.validTo
  ) {
    ratePlanError.value = "적용 종료일은 시작일보다 빠를 수 없습니다.";
    return;
  }
  if (overlapsActiveRatePlan()) {
    ratePlanError.value =
      "같은 기간에 운영 중인 요금제가 있습니다. 겹치지 않는 기간을 선택하거나 작성 중 상태로 추가해 주세요.";
    return;
  }
  const stayRuleError = stayRuleValidationError(ratePlanForm.stayRules);
  if (stayRuleError) {
    ratePlanError.value = stayRuleError;
    return;
  }
  if (!$operatorAdapter || !roomType.value) return;

  isCreatingRatePlan.value = true;
  try {
    const created = await $operatorAdapter.createRatePlan({
      workspaceSlug: workspaceSlug.value,
      roomTypeId: roomType.value.id,
      ratePlan: {
        name: ratePlanForm.name.trim(),
        baseDailyRent: Number(ratePlanForm.baseDailyRent),
        defaultDeposit: Number(ratePlanForm.defaultDeposit),
        defaultCleaningFee: Number(ratePlanForm.defaultCleaningFee),
        defaultCheckInTime: ratePlanForm.defaultCheckInTime || null,
        defaultCheckOutTime: ratePlanForm.defaultCheckOutTime || null,
        status: ratePlanForm.status,
        validFrom: ratePlanForm.validFrom || null,
        validTo: ratePlanForm.validTo || null,
        stayRules: normalizeStayRules(ratePlanForm.stayRules),
      },
    });
    roomType.value.ratePlans = [...roomType.value.ratePlans, created];
    const sentRuleCount = ratePlanForm.stayRules.length;
    ratePlanWriteNotice.value = sentRuleCount
      ? `요금제와 체류 규칙 ${sentRuleCount}개를 생성 요청에 포함했습니다. 조회 API에는 stay_rules가 없어 저장값을 다시 표시하거나 검증할 수 없습니다.`
      : "요금제를 추가했습니다.";
    resetRatePlanForm();
  } catch (error) {
    ratePlanError.value = toErrorMessage(error, "요금제를 추가하지 못했습니다.");
  } finally {
    isCreatingRatePlan.value = false;
  }
}

const ratePlanPeriod = (ratePlan: OperatorRatePlan) =>
  ratePlan.validFrom || ratePlan.validTo
    ? `${ratePlan.validFrom ?? "시작일 없음"} ~ ${ratePlan.validTo ?? "종료일 없음"}`
    : "상시 적용";

onMounted(loadRoomType);
watch([workspaceSlug, () => props.roomTypeId], () => {
  if (import.meta.client) loadRoomType();
});
const { defaults: policyDefaults, warning: policyWarning } = useRatePlanDefaults(workspaceSlug, () => [ratePlanForm]);
</script>

<template>
  <section v-if="isLoading" class="page-state" aria-live="polite">
    <p v-if="policyWarning" role="alert">{{ policyWarning }}</p>
    <LoaderCircle class="spin" :size="22" aria-hidden="true" />
    <div><strong>객실 타입을 불러오는 중입니다.</strong><span>공통 구조, 시설, 요금제를 확인하고 있습니다.</span></div>
  </section>

  <section v-else-if="loadError" class="page-state error-state" role="alert">
    <AlertCircle :size="22" aria-hidden="true" />
    <div><strong>객실 타입을 불러오지 못했습니다.</strong><span>{{ loadError }}</span></div>
    <button type="button" @click="loadRoomType"><RefreshCw :size="14" aria-hidden="true" />다시 시도</button>
  </section>

  <section v-else-if="!roomType || !building" class="page-state empty-state">
    <BedDouble :size="24" aria-hidden="true" />
    <div><strong>객실 타입을 찾을 수 없습니다.</strong><span>삭제되었거나 현재 워크스페이스에 속하지 않은 객실 타입입니다.</span></div>
    <NuxtLink :to="{ path: operatorRoutes.roomTypes(workspaceSlug), query: building ? { buildingId: building.id } : {} }">판매 상품 목록</NuxtLink>
  </section>

  <div v-else class="builder">
    <aside class="builder-steps" aria-label="객실 타입 편집 섹션">
      <p class="eyebrow">Room type editor</p>
      <h2>판매 상품 설정</h2>
      <button v-for="(section, index) in sections" :key="section.id" type="button" class="step-button" :class="{ active: activeSection === section.id }" :aria-current="activeSection === section.id ? 'step' : undefined" @click="activeSection = section.id"><span>{{ String(index + 1).padStart(2, "0") }}</span>{{ section.label }}</button>
      <div class="completion"><div><span>필수 정보</span><strong>{{ completionPercent }}%</strong></div><div class="progress-track"><span :style="{ width: `${completionPercent}%` }" /></div></div>
    </aside>

    <form class="builder-form" @submit.prevent="handleSave">
      <header class="form-toolbar">
        <div><p class="eyebrow">{{ building.name }}</p><h1>{{ roomType.name }}</h1><p>객실 타입 공통값만 수정하며 실제 객실의 상태와 공개 여부는 변경하지 않습니다.</p></div>
        <button class="save-button" type="submit" :disabled="saveState === 'saving'"><Save :size="15" aria-hidden="true" />{{ saveState === "saving" ? "저장 중" : saveState === "saved" ? "저장됨" : "변경사항 저장" }}</button>
      </header>

      <section v-show="activeSection === 'basics'" class="form-section two-columns">
        <div class="field full"><label for="room-name">객실 타입 이름</label><input id="room-name" v-model="form.name" required maxlength="100" /></div>
        <div class="field full"><label for="building-name">소속 지점</label><input id="building-name" :value="building.name" disabled /><small class="help">객실 타입의 소속 지점은 변경할 수 없습니다.</small></div>
        <div class="field"><label for="capacity">최대 인원</label><input id="capacity" v-model.number="form.capacity" type="number" min="1" max="20" required /></div>
        <div class="field"><label for="area">전용 면적 (㎡)</label><input id="area" v-model.number="form.area" type="number" min="0" step="0.1" /></div>
        <div class="field"><label for="parking">주차 안내</label><input id="parking" v-model="form.parking" maxlength="240" placeholder="예: 사전 문의" /></div>
        <div class="field"><label for="direction">방향</label><input id="direction" v-model="form.direction" maxlength="120" placeholder="예: 남향" /></div>
      </section>

      <section v-show="activeSection === 'structure'" class="form-section">
        <div class="section-copy"><h2>구조와 가구</h2><p>기존 구조화 데이터를 손실하지 않도록 JSON 계약 그대로 편집합니다.</p></div>
        <div class="field full"><label for="furniture">가구 JSON</label><textarea id="furniture" v-model="form.furnitureJson" rows="9" spellcheck="false" placeholder='[{ "name": "퀸 침대" }]' /></div>
        <div class="field full"><label for="floor-plan">평면도 JSON</label><textarea id="floor-plan" v-model="form.floorPlanJson" rows="9" spellcheck="false" placeholder='{ "image_url": "https://..." }' /></div>
      </section>

      <section v-show="activeSection === 'facilities'" class="form-section">
        <div class="section-copy"><h2>시설과 추가 정보</h2><p>욕실 타입과 편의시설처럼 해당 타입의 모든 객실이 공유하는 정보입니다.</p></div>
        <div class="field full"><label for="facility">시설 JSON</label><textarea id="facility" v-model="form.facilityJson" rows="9" spellcheck="false" placeholder='[{ "name": "전용 욕실" }]' /></div>
        <div class="field full"><label for="room-info">추가 객실 정보 JSON</label><textarea id="room-info" v-model="form.roomInfoJson" rows="9" spellcheck="false" placeholder='{ "bath_type": "PRIVATE" }' /></div>
      </section>

      <section v-show="activeSection === 'rates'" class="form-section rate-section">
        <div class="section-copy"><h2>RatePlan</h2><p>기준가는 1박 단위입니다. 기존 요금제는 읽기 전용이며, 같은 기간의 운영 중 요금제는 중복 추가하지 않습니다.</p></div>
        <p class="api-limit">현재 RatePlan 조회 응답은 stay_rules를 반환하지 않습니다. 아래에서 체류 규칙을 생성 요청에 포함할 수 있지만, 저장 후 이 화면에서 규칙을 다시 불러오거나 서버 저장값을 검증할 수 없습니다.</p>
        <div v-if="roomType.ratePlans.length" class="rate-list">
          <article v-for="ratePlan in roomType.ratePlans" :key="ratePlan.id" class="rate-item"><header><strong>{{ ratePlan.name }}</strong><span>{{ ratePlan.status }}</span></header><dl><div><dt>1박 기준가</dt><dd>{{ formatWon(ratePlan.baseDailyRent) }}원</dd></div><div><dt>보증금</dt><dd>{{ formatWon(ratePlan.defaultDeposit) }}원</dd></div><div><dt>청소비</dt><dd>{{ formatWon(ratePlan.defaultCleaningFee) }}원</dd></div><div><dt>체크인 / 아웃</dt><dd>{{ ratePlan.defaultCheckInTime ?? "-" }} / {{ ratePlan.defaultCheckOutTime ?? "-" }}</dd></div></dl><small>{{ ratePlanPeriod(ratePlan) }}</small></article>
        </div>
        <p v-else class="no-rates">등록된 요금제가 없습니다.</p>
        <div class="new-rate">
          <h3><Plus :size="15" aria-hidden="true" />새 요금제 추가</h3>
          <div class="rate-fields">
            <div class="field full"><label for="rate-name">요금제 이름</label><input id="rate-name" v-model="ratePlanForm.name" maxlength="100" /></div>
            <div class="field"><label for="daily-rent">1박 기준가</label><input id="daily-rent" v-model.number="ratePlanForm.baseDailyRent" type="number" min="0" step="1000" /></div>
            <div class="field"><label for="rate-status">상태</label><select id="rate-status" v-model="ratePlanForm.status"><option value="ACTIVE">운영 중</option><option value="DRAFT">작성 중</option><option value="PAUSED">중지</option></select></div>
            <div class="field"><label for="deposit">기본 보증금</label><input id="deposit" v-model.number="ratePlanForm.defaultDeposit" type="number" min="0" step="10000" /></div>
            <div class="field"><label for="cleaning-fee">기본 청소비</label><input id="cleaning-fee" v-model.number="ratePlanForm.defaultCleaningFee" type="number" min="0" step="10000" /></div>
            <div class="field"><label for="check-in">체크인</label><input id="check-in" v-model="ratePlanForm.defaultCheckInTime" type="time" /></div>
            <div class="field"><label for="check-out">체크아웃</label><input id="check-out" v-model="ratePlanForm.defaultCheckOutTime" type="time" /></div>
            <div class="field"><label for="valid-from">적용 시작일</label><input id="valid-from" v-model="ratePlanForm.validFrom" type="date" /></div>
            <div class="field"><label for="valid-to">적용 종료일</label><input id="valid-to" v-model="ratePlanForm.validTo" type="date" /></div>
            <StayRuleEditor v-model="ratePlanForm.stayRules" />
          </div>
          <p v-if="ratePlanError" class="inline-error" role="alert">{{ ratePlanError }}</p>
          <p v-else-if="ratePlanWriteNotice" class="write-notice" role="status">{{ ratePlanWriteNotice }}</p>
          <button class="secondary-button" type="button" :disabled="isCreatingRatePlan" @click="addRatePlan"><Plus :size="14" aria-hidden="true" />{{ isCreatingRatePlan ? "추가 중" : "요금제 추가" }}</button>
        </div>
      </section>

      <p v-if="formError" class="form-error" role="alert"><AlertCircle :size="16" aria-hidden="true" />{{ formError }}</p>
      <p v-else-if="saveState === 'saved'" class="saved-message" role="status"><CheckCircle2 :size="16" aria-hidden="true" />판매 상품 정보를 저장했습니다.</p>
    </form>

    <aside class="preview-panel">
      <div class="preview-head"><span>판매 상품 요약</span><span>실데이터</span></div>
      <article class="product-preview"><div class="preview-icon"><BedDouble :size="28" aria-hidden="true" /></div><span class="preview-building">{{ building.name }}</span><h3>{{ form.name || "객실 타입 이름" }}</h3><div class="preview-spec"><span>최대 {{ form.capacity }}명</span><span>{{ form.area }}㎡</span><span v-if="form.direction">{{ form.direction }}</span></div><dl><div><dt>가구 항목</dt><dd>{{ roomType.furniture?.length ?? 0 }}개</dd></div><div><dt>시설 항목</dt><dd>{{ roomType.facility?.length ?? 0 }}개</dd></div></dl><div class="preview-price"><span>기준 일 요금</span><strong>{{ primaryRatePlan ? `${formatWon(primaryRatePlan.baseDailyRent)}원 / 1박` : "요금제 없음" }}</strong></div></article>
      <div class="preview-note"><strong>객실 override 없음</strong><p>이 화면의 변경은 같은 타입에 속한 실제 Room의 객실 번호, 층, 상태, 공개 여부를 덮어쓰지 않습니다.</p></div>
    </aside>
  </div>
</template>

<style scoped>
.page-state { display: flex; min-height: 150px; align-items: center; gap: 13px; padding: 24px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.page-state div { display: grid; flex: 1; gap: 5px; }
.page-state strong { color: var(--admin-ink); }
.page-state span { color: var(--admin-muted); font-size: 11px; }
.page-state button,
.page-state a { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; cursor: pointer; }
.error-state { border-color: #e9c9c2; color: #a33d32; background: #fff8f6; }
.spin { animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.builder { display: grid; grid-template-columns: 190px minmax(420px, 1fr) minmax(280px, 330px); min-height: calc(100vh - 82px); margin: -2px -22px -30px; color: var(--admin-charcoal); background: var(--admin-surface); }
.builder-steps,
.preview-panel { padding: 26px 22px; background: var(--admin-canvas); }
.builder-steps { border-right: 1px solid var(--admin-border); }
.eyebrow { margin: 0 0 7px; color: var(--admin-primary); font-size: 10px; font-weight: 800; text-transform: uppercase; }
.builder-steps h2 { margin: 0 0 22px; color: var(--admin-ink); font-size: 18px; }
.step-button { display: flex; width: 100%; align-items: center; gap: 10px; padding: 11px 8px; border: 0; border-radius: var(--admin-radius-control); color: var(--admin-muted); background: transparent; cursor: pointer; font: inherit; font-size: 12px; font-weight: 700; text-align: left; }
.step-button span { color: var(--admin-muted); font-size: 9px; }
.step-button:hover,
.step-button.active { color: var(--admin-primary); background: var(--admin-surface-soft); }
.completion { margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--admin-border); }
.completion > div:first-child { display: flex; justify-content: space-between; color: var(--admin-muted); font-size: 10px; }
.completion strong { color: var(--admin-primary); }
.progress-track { height: 5px; margin-top: 9px; overflow: hidden; border-radius: 99px; background: var(--admin-border); }
.progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--admin-primary); }
.builder-form { display: grid; min-width: 0; align-content: start; gap: 14px; padding: 28px 32px 50px; }
.form-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; padding-bottom: 10px; }
.form-toolbar h1 { margin: 0; color: var(--admin-ink); font-size: 27px; }
.form-toolbar p:last-child { margin: 7px 0 0; color: var(--admin-muted); font-size: 11px; }
.save-button,
.secondary-button { display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px; padding: 0 15px; border: 1px solid var(--admin-primary); border-radius: var(--admin-radius-control); color: #fff; background: var(--admin-primary); cursor: pointer; font: inherit; font-size: 11px; font-weight: 750; }
.save-button:disabled,
.secondary-button:disabled { cursor: wait; opacity: .6; }
.form-section { display: grid; gap: 18px; padding: 22px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.form-section.two-columns,
.rate-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.section-copy h2 { margin: 0; color: var(--admin-ink); font-size: 17px; }
.section-copy p { margin: 5px 0 0; color: var(--admin-muted); font-size: 10px; }
.field { display: grid; min-width: 0; gap: 7px; }
.field.full { grid-column: 1 / -1; }
.field label { color: var(--admin-charcoal); font-size: 11px; font-weight: 750; }
.field input,
.field textarea,
.field select { width: 100%; box-sizing: border-box; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); outline: 0; color: var(--admin-ink); background: #fff; font: inherit; font-size: 12px; }
.field input,
.field select { min-height: 42px; padding: 0 11px; }
.field textarea { resize: vertical; padding: 11px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; line-height: 1.55; }
.field input:focus,
.field textarea:focus,
.field select:focus { border-color: var(--admin-primary); box-shadow: 0 0 0 3px rgb(23 107 91 / 10%); }
.field input:disabled { color: var(--admin-muted); background: var(--admin-surface-soft); }
.help { color: var(--admin-muted); font-size: 9px; }
.rate-list { display: grid; gap: 9px; }
.rate-item { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.rate-item header { display: flex; justify-content: space-between; gap: 10px; }
.rate-item header strong { color: var(--admin-ink); }
.rate-item header span { color: var(--admin-primary); font-size: 9px; font-weight: 800; }
.rate-item dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin: 0; }
.rate-item dl > div { padding: 8px; border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.rate-item dt { color: var(--admin-muted); font-size: 9px; }
.rate-item dd { margin: 3px 0 0; color: var(--admin-charcoal); font-size: 10px; font-weight: 750; }
.rate-item > small,
.no-rates { margin: 0; color: var(--admin-muted); font-size: 9px; }
.api-limit,
.write-notice { margin: 0; padding: 10px; border: 1px solid #ead7ad; border-radius: var(--admin-radius-control); color: #755d28; background: #fff9e8; font-size: 10px; line-height: 1.55; }
.write-notice { border-color: #b9d7cb; color: #24584e; background: #eef7f3; }
.new-rate { display: grid; gap: 13px; padding-top: 18px; border-top: 1px solid var(--admin-border); }
.new-rate h3 { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--admin-ink); font-size: 13px; }
.rate-fields { display: grid; gap: 11px; }
.secondary-button { justify-self: end; }
.inline-error { margin: 0; color: #a33d32; font-size: 10px; }
.form-error,
.saved-message { display: flex; align-items: center; gap: 7px; margin: 0; padding: 12px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 11px; }
.saved-message { border-color: #b9d7cb; color: var(--admin-primary); background: #eef7f3; }
.preview-panel { min-width: 0; border-left: 1px solid var(--admin-border); }
.preview-head { display: flex; justify-content: space-between; margin-bottom: 15px; color: var(--admin-muted); font-size: 10px; font-weight: 750; }
.preview-head span:last-child { color: var(--admin-primary); }
.product-preview { padding: 18px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.preview-icon { display: grid; width: 56px; height: 56px; margin-bottom: 15px; place-items: center; border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-surface-soft); }
.preview-building { color: var(--admin-primary); font-size: 10px; font-weight: 750; }
.product-preview h3 { margin: 6px 0 12px; color: var(--admin-ink); font-size: 18px; }
.preview-spec { display: flex; flex-wrap: wrap; gap: 5px; }
.preview-spec span { padding: 5px 7px; border-radius: var(--admin-radius-control); color: var(--admin-muted); background: var(--admin-surface-soft); font-size: 9px; }
.product-preview dl { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin: 14px 0; }
.product-preview dl > div { padding: 9px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.product-preview dt { color: var(--admin-muted); font-size: 8px; }
.product-preview dd { margin: 3px 0 0; color: var(--admin-charcoal); font-size: 10px; font-weight: 750; }
.preview-price { display: grid; gap: 4px; padding-top: 13px; border-top: 1px solid var(--admin-border); }
.preview-price span { color: var(--admin-muted); font-size: 9px; }
.preview-price strong { color: var(--admin-ink); font-size: 13px; }
.preview-note { margin-top: 14px; padding: 13px; border-radius: var(--admin-radius-control); color: #685a37; background: #fff8e8; }
.preview-note strong { font-size: 10px; }
.preview-note p { margin: 5px 0 0; font-size: 9px; line-height: 1.55; }
@media (max-width: 1180px) { .builder { grid-template-columns: 180px minmax(420px, 1fr); } .preview-panel { display: none; } }
@media (max-width: 900px) { .builder { margin-inline: -18px; } }
@media (max-width: 760px) {
  .builder { display: block; margin: -2px -18px -18px; }
  .builder-steps { position: sticky; top: 58px; z-index: 8; display: flex; gap: 5px; overflow-x: auto; padding: 10px 12px; border-right: 0; border-bottom: 1px solid var(--admin-border); }
  .builder-steps .eyebrow,
  .builder-steps h2,
  .completion { display: none; }
  .step-button { width: auto; flex: 0 0 auto; padding: 9px 11px; }
  .builder-form { padding: 22px 16px 38px; }
  .form-toolbar { display: grid; }
  .save-button { width: 100%; }
  .form-section.two-columns,
  .rate-fields { grid-template-columns: 1fr; }
  .field.full { grid-column: auto; }
  .page-state { align-items: flex-start; flex-direction: column; }
}
</style>
