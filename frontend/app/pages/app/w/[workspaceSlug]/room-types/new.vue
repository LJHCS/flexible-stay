<script setup lang="ts">
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Save,
} from "@lucide/vue";
import type {
  OperatorJsonList,
  OperatorJsonObject,
  OperatorPropertyAdapter,
  OperatorPropertySummary,
  OperatorRoomType,
  OperatorStayRuleDraft,
  OperatorStructuredValue,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import StayRuleEditor from "~/features/operator/room-types/components/StayRuleEditor.vue";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "새 판매 상품 | Flexible Stay" });

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

const buildings = ref<OperatorPropertySummary[]>([]);
const createdRoomType = ref<OperatorRoomType | null>(null);
const isLoading = ref(true);
const loadError = ref("");
const isSaving = ref(false);
const formError = ref("");
const submittedStayRuleCount = ref(0);
const scopedBuildingId = computed(() =>
  typeof route.query.buildingId === "string"
    ? route.query.buildingId.trim()
    : "",
);
const isBuildingScoped = computed(() => Boolean(scopedBuildingId.value));

const form = reactive({
  name: "",
  buildingId:
    typeof route.query.buildingId === "string" ? route.query.buildingId : "",
  capacity: 1,
  area: 18,
  parking: "",
  direction: "",
  furnitureJson: "",
  facilityJson: "",
  floorPlanJson: "",
  roomInfoJson: "",
  createRatePlan: true,
  ratePlanName: "기본 일 요금",
  baseDailyRent: 0,
  defaultDeposit: 0,
  defaultCleaningFee: 0,
  defaultCheckInTime: "15:00",
  defaultCheckOutTime: "11:00",
  ratePlanStatus: "ACTIVE",
  validFrom: "",
  validTo: "",
  stayRules: [] as OperatorStayRuleDraft[],
});

const selectedBuilding = computed(() =>
  buildings.value.find((building) => building.id === form.buildingId) ?? null,
);
const roomTypeListRoute = computed(() => ({
  path: operatorRoutes.roomTypes(workspaceSlug.value),
  query: isBuildingScoped.value
    ? {
        buildingId: scopedBuildingId.value,
        ...(route.query.setup === "1" ? { setup: "1" } : {}),
      }
    : undefined,
}));

const toErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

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
    const overrideFields: Array<[string, unknown]> = [
      ["보증금", rule.depositOverride],
      ["청소비", rule.cleaningFeeOverride],
    ];
    for (const [field, value] of overrideFields) {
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

async function loadBuildings() {
  isLoading.value = true;
  loadError.value = "";
  try {
    if (!$operatorAdapter) throw new Error("데이터 어댑터를 불러오지 못했습니다.");
    const loadedBuildings = [
      ...(await $operatorAdapter.listProperties(workspaceSlug.value)),
    ];
    if (isBuildingScoped.value) {
      const matchedBuilding = loadedBuildings.find(
        (building) => building.id === scopedBuildingId.value,
      );
      if (!matchedBuilding) {
        throw new Error("선택한 지점을 찾을 수 없습니다.");
      }
      buildings.value = [matchedBuilding];
      form.buildingId = matchedBuilding.id;
    } else {
      buildings.value = loadedBuildings;
      if (!buildings.value.some((building) => building.id === form.buildingId)) {
        form.buildingId = buildings.value[0]?.id ?? "";
      }
    }
  } catch (error) {
    buildings.value = [];
    loadError.value = toErrorMessage(error, "지점 목록을 불러오지 못했습니다.");
  } finally {
    isLoading.value = false;
  }
}

async function submit() {
  formError.value = "";
  if (!form.buildingId) {
    formError.value = "소속 지점을 선택해 주세요.";
    return;
  }
  if (!form.name.trim() || Number(form.capacity) < 1) {
    formError.value = "객실 타입 이름과 최대 인원을 확인해 주세요.";
    return;
  }
  if (form.createRatePlan && (!form.ratePlanName.trim() || Number(form.baseDailyRent) < 0)) {
    formError.value = "요금제 이름과 1박 기준가를 확인해 주세요.";
    return;
  }
  if (
    form.createRatePlan &&
    [form.defaultDeposit, form.defaultCleaningFee].some(
      (value) => !Number.isFinite(Number(value)) || Number(value) < 0,
    )
  ) {
    formError.value = "기본 보증금과 청소비는 0 이상이어야 합니다.";
    return;
  }
  if (form.createRatePlan && form.validFrom && form.validTo && form.validFrom > form.validTo) {
    formError.value = "적용 종료일은 시작일보다 빠를 수 없습니다.";
    return;
  }
  const stayRuleError = form.createRatePlan
    ? stayRuleValidationError(form.stayRules)
    : "";
  if (stayRuleError) {
    formError.value = stayRuleError;
    return;
  }
  if (!$operatorAdapter) return;

  isSaving.value = true;
  try {
    createdRoomType.value = await $operatorAdapter.createRoomType({
      workspaceSlug: workspaceSlug.value,
      buildingId: form.buildingId,
      roomType: {
        name: form.name.trim(),
        capacity: Number(form.capacity),
        parking: form.parking.trim() || null,
        direction: form.direction.trim() || null,
        area: form.area === null || form.area === undefined ? null : Number(form.area),
        furniture: parseJsonList("가구", form.furnitureJson),
        facility: parseJsonList("시설", form.facilityJson),
        floorPlan: parseStructuredValue(form.floorPlanJson),
        roomInfo: parseJsonObject("추가 객실 정보", form.roomInfoJson),
      },
      ratePlan: form.createRatePlan
        ? {
            name: form.ratePlanName.trim(),
            baseDailyRent: Number(form.baseDailyRent),
            defaultDeposit: Number(form.defaultDeposit),
            defaultCleaningFee: Number(form.defaultCleaningFee),
            defaultCheckInTime: form.defaultCheckInTime || null,
            defaultCheckOutTime: form.defaultCheckOutTime || null,
            status: form.ratePlanStatus,
            validFrom: form.validFrom || null,
            validTo: form.validTo || null,
            stayRules: normalizeStayRules(form.stayRules),
          }
        : null,
    });
    submittedStayRuleCount.value = form.createRatePlan
      ? form.stayRules.length
      : 0;
  } catch (error) {
    formError.value = toErrorMessage(error, "객실 타입을 등록하지 못했습니다.");
  } finally {
    isSaving.value = false;
  }
}

onMounted(loadBuildings);
watch([workspaceSlug, scopedBuildingId], loadBuildings);
const { warning: policyWarning } = useRatePlanDefaults(workspaceSlug, () => [form]);
</script>

<template>
  <div class="new-type-page">
    <p v-if="policyWarning" role="alert">{{ policyWarning }}</p>
    <header class="page-head">
      <div>
        <NuxtLink :to="roomTypeListRoute">
          {{ selectedBuilding ? `${selectedBuilding.name} 판매 상품으로 돌아가기` : "판매 상품 관리로 돌아가기" }}
        </NuxtLink>
        <p class="eyebrow">New room type</p>
        <h1>새 판매 상품</h1>
        <p>동일한 유형의 객실이 공유할 구조, 시설, 기준 일 요금을 등록합니다.</p>
      </div>
    </header>

    <section v-if="isLoading" class="state-panel" aria-live="polite">
      <LoaderCircle class="spin" :size="20" aria-hidden="true" />
      <div><strong>지점 목록을 불러오는 중입니다.</strong><span>객실 타입을 등록할 소속 지점을 확인하고 있습니다.</span></div>
    </section>

    <section v-else-if="loadError" class="state-panel error-state" role="alert">
      <AlertCircle :size="20" aria-hidden="true" />
      <div><strong>지점 목록을 불러오지 못했습니다.</strong><span>{{ loadError }}</span></div>
      <button type="button" @click="loadBuildings"><RefreshCw :size="14" aria-hidden="true" />다시 시도</button>
    </section>

    <section v-else-if="!buildings.length" class="empty-state">
      <BedDouble :size="25" aria-hidden="true" />
      <strong>먼저 지점을 등록해 주세요.</strong>
      <p>객실 타입은 반드시 하나의 지점에 속합니다.</p>
      <NuxtLink :to="operatorRoutes.buildingNew(workspaceSlug)">지점 초기 등록</NuxtLink>
    </section>

    <section v-else-if="createdRoomType" class="success" role="status">
      <CheckCircle2 :size="22" aria-hidden="true" />
      <div>
        <strong>{{ createdRoomType.name }} 등록을 완료했습니다.</strong>
        <p>판매 상품 정보와 선택한 기준 일 요금이 저장되었습니다.</p>
        <p v-if="submittedStayRuleCount">
          체류 규칙 {{ submittedStayRuleCount }}개를 생성 요청에 포함했습니다. 현재 조회 API에는 stay_rules가 없어 저장값을 다시 표시하거나 검증할 수 없습니다.
        </p>
      </div>
      <div class="success-actions">
        <NuxtLink
          v-if="route.query.setup === '1'"
          :to="{ path: operatorRoutes.building(workspaceSlug, createdRoomType.buildingId), query: { setup: '1' } }"
        >
          지점 설정 계속
        </NuxtLink>
        <NuxtLink :to="{ path: operatorRoutes.roomType(workspaceSlug, createdRoomType.id), query: { buildingId: createdRoomType.buildingId } }">상품 상세 보기</NuxtLink>
      </div>
    </section>

    <form v-else class="type-form" @submit.prevent="submit">
      <section class="form-card">
        <div class="section-title"><p class="eyebrow">Sales product</p><h2>판매 상품 기본 정보</h2><span>실제 객실 번호나 층별 override는 이 화면에서 다루지 않습니다.</span></div>
        <div class="fields">
          <label class="full"><span>객실 타입 이름</span><input v-model="form.name" required maxlength="100" placeholder="예: 스탠다드 스튜디오" /></label>
          <label v-if="isBuildingScoped" class="full"><span>소속 지점</span><input :value="selectedBuilding?.name" disabled /><small class="help">지점 상세에서 선택한 소속 지점으로 고정됩니다.</small></label>
          <label v-else class="full"><span>소속 지점</span><select v-model="form.buildingId" required><option v-for="building in buildings" :key="building.id" :value="building.id">{{ building.name }} · {{ building.region || building.address }}</option></select></label>
          <label><span>최대 인원</span><input v-model.number="form.capacity" type="number" min="1" max="20" required /></label>
          <label><span>전용 면적 (㎡)</span><input v-model.number="form.area" type="number" min="0" step="0.1" /></label>
          <label><span>주차 안내</span><input v-model="form.parking" maxlength="240" placeholder="예: 사전 문의" /></label>
          <label><span>방향</span><input v-model="form.direction" maxlength="120" placeholder="예: 남향" /></label>
        </div>
      </section>

      <section class="form-card">
        <div class="section-title"><p class="eyebrow">Structure & facilities</p><h2>공통 구조와 시설</h2><span>계약의 구조화 필드를 그대로 보존하기 위해 JSON 객체 배열로 입력합니다.</span></div>
        <div class="fields json-fields">
          <label><span>가구</span><textarea v-model="form.furnitureJson" rows="7" spellcheck="false" placeholder='[{ "name": "퀸 침대" }, { "name": "책상" }]' /></label>
          <label><span>시설</span><textarea v-model="form.facilityJson" rows="7" spellcheck="false" placeholder='[{ "name": "전용 욕실" }]' /></label>
          <label><span>평면도</span><textarea v-model="form.floorPlanJson" rows="7" spellcheck="false" placeholder='{ "image_url": "https://..." }' /></label>
          <label><span>추가 객실 정보</span><textarea v-model="form.roomInfoJson" rows="7" spellcheck="false" placeholder='{ "bath_type": "PRIVATE" }' /></label>
        </div>
      </section>

      <section class="form-card rate-card">
        <div class="section-title"><p class="eyebrow">Rate plan</p><h2>초기 요금제</h2><span>날짜별 견적 계산에 사용하는 1박 기준가입니다.</span></div>
        <label class="toggle"><input v-model="form.createRatePlan" type="checkbox" /><span>객실 타입과 함께 초기 요금제 생성</span></label>
        <div v-if="form.createRatePlan" class="fields">
          <label class="full"><span>요금제 이름</span><input v-model="form.ratePlanName" required maxlength="100" /></label>
          <label><span>1박 기준가</span><div class="money"><input v-model.number="form.baseDailyRent" type="number" min="0" step="1000" required /><span>원</span></div></label>
          <label><span>기본 보증금</span><div class="money"><input v-model.number="form.defaultDeposit" type="number" min="0" step="10000" /><span>원</span></div></label>
          <label><span>기본 청소비</span><div class="money"><input v-model.number="form.defaultCleaningFee" type="number" min="0" step="10000" /><span>원</span></div></label>
          <label><span>상태</span><select v-model="form.ratePlanStatus"><option value="ACTIVE">운영 중</option><option value="DRAFT">작성 중</option><option value="PAUSED">중지</option></select></label>
          <label><span>기본 체크인</span><input v-model="form.defaultCheckInTime" type="time" /></label>
          <label><span>기본 체크아웃</span><input v-model="form.defaultCheckOutTime" type="time" /></label>
          <label><span>적용 시작일</span><input v-model="form.validFrom" type="date" /></label>
          <label><span>적용 종료일</span><input v-model="form.validTo" type="date" /></label>
          <StayRuleEditor v-model="form.stayRules" />
        </div>
      </section>

      <p v-if="formError" class="form-error" role="alert"><AlertCircle :size="16" aria-hidden="true" />{{ formError }}</p>
      <footer class="actions"><NuxtLink :to="roomTypeListRoute">취소</NuxtLink><button type="submit" :disabled="isSaving"><Save :size="15" aria-hidden="true" />{{ isSaving ? "등록 중" : "판매 상품 등록" }}</button></footer>
    </form>
  </div>
</template>

<style scoped>
.new-type-page,
.type-form { display: grid; gap: 18px; max-width: 980px; color: var(--admin-charcoal); }
.page-head a { color: var(--admin-primary); font-size: 11px; font-weight: 750; text-decoration: none; }
.eyebrow { margin: 9px 0 6px; color: var(--admin-primary); font-size: 10px; font-weight: 800; text-transform: uppercase; }
h1,
h2,
p { margin: 0; }
h1 { color: var(--admin-ink); font-size: 32px; font-weight: 720; }
.page-head p:last-child { margin-top: 7px; color: var(--admin-muted); font-size: 12px; }
.state-panel,
.success { display: flex; min-height: 110px; align-items: center; gap: 12px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.state-panel div,
.success div { display: grid; flex: 1; gap: 4px; }
.success .success-actions { display: flex; flex: 0 0 auto; gap: 7px; }
.state-panel strong,
.success strong { color: var(--admin-ink); }
.state-panel span,
.success p { color: var(--admin-muted); font-size: 11px; }
.state-panel button,
.success a,
.empty-state a,
.actions a,
.actions button { display: inline-flex; min-height: 40px; box-sizing: border-box; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; cursor: pointer; }
.error-state { border-color: #e9c9c2; color: #a33d32; background: #fff8f6; }
.spin { animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.success { border-color: #b9d7cb; background: #eef7f3; }
.success a,
.empty-state a,
.actions button { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.empty-state { display: grid; justify-items: start; gap: 9px; padding: 28px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.empty-state strong { color: var(--admin-ink); }
.empty-state p { color: var(--admin-muted); font-size: 11px; }
.form-card { display: grid; gap: 18px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.section-title h2 { color: var(--admin-ink); font-size: 18px; }
.section-title > span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 10px; }
.fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
label { display: grid; min-width: 0; gap: 7px; }
label.full { grid-column: 1 / -1; }
label > span { color: var(--admin-charcoal); font-size: 11px; font-weight: 750; }
.help { color: var(--admin-muted); font-size: 10px; font-weight: 500; }
input,
select,
textarea { width: 100%; box-sizing: border-box; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); outline: 0; color: var(--admin-ink); background: #fff; font: inherit; font-size: 12px; }
input,
select { min-height: 42px; padding: 0 11px; }
textarea { resize: vertical; padding: 11px; line-height: 1.55; }
input:disabled { color: var(--admin-charcoal); background: var(--admin-surface-soft); cursor: not-allowed; }
.json-fields textarea { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; }
input:focus,
select:focus,
textarea:focus { border-color: var(--admin-primary); box-shadow: 0 0 0 3px rgb(23 107 91 / 10%); }
.toggle { display: flex; align-items: center; gap: 8px; padding: 12px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.toggle input { width: 17px; min-height: 17px; accent-color: var(--admin-primary); }
.money { position: relative; }
.money input { padding-right: 38px; }
.money span { position: absolute; top: 50%; right: 11px; color: var(--admin-muted); font-size: 10px; transform: translateY(-50%); }
.form-error { display: flex; align-items: center; gap: 7px; padding: 12px; border: 1px solid #e9c9c2; border-radius: var(--admin-radius-control); color: #a33d32; background: #fff8f6; font-size: 11px; }
.actions { display: flex; justify-content: flex-end; gap: 8px; padding: 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.actions button:disabled { cursor: wait; opacity: .6; }
@media (max-width: 700px) {
  .fields { grid-template-columns: 1fr; }
  label.full { grid-column: auto; }
  .state-panel,
  .success { align-items: flex-start; flex-direction: column; }
  .success .success-actions { width: 100%; flex-direction: column; }
  .state-panel button,
  .success a,
  .actions a,
  .actions button { width: 100%; }
  .actions { flex-direction: column-reverse; }
}
</style>
