<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  BadgeDollarSign,
  BedDouble,
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  DoorOpen,
  Info,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Search,
  Users,
} from "@lucide/vue";
import type { OperatorPropertyAdapter, OperatorPropertySummary } from "~/adapters/operator/property-adapter";
import type {
  OperatorRateInventoryAdapter,
  RateInventoryItem,
  RateInventorySnapshot,
} from "~/adapters/operator/rate-inventory-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

type Filters = {
  buildingId: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
};

type OverrideForm = {
  date: string;
  dailyRentOverride: number | null;
  name: string;
  state: "idle" | "saving" | "saved";
  error: string;
};

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter, $rateInventoryAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
  $rateInventoryAdapter?: OperatorRateInventoryAdapter;
};

const todayInSeoul = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const form = reactive<Filters>({
  buildingId: "",
  checkInDate: todayInSeoul,
  checkOutDate: addDays(todayInSeoul, 30),
  guests: 1,
});
const buildings = ref<OperatorPropertySummary[]>([]);
const snapshot = ref<RateInventorySnapshot | null>(null);
const activeFilters = ref<Filters | null>(null);
const isInitializing = ref(true);
const isLoading = ref(false);
const loadError = ref("");
const filterError = ref("");
const overrideForms = reactive<Record<string, OverrideForm>>({});
let loadSequence = 0;

function firstQueryValue(value: unknown) {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

function isISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function addDays(value: string, amount: number) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function nightsBetween(start: string, end: string) {
  const startAt = Date.parse(`${start}T00:00:00Z`);
  const endAt = Date.parse(`${end}T00:00:00Z`);
  return Math.max(0, Math.round((endAt - startAt) / 86_400_000));
}

function routeFilters(): Partial<Filters> {
  const checkInDate = firstQueryValue(route.query.check_in);
  const checkOutDate = firstQueryValue(route.query.check_out);
  const guests = Number(firstQueryValue(route.query.guests));
  return {
    buildingId: firstQueryValue(route.query.building_id),
    ...(isISODate(checkInDate) ? { checkInDate } : {}),
    ...(isISODate(checkOutDate) ? { checkOutDate } : {}),
    ...(Number.isInteger(guests) && guests >= 1 && guests <= 20 ? { guests } : {}),
  };
}

function fillFormFromRoute() {
  const parsed = routeFilters();
  form.buildingId = buildings.value.some((building) => building.id === parsed.buildingId)
    ? parsed.buildingId ?? ""
    : buildings.value[0]?.id ?? "";
  form.checkInDate = parsed.checkInDate ?? todayInSeoul;
  form.checkOutDate = parsed.checkOutDate ?? addDays(form.checkInDate, 30);
  form.guests = parsed.guests ?? 1;
  if (form.checkOutDate <= form.checkInDate) {
    form.checkOutDate = addDays(form.checkInDate, 30);
  }
}

function validateFilters() {
  if (!form.buildingId) return "조회할 지점을 선택해 주세요.";
  if (!isISODate(form.checkInDate) || !isISODate(form.checkOutDate)) {
    return "체크인과 체크아웃 날짜를 확인해 주세요.";
  }
  if (form.checkInDate >= form.checkOutDate) {
    return "체크아웃은 체크인보다 늦어야 합니다.";
  }
  if (!Number.isInteger(Number(form.guests)) || Number(form.guests) < 1 || Number(form.guests) > 20) {
    return "인원은 1명에서 20명 사이로 입력해 주세요.";
  }
  return "";
}

async function syncQuery(filters: Filters) {
  await router.replace({
    query: {
      ...route.query,
      building_id: filters.buildingId,
      check_in: filters.checkInDate,
      check_out: filters.checkOutDate,
      guests: String(filters.guests),
    },
  });
}

async function loadInventory(filters: Filters, updateQuery = false) {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = "";
  filterError.value = "";
  if (updateQuery) await syncQuery(filters);
  try {
    if (!$rateInventoryAdapter) {
      throw new Error("요금·재고 데이터 연결을 초기화하지 못했습니다.");
    }
    const loaded = await $rateInventoryAdapter.getRateInventory(
      workspaceSlug.value,
      filters,
    );
    if (sequence !== loadSequence) return;
    for (const item of loaded.items) {
      ensureOverrideForm(item, filters.checkInDate);
    }
    snapshot.value = loaded;
    activeFilters.value = { ...filters };
  } catch (error) {
    if (sequence !== loadSequence) return;
    snapshot.value = null;
    loadError.value =
      error instanceof Error && error.message
        ? error.message
        : "요금·재고를 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
}

function ensureOverrideForm(item: RateInventoryItem, defaultDate: string) {
  const existing = overrideForms[item.roomTypeId];
  if (existing) return existing;
  const initialRate =
    item.defaultRatePlan?.baseDailyRent ?? item.baseDailyRent ?? null;
  overrideForms[item.roomTypeId] = {
    date: defaultDate,
    dailyRentOverride: initialRate,
    name: "",
    state: "idle",
    error: "",
  };
  return overrideForms[item.roomTypeId]!;
}

function overrideFormFor(item: RateInventoryItem) {
  return ensureOverrideForm(
    item,
    activeFilters.value?.checkInDate ?? form.checkInDate,
  );
}

async function submitRateOverride(item: RateInventoryItem) {
  const overrideForm = overrideFormFor(item);
  overrideForm.error = "";
  overrideForm.state = "idle";
  if (!item.ratePlanId) {
    overrideForm.error = "활성 RatePlan이 필요합니다.";
    return;
  }
  if (!isISODate(overrideForm.date)) {
    overrideForm.error = "날짜를 확인해 주세요.";
    return;
  }
  if (
    overrideForm.dailyRentOverride === null ||
    !Number.isFinite(Number(overrideForm.dailyRentOverride)) ||
    Number(overrideForm.dailyRentOverride) < 0
  ) {
    overrideForm.error = "0 이상의 1박 요금을 입력해 주세요.";
    return;
  }
  if (!$rateInventoryAdapter) {
    overrideForm.error = "요금·재고 데이터 연결을 초기화하지 못했습니다.";
    return;
  }
  overrideForm.state = "saving";
  try {
    await $rateInventoryAdapter.upsertRateCalendarDay({
      workspaceSlug: workspaceSlug.value,
      ratePlanId: item.ratePlanId,
      date: overrideForm.date,
      dailyRentOverride: Number(overrideForm.dailyRentOverride),
      name: overrideForm.name.trim() || null,
      status: "ACTIVE",
    });
    overrideForm.state = "saved";
    if (activeFilters.value) {
      await loadInventory(activeFilters.value, false);
    }
  } catch (error) {
    overrideForm.state = "idle";
    overrideForm.error =
      error instanceof Error && error.message
        ? error.message
        : "날짜별 요금을 저장하지 못했습니다.";
  }
}

async function initialize() {
  isInitializing.value = true;
  loadError.value = "";
  snapshot.value = null;
  buildings.value = [];
  try {
    if (!$operatorAdapter) throw new Error("지점 데이터 연결을 초기화하지 못했습니다.");
    buildings.value = [
      ...(await $operatorAdapter.listProperties(workspaceSlug.value)),
    ];
    fillFormFromRoute();
    if (buildings.value.length) {
      const filters = currentFormFilters();
      await loadInventory(filters, true);
    }
  } catch (error) {
    loadError.value =
      error instanceof Error && error.message
        ? error.message
        : "지점 목록을 불러오지 못했습니다.";
  } finally {
    isInitializing.value = false;
  }
}

function currentFormFilters(): Filters {
  return {
    buildingId: form.buildingId,
    checkInDate: form.checkInDate,
    checkOutDate: form.checkOutDate,
    guests: Number(form.guests),
  };
}

async function submitFilters() {
  filterError.value = validateFilters();
  if (filterError.value) return;
  await loadInventory(currentFormFilters(), true);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatMoney(value: number | null | undefined, currency = "KRW") {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "미설정";
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "KRW" ? 0 : 2,
  }).format(Number(value));
}

function availabilityCopy(item: RateInventoryItem) {
  const code = item.availabilityReason?.code;
  if (!code) {
    return `${item.availableRoomCount}실 예약 가능`;
  }
  return (
    item.availabilityReason?.message ??
    ({
      NO_PHYSICAL_ROOMS: "등록된 실제 객실 없음",
      NO_SALES_ENABLED_ROOMS: "판매 활성 객실 없음",
      GUEST_CAPACITY_EXCEEDED: "선택 인원이 정원을 초과함",
      NO_WHOLE_PERIOD_AVAILABILITY: "선택 기간 가용 객실 없음",
      NO_ACTIVE_RATE_PLAN: "적용 가능한 요금제 없음",
    } as Record<string, string>)[code ?? ""] ??
    "선택 조건에 예약 가능한 객실 없음"
  );
}

function availabilityTone(item: RateInventoryItem) {
  if (item.availabilityReason?.code === "NO_ACTIVE_RATE_PLAN") return "warning";
  if (!item.availabilityReason && item.availableRoomCount > 0) return "available";
  return "unavailable";
}

const selectedBuilding = computed(() =>
  buildings.value.find((building) => building.id === form.buildingId),
);
const items = computed(() => snapshot.value?.items ?? []);
const totalPhysical = computed(() =>
  items.value.reduce((sum, item) => sum + item.physicalRoomCount, 0),
);
const totalSalesEnabled = computed(() =>
  items.value.reduce((sum, item) => sum + item.salesEnabledRoomCount, 0),
);
const totalAvailable = computed(() =>
  items.value.reduce((sum, item) => sum + item.availableRoomCount, 0),
);
const activeNights = computed(() =>
  activeFilters.value
    ? nightsBetween(activeFilters.value.checkInDate, activeFilters.value.checkOutDate)
    : 0,
);
const activePeriodLabel = computed(() =>
  activeFilters.value
    ? `${formatDate(activeFilters.value.checkInDate)} → ${formatDate(activeFilters.value.checkOutDate)}`
    : "",
);

onMounted(initialize);
watch(workspaceSlug, () => {
  if (import.meta.client) void initialize();
});
</script>

<template>
  <div class="rate-inventory-page" :aria-busy="isLoading || isInitializing">
    <header class="page-header">
      <div>
        <p class="eyebrow">Pricing &amp; inventory</p>
        <h1>요금·재고</h1>
        <p>선택 기간의 서버 견적과 실제 Room 재고를 객실 타입별로 비교합니다.</p>
      </div>
      <span class="read-only-badge"><LockKeyhole :size="14" aria-hidden="true" />조회·예외 저장</span>
    </header>

    <aside class="scope-notice" aria-label="현재 지원 범위">
      <Info :size="18" aria-hidden="true" />
      <div>
        <strong>서버 견적과 날짜 예외를 함께 관리합니다.</strong>
        <p>RatePlan 조회와 신규 생성은 객실 타입에서 진행합니다. 이 화면에서는 선택 기간 재고를 확인하고, 활성 RatePlan의 일자별 Calendar override를 저장할 수 있습니다.</p>
      </div>
    </aside>

    <section class="filter-card" aria-labelledby="rate-filter-title">
      <div class="filter-heading">
        <div>
          <p class="eyebrow">Search conditions</p>
          <h2 id="rate-filter-title">조회 조건</h2>
        </div>
        <small v-if="snapshot">{{ snapshot.building.timezone }} 기준</small>
      </div>
      <form class="filters" @submit.prevent="submitFilters">
        <label class="building-field">
          <span><Building2 :size="13" aria-hidden="true" />지점</span>
          <select v-model="form.buildingId" :disabled="isInitializing || !buildings.length" required>
            <option value="" disabled>지점을 선택하세요</option>
            <option v-for="building in buildings" :key="building.id" :value="building.id">
              {{ building.name }} · {{ building.region || building.address }}
            </option>
          </select>
        </label>
        <label>
          <span><CalendarRange :size="13" aria-hidden="true" />체크인</span>
          <input v-model="form.checkInDate" type="date" required />
        </label>
        <label>
          <span><CalendarRange :size="13" aria-hidden="true" />체크아웃</span>
          <input v-model="form.checkOutDate" type="date" :min="addDays(form.checkInDate, 1)" required />
        </label>
        <label>
          <span><Users :size="13" aria-hidden="true" />인원</span>
          <input v-model.number="form.guests" type="number" min="1" max="20" inputmode="numeric" required />
        </label>
        <button type="submit" :disabled="isLoading || isInitializing || !buildings.length">
          <LoaderCircle v-if="isLoading" class="spin" :size="15" aria-hidden="true" />
          <Search v-else :size="15" aria-hidden="true" />
          {{ isLoading ? "조회 중" : "요금·재고 조회" }}
        </button>
      </form>
      <p v-if="filterError" class="filter-error" role="alert"><AlertCircle :size="14" aria-hidden="true" />{{ filterError }}</p>
      <p v-else-if="selectedBuilding" class="filter-help">선택 지점: {{ selectedBuilding.name }} · 체크아웃 날짜는 재고 점유에 포함하지 않습니다.</p>
    </section>

    <section v-if="isInitializing" class="state-panel" aria-live="polite">
      <LoaderCircle class="spin" :size="22" aria-hidden="true" />
      <div><strong>요금·재고 화면을 준비하고 있습니다.</strong><span>접근 가능한 지점과 기본 조회 기간을 확인합니다.</span></div>
    </section>

    <section v-else-if="loadError && !isLoading" class="state-panel error-state" role="alert">
      <AlertCircle :size="22" aria-hidden="true" />
      <div><strong>요금·재고를 불러오지 못했습니다.</strong><span>{{ loadError }}</span></div>
      <button type="button" @click="initialize"><RefreshCw :size="14" aria-hidden="true" />다시 시도</button>
    </section>

    <section v-else-if="!buildings.length" class="state-panel empty-state">
      <Building2 :size="24" aria-hidden="true" />
      <div><strong>먼저 지점을 등록해 주세요.</strong><span>요금과 재고는 실제 지점의 객실 타입과 Room을 기준으로 계산합니다.</span></div>
      <NuxtLink :to="operatorRoutes.buildingNew(workspaceSlug)">지점 등록</NuxtLink>
    </section>

    <template v-else-if="snapshot && activeFilters">
      <section class="summary-grid" aria-label="선택 기간 요금·재고 요약">
        <article>
          <span class="summary-icon"><CalendarRange :size="18" aria-hidden="true" /></span>
          <div><small>선택 기간</small><strong>{{ activeNights }}박</strong><p>{{ activePeriodLabel }}</p></div>
        </article>
        <article>
          <span class="summary-icon"><DoorOpen :size="18" aria-hidden="true" /></span>
          <div><small>물리 객실</small><strong>{{ totalPhysical }}실</strong><p>RETIRED 제외 · 관리 대상 객실</p></div>
        </article>
        <article>
          <span class="summary-icon"><CheckCircle2 :size="18" aria-hidden="true" /></span>
          <div><small>판매 활성</small><strong>{{ totalSalesEnabled }}실</strong><p>Room 판매 설정 기준</p></div>
        </article>
        <article class="summary-primary">
          <span class="summary-icon"><BedDouble :size="18" aria-hidden="true" /></span>
          <div><small>전 기간 가용</small><strong>{{ totalAvailable }}실</strong><p>{{ activeFilters.guests }}명 · 전체 숙박기간 기준</p></div>
        </article>
      </section>

      <section class="inventory-section" aria-labelledby="inventory-title">
        <header class="section-header">
          <div><p class="eyebrow">Room type comparison</p><h2 id="inventory-title">객실 타입별 서버 견적</h2><span>{{ snapshot.building.name }} · {{ snapshot.building.timezone }}</span></div>
          <NuxtLink :to="{ path: operatorRoutes.rooms(workspaceSlug), query: { building_id: activeFilters.buildingId, date: activeFilters.checkInDate, view: 'calendar' } }">
            객실 운영에서 일정 보기<ArrowRight :size="14" aria-hidden="true" />
          </NuxtLink>
        </header>

        <div v-if="items.length" class="inventory-list">
          <article v-for="item in items" :key="item.roomTypeId" class="inventory-card">
            <header class="card-header">
              <div>
                <span class="room-type-icon"><BedDouble :size="18" aria-hidden="true" /></span>
                <div><small>RoomType</small><h3>{{ item.roomTypeName }}</h3><p>최대 {{ item.capacity }}명</p></div>
              </div>
              <span class="availability-badge" :class="`is-${availabilityTone(item)}`">{{ availabilityCopy(item) }}</span>
            </header>

            <div class="card-metrics">
              <div><span>기본 1박가</span><strong>{{ formatMoney(item.defaultRatePlan?.baseDailyRent ?? item.baseDailyRent) }}</strong><small>{{ item.defaultRatePlan?.name ?? "활성 요금제 없음" }}</small></div>
              <div><span>{{ activeNights }}박 숙박 금액</span><strong>{{ formatMoney(item.quote?.accommodationTotalAmount, item.quote?.currency) }}</strong><small>보증금 제외 · 서버 계산</small></div>
              <div><span>물리 / 판매 활성</span><strong>{{ item.physicalRoomCount }} / {{ item.salesEnabledRoomCount }}실</strong><small>실제 Room 기준</small></div>
              <div><span>전 기간 가용</span><strong>{{ item.availableRoomCount }}실</strong><small>[체크인, 체크아웃) 기준</small></div>
            </div>

            <div class="availability-track" :aria-label="`${item.roomTypeName} 물리 객실 ${item.physicalRoomCount}실 중 선택 기간 가용 ${item.availableRoomCount}실`">
              <span :style="{ width: `${item.physicalRoomCount ? Math.min(100, item.availableRoomCount / item.physicalRoomCount * 100) : 0}%` }" />
            </div>

            <p v-if="item.availabilityReason" class="availability-reason">
              <AlertCircle :size="14" aria-hidden="true" />{{ availabilityCopy(item) }}
            </p>

            <details
              v-if="item.availableRoomCount > 0 || item.availableRooms.length > 0"
              class="available-room-details"
            >
              <summary>
                <span><DoorOpen :size="15" aria-hidden="true" />전 기간 가용 실물 객실</span>
                <span>{{ item.availableRooms.length }}실 확인<ChevronDown :size="14" aria-hidden="true" /></span>
              </summary>
              <div v-if="item.availableRooms.length" class="available-room-links">
                <NuxtLink
                  v-for="room in item.availableRooms"
                  :key="room.id"
                  :to="operatorRoutes.room(workspaceSlug, room.id)"
                >
                  <span>{{ room.roomNumber }}호</span>
                  <small>{{ room.floor ? `${room.floor}층` : "층 미지정" }}</small>
                  <ArrowRight :size="13" aria-hidden="true" />
                </NuxtLink>
              </div>
              <p v-else class="available-room-contract-note">
                서버 집계는 {{ item.availableRoomCount }}실이지만 개별 객실 목록이 응답에 없습니다.
              </p>
              <p
                v-if="item.availableRooms.length && item.availableRooms.length !== item.availableRoomCount"
                class="available-room-contract-note"
              >
                서버 집계 {{ item.availableRoomCount }}실 · 개별 응답 {{ item.availableRooms.length }}실로 차이가 있습니다.
              </p>
            </details>

            <details v-if="item.quote" class="quote-details">
              <summary><span><CircleDollarSign :size="15" aria-hidden="true" />견적 상세</span><span>{{ formatMoney(item.quote.totalChargeAmount, item.quote.currency) }}<ChevronDown :size="14" aria-hidden="true" /></span></summary>
              <dl>
                <div><dt>숙박료</dt><dd>{{ formatMoney(item.quote.rentAmount, item.quote.currency) }}</dd></div>
                <div v-if="item.quote.discountAmount"><dt>체류 할인</dt><dd class="discount">-{{ formatMoney(item.quote.discountAmount, item.quote.currency) }}</dd></div>
                <div><dt>관리비</dt><dd>{{ formatMoney(item.quote.managementFeeAmount, item.quote.currency) }}</dd></div>
                <div><dt>공과금</dt><dd>{{ formatMoney(item.quote.utilityAmount, item.quote.currency) }}</dd></div>
                <div><dt>청소비</dt><dd>{{ formatMoney(item.quote.cleaningFeeAmount, item.quote.currency) }}</dd></div>
                <div v-if="item.quote.additionalFeeAmount"><dt>추가 비용</dt><dd>{{ formatMoney(item.quote.additionalFeeAmount, item.quote.currency) }}</dd></div>
                <div v-if="item.quote.taxAmount"><dt>세금</dt><dd>{{ formatMoney(item.quote.taxAmount, item.quote.currency) }}</dd></div>
                <div class="subtotal"><dt>숙박 관련 합계</dt><dd>{{ formatMoney(item.quote.accommodationTotalAmount, item.quote.currency) }}</dd></div>
                <div><dt>보증금</dt><dd>{{ formatMoney(item.quote.depositAmount, item.quote.currency) }}</dd></div>
                <div class="total"><dt>총 청구 예정</dt><dd>{{ formatMoney(item.quote.totalChargeAmount, item.quote.currency) }}</dd></div>
              </dl>
            </details>
            <div v-else class="no-quote"><BadgeDollarSign :size="17" aria-hidden="true" /><div><strong>서버 견적 없음</strong><span>{{ availabilityCopy(item) }}</span></div></div>

            <footer class="card-footer">
              <div class="rate-meta">
                <span v-if="item.defaultRatePlan">{{ item.defaultRatePlan.status }} · {{ item.defaultRatePlan.validFrom ?? "시작일 없음" }} ~ {{ item.defaultRatePlan.validTo ?? "종료일 없음" }}</span>
                <span v-else>RatePlan을 등록해야 서버 견적을 계산할 수 있습니다.</span>
              </div>
              <div class="card-actions">
                <details v-if="item.ratePlanId" class="override-editor">
                  <summary>날짜 예외 저장<ChevronDown :size="13" aria-hidden="true" /></summary>
                  <form @submit.prevent="submitRateOverride(item)">
                    <label>
                      <span>날짜</span>
                      <input v-model="overrideFormFor(item).date" type="date" required />
                    </label>
                    <label>
                      <span>1박 요금 override</span>
                      <input
                        v-model.number="overrideFormFor(item).dailyRentOverride"
                        type="number"
                        min="0"
                        step="1000"
                        required
                      />
                    </label>
                    <label>
                      <span>메모</span>
                      <input v-model.trim="overrideFormFor(item).name" maxlength="80" placeholder="성수기, 프로모션" />
                    </label>
                    <p v-if="overrideFormFor(item).error" class="override-error">{{ overrideFormFor(item).error }}</p>
                    <p v-else-if="overrideFormFor(item).state === 'saved'" class="override-success">저장했습니다.</p>
                    <button type="submit" :disabled="overrideFormFor(item).state === 'saving'">
                      {{ overrideFormFor(item).state === "saving" ? "저장 중" : "예외 저장" }}
                    </button>
                  </form>
                </details>
                <span v-else><LockKeyhole :size="13" aria-hidden="true" />활성 RatePlan 필요</span>
                <NuxtLink :to="{ path: operatorRoutes.roomType(workspaceSlug, item.roomTypeId), query: { buildingId: activeFilters.buildingId } }">
                  RatePlan 조회·추가<ArrowRight :size="13" aria-hidden="true" />
                </NuxtLink>
              </div>
            </footer>
          </article>
        </div>

        <div v-else class="results-empty">
          <BedDouble :size="25" aria-hidden="true" />
          <strong>표시할 객실 타입이 없습니다.</strong>
          <p>선택 지점에 객실 타입을 등록한 뒤 기본 RatePlan과 실제 Room을 연결해 주세요.</p>
          <NuxtLink :to="{ path: operatorRoutes.roomTypeNew(workspaceSlug), query: { buildingId: activeFilters.buildingId } }">객실 타입 등록</NuxtLink>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.rate-inventory-page { display: grid; max-width: 1440px; margin: 0 auto; gap: 16px; color: var(--admin-charcoal); }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 10px 2px 2px; }
.eyebrow { margin: 0 0 6px; color: var(--admin-primary); font-size: 12px; font-weight: 850; letter-spacing: .11em; text-transform: uppercase; }
.page-header h1 { margin: 0; color: var(--admin-ink); font-size: clamp(26px, 3vw, 34px); letter-spacing: -.035em; }
.page-header > div > p:last-child { max-width: 680px; margin: 8px 0 0; color: var(--admin-muted); font-size: 12px; line-height: 1.6; }
.read-only-badge { display: inline-flex; min-height: 32px; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-status); color: var(--admin-muted); background: var(--admin-canvas); font-size: 12px; font-weight: 750; }
.scope-notice { display: flex; align-items: flex-start; gap: 11px; padding: 14px 16px; border: 1px solid #d7e5e0; border-radius: var(--admin-radius-card); color: var(--admin-primary); background: #f0f7f4; }
.scope-notice div { display: grid; gap: 4px; }
.scope-notice strong { color: var(--admin-sidebar); font-size: 13px; }
.scope-notice p { margin: 0; color: #536b64; font-size: 12px; line-height: 1.55; }
.filter-card { display: grid; gap: 13px; padding: 18px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.filter-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.filter-heading h2,
.section-header h2 { margin: 0; color: var(--admin-ink); font-size: 17px; }
.filter-heading small { padding: 5px 8px; border-radius: var(--admin-radius-status); color: var(--admin-primary); background: var(--admin-surface-soft); font-size: 12px; font-weight: 750; }
.filters { display: grid; grid-template-columns: minmax(220px, 1.4fr) repeat(3, minmax(135px, .8fr)) auto; gap: 10px; align-items: end; }
.filters label { display: grid; min-width: 0; gap: 6px; }
.filters label > span { display: flex; align-items: center; gap: 5px; color: var(--admin-muted); font-size: 12px; font-weight: 750; }
.filters select,
.filters input { width: 100%; min-height: 42px; box-sizing: border-box; padding: 0 11px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); outline: none; color: var(--admin-ink); background: #fff; font: inherit; font-size: 13px; }
.filters select:focus,
.filters input:focus { border-color: var(--admin-primary); box-shadow: 0 0 0 3px rgb(23 107 91 / 11%); }
.filters button,
.state-panel button,
.state-panel a,
.results-empty a { display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px; padding: 0 15px; border: 1px solid var(--admin-primary); border-radius: var(--admin-radius-control); color: #fff; background: var(--admin-primary); font: inherit; font-size: 13px; font-weight: 780; text-decoration: none; cursor: pointer; }
.filters button:hover,
.state-panel button:hover,
.state-panel a:hover,
.results-empty a:hover { background: var(--admin-primary-hover); }
.filters button:disabled { cursor: wait; opacity: .58; }
.filter-help,
.filter-error { display: flex; align-items: center; gap: 5px; margin: 0; color: var(--admin-muted); font-size: 12px; }
.filter-error { color: #a33d32; }
.state-panel { display: flex; min-height: 138px; box-sizing: border-box; align-items: center; gap: 13px; padding: 24px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.state-panel > div { display: grid; flex: 1; gap: 4px; }
.state-panel strong { color: var(--admin-ink); font-size: 12px; }
.state-panel span { color: var(--admin-muted); font-size: 12px; }
.error-state { border-color: #ebccc5; color: #a33d32; background: #fff9f7; }
.empty-state { color: var(--admin-muted); }
.spin { animation: spin .85s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.summary-grid article { display: flex; min-width: 0; align-items: flex-start; gap: 11px; padding: 15px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.summary-icon { display: grid; width: 34px; height: 34px; flex: 0 0 auto; place-items: center; border-radius: 9px; color: var(--admin-primary); background: var(--admin-surface-soft); }
.summary-grid article > div { display: grid; min-width: 0; gap: 3px; }
.summary-grid small { color: var(--admin-muted); font-size: 12px; font-weight: 700; }
.summary-grid strong { color: var(--admin-ink); font-size: 20px; letter-spacing: -.03em; }
.summary-grid p { overflow: hidden; margin: 0; color: var(--admin-muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.summary-grid .summary-primary { border-color: #b9d7cd; background: #f1f8f5; }
.summary-primary .summary-icon { color: #fff; background: var(--admin-primary); }
.inventory-section { display: grid; gap: 13px; }
.section-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding: 7px 2px 0; }
.section-header > div > span { display: block; margin-top: 5px; color: var(--admin-muted); font-size: 12px; }
.section-header > a { display: inline-flex; min-height: 36px; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-canvas); font-size: 12px; font-weight: 750; text-decoration: none; }
.inventory-list { display: grid; gap: 11px; }
.inventory-card { overflow: hidden; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 16px 17px 13px; border-bottom: 1px solid var(--admin-border); }
.card-header > div { display: flex; align-items: center; gap: 10px; }
.room-type-icon { display: grid; width: 36px; height: 36px; flex: 0 0 auto; place-items: center; border-radius: 10px; color: var(--admin-primary); background: var(--admin-surface-soft); }
.card-header small { color: var(--admin-muted); font-size: 11px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; }
.card-header h3 { margin: 2px 0 0; color: var(--admin-ink); font-size: 14px; }
.card-header p { margin: 3px 0 0; color: var(--admin-muted); font-size: 12px; }
.availability-badge { display: inline-flex; min-height: 28px; align-items: center; padding: 0 9px; border-radius: var(--admin-radius-status); font-size: 12px; font-weight: 800; }
.availability-badge.is-available { color: #12604f; background: #e5f4ee; }
.availability-badge.is-warning { color: #80600d; background: #fff2c9; }
.availability-badge.is-unavailable { color: #8b443d; background: #fce9e5; }
.card-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--admin-border); }
.card-metrics > div { display: grid; min-width: 0; gap: 4px; padding: 14px 17px; background: var(--admin-canvas); }
.card-metrics span { color: var(--admin-muted); font-size: 12px; }
.card-metrics strong { overflow: hidden; color: var(--admin-ink); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.card-metrics small { color: var(--admin-muted); font-size: 11px; }
.availability-track { height: 4px; overflow: hidden; background: var(--admin-surface); }
.availability-track span { display: block; height: 100%; border-radius: 0 99px 99px 0; background: var(--admin-primary); }
.availability-reason { display: flex; align-items: center; gap: 6px; margin: 0; padding: 10px 17px; border-bottom: 1px solid #f0e1dd; color: #915047; background: #fffaf8; font-size: 12px; }
.available-room-details { border-bottom: 1px solid var(--admin-border); }
.available-room-details summary { display: flex; min-height: 45px; box-sizing: border-box; align-items: center; justify-content: space-between; gap: 12px; padding: 0 17px; color: var(--admin-charcoal); background: #f7faf9; font-size: 12px; font-weight: 750; cursor: pointer; list-style: none; }
.available-room-details summary::-webkit-details-marker { display: none; }
.available-room-details summary span { display: inline-flex; align-items: center; gap: 6px; }
.available-room-details[open] summary svg:last-child { transform: rotate(180deg); }
.available-room-links { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 17px; }
.available-room-links a { display: inline-flex; min-height: 34px; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid var(--admin-border); border-radius: 9px; color: var(--admin-primary); background: var(--admin-canvas); font-size: 11px; font-weight: 800; text-decoration: none; }
.available-room-links a:hover { border-color: var(--admin-primary); background: var(--admin-surface-soft); }
.available-room-links small { color: var(--admin-muted); font-size: 10px; font-weight: 650; }
.available-room-contract-note { margin: 0; padding: 10px 17px; color: #8b611c; background: #fff9ed; font-size: 11px; }
.quote-details { border-bottom: 1px solid var(--admin-border); }
.quote-details summary { display: flex; min-height: 45px; box-sizing: border-box; align-items: center; justify-content: space-between; gap: 12px; padding: 0 17px; color: var(--admin-charcoal); background: var(--admin-surface-soft); font-size: 12px; font-weight: 750; cursor: pointer; list-style: none; }
.quote-details summary::-webkit-details-marker { display: none; }
.quote-details summary span { display: inline-flex; align-items: center; gap: 6px; }
.quote-details[open] summary svg:last-child { transform: rotate(180deg); }
.quote-details dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 22px; margin: 0; padding: 12px 17px 15px; }
.quote-details dl > div { display: flex; justify-content: space-between; gap: 10px; padding: 7px 0; border-bottom: 1px dashed var(--admin-border); }
.quote-details dt { color: var(--admin-muted); font-size: 12px; }
.quote-details dd { margin: 0; color: var(--admin-charcoal); font-size: 12px; font-weight: 700; }
.quote-details .discount { color: var(--admin-primary); }
.quote-details .subtotal,
.quote-details .total { border-bottom-style: solid; font-weight: 800; }
.quote-details .total { color: var(--admin-ink); }
.no-quote { display: flex; align-items: center; gap: 9px; padding: 13px 17px; border-bottom: 1px solid var(--admin-border); color: #90701d; background: #fffaf0; }
.no-quote div { display: grid; gap: 2px; }
.no-quote strong { font-size: 12px; }
.no-quote span { color: #806f43; font-size: 11px; }
.card-footer { display: flex; min-height: 48px; box-sizing: border-box; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 17px; }
.rate-meta { min-width: 0; color: var(--admin-muted); font-size: 11px; }
.card-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.card-actions > span,
.card-actions > a { display: inline-flex; min-height: 32px; align-items: center; gap: 5px; padding: 0 8px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-muted); background: var(--admin-surface-soft); font-size: 11px; font-weight: 730; text-decoration: none; }
.card-actions > a { color: var(--admin-primary); background: var(--admin-canvas); }
.card-actions > a:hover,
.section-header > a:hover { border-color: var(--admin-primary); }
.override-editor { position: relative; }
.override-editor summary { display: inline-flex; min-height: 32px; align-items: center; gap: 5px; padding: 0 8px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-canvas); font-size: 11px; font-weight: 750; cursor: pointer; list-style: none; }
.override-editor summary::-webkit-details-marker { display: none; }
.override-editor[open] summary { border-color: var(--admin-primary); background: var(--admin-surface-soft); }
.override-editor[open] summary svg { transform: rotate(180deg); }
.override-editor form { position: absolute; z-index: 5; right: 0; bottom: 38px; display: grid; width: min(320px, 82vw); gap: 9px; padding: 12px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); box-shadow: 0 16px 40px rgb(20 40 35 / 14%); }
.override-editor label { display: grid; gap: 5px; color: var(--admin-muted); font-size: 10px; font-weight: 760; }
.override-editor input { min-height: 34px; box-sizing: border-box; padding: 0 9px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-ink); background: #fff; font: inherit; font-size: 12px; }
.override-editor button { min-height: 34px; border: 1px solid var(--admin-primary); border-radius: var(--admin-radius-control); color: #fff; background: var(--admin-primary); cursor: pointer; font: inherit; font-size: 11px; font-weight: 800; }
.override-editor button:disabled { cursor: wait; opacity: .62; }
.override-error,
.override-success { margin: 0; font-size: 11px; line-height: 1.4; }
.override-error { color: #a33d32; }
.override-success { color: var(--admin-primary); }
.results-empty { display: grid; min-height: 220px; place-items: center; align-content: center; gap: 8px; padding: 28px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-card); color: var(--admin-muted); background: var(--admin-canvas); text-align: center; }
.results-empty strong { color: var(--admin-ink); font-size: 12px; }
.results-empty p { max-width: 480px; margin: 0 0 5px; font-size: 12px; line-height: 1.6; }
.filters button:focus-visible,
.state-panel button:focus-visible,
.state-panel a:focus-visible,
.results-empty a:focus-visible,
.section-header > a:focus-visible,
.card-actions > a:focus-visible,
.quote-details summary:focus-visible,
.available-room-details summary:focus-visible,
.available-room-links a:focus-visible { outline: 3px solid rgb(23 107 91 / 30%); outline-offset: 2px; }
@media (max-width: 1120px) {
  .filters { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .building-field { grid-column: span 2; }
  .filters button { grid-column: span 2; }
  .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .rate-inventory-page { gap: 13px; }
  .page-header { display: grid; }
  .read-only-badge { justify-self: start; }
  .scope-notice { padding: 13px; }
  .filter-card { padding: 15px; }
  .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .building-field,
  .filters button { grid-column: 1 / -1; }
  .summary-grid { grid-template-columns: 1fr 1fr; }
  .summary-grid article { padding: 13px; }
  .section-header { align-items: flex-start; flex-direction: column; }
  .card-header { align-items: flex-start; flex-direction: column; }
  .card-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .quote-details dl { grid-template-columns: 1fr; }
  .card-footer { align-items: flex-start; flex-direction: column; }
  .card-actions { width: 100%; justify-content: flex-start; }
}
@media (max-width: 430px) {
  .filters,
  .summary-grid,
  .card-metrics { grid-template-columns: 1fr; }
  .filters label,
  .building-field,
  .filters button { grid-column: auto; }
  .summary-grid p { white-space: normal; }
}
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
