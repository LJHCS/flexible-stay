<script setup lang="ts">
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import type { OperatorRateInventoryAdapter, RateInventoryItem, RateInventorySnapshot } from "~/adapters/operator/rate-inventory-adapter";
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import { createDefaultStayPeriod } from "~/adapters/consumer/stay-adapter";
import {
  clearBookingIdempotencyKey,
  fingerprintBookingRequest,
  getOrCreateBookingIdempotencyKey,
} from "~/features/consumer/booking/idempotency";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import { formatKrw } from "~/utils/format-currency";

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter, $rateInventoryAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter: OperatorPropertyAdapter & OperatorReservationAdapter;
  $rateInventoryAdapter: OperatorRateInventoryAdapter;
};
const defaultPeriod = createDefaultStayPeriod();
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const queryValue = (value: unknown) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim() ? candidate : null;
};
const isValidIsoDate = (value: string) => {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const requestedRoomId = queryValue(route.query.room_id);
const requestedCheckIn = queryValue(route.query.check_in);
const requestedCheckOut = queryValue(route.query.check_out);
const initialCheckIn = requestedCheckIn && isValidIsoDate(requestedCheckIn) ? requestedCheckIn : defaultPeriod.checkIn;
const initialCheckOut = requestedCheckOut && isValidIsoDate(requestedCheckOut) && requestedCheckOut > initialCheckIn
  ? requestedCheckOut
  : defaultPeriod.checkOut;

const properties = ref<Awaited<ReturnType<OperatorPropertyAdapter["listProperties"]>>>([]);
const snapshot = ref<RateInventorySnapshot | null>(null);
const isInitializing = ref(true);
const isCheckingInventory = ref(false);
const isSubmitting = ref(false);
const loadError = ref<string | null>(null);
const inventoryError = ref<string | null>(null);
const submitError = ref<string | null>(null);
const prefillMessage = ref<string | null>(null);

const form = reactive({
  buildingId: "",
  roomTypeId: "",
  checkIn: initialCheckIn,
  checkOut: initialCheckOut,
  guests: 1,
  guestName: "",
  phone: "",
  email: "",
  nationality: "",
  dateOfBirth: "",
  source: "OPERATOR_MANUAL",
  externalReservationId: "",
  message: "",
});

type ErrorField = "buildingId" | "roomTypeId" | "checkIn" | "checkOut" | "guests" | "guestName" | "phone" | "email" | "source";
const errors = reactive<Record<ErrorField, string>>({
  buildingId: "",
  roomTypeId: "",
  checkIn: "",
  checkOut: "",
  guests: "",
  guestName: "",
  phone: "",
  email: "",
  source: "",
});

const selectedProperty = computed(() => properties.value.find((item) => item.id === form.buildingId) ?? null);
const inventoryMatchesForm = computed(() => Boolean(
  snapshot.value &&
  snapshot.value.building.id === form.buildingId &&
  snapshot.value.checkInDate === form.checkIn &&
  snapshot.value.checkOutDate === form.checkOut &&
  snapshot.value.guests === Number(form.guests),
));
const inventoryItems = computed(() => inventoryMatchesForm.value ? snapshot.value?.items ?? [] : []);
const selectedItem = computed<RateInventoryItem | null>(() =>
  inventoryItems.value.find((item) => item.roomTypeId === form.roomTypeId) ?? null,
);
const isBookableItem = (item: RateInventoryItem) =>
  item.availableRoomCount > 0 && Boolean(item.ratePlanId && item.quote);

const clearErrors = () => {
  for (const key of Object.keys(errors) as ErrorField[]) errors[key] = "";
};

const validateSearch = () => {
  errors.buildingId = form.buildingId ? "" : "지점을 선택해 주세요.";
  errors.checkIn = isValidIsoDate(form.checkIn) ? "" : "올바른 입주일을 선택해 주세요.";
  errors.checkOut = isValidIsoDate(form.checkOut) && form.checkOut > form.checkIn
    ? ""
    : "퇴실일은 입주일보다 늦어야 합니다.";
  errors.guests = Number.isInteger(Number(form.guests)) && Number(form.guests) > 0
    ? ""
    : "인원은 1명 이상이어야 합니다.";
  return !errors.buildingId && !errors.checkIn && !errors.checkOut && !errors.guests;
};

const checkInventory = async (preferredRoomTypeId?: string | null) => {
  inventoryError.value = null;
  submitError.value = null;
  if (!validateSearch()) return;
  isCheckingInventory.value = true;
  try {
    const loaded = await $rateInventoryAdapter.getRateInventory(workspaceSlug.value, {
      buildingId: form.buildingId,
      checkInDate: form.checkIn,
      checkOutDate: form.checkOut,
      guests: Number(form.guests),
    });
    snapshot.value = loaded;
    const preferred = preferredRoomTypeId
      ? loaded.items.find((item) => item.roomTypeId === preferredRoomTypeId && isBookableItem(item))
      : null;
    const current = loaded.items.find((item) => item.roomTypeId === form.roomTypeId && isBookableItem(item));
    form.roomTypeId = (preferred ?? current ?? loaded.items.find(isBookableItem))?.roomTypeId ?? "";
    errors.roomTypeId = form.roomTypeId ? "" : "선택 기간에 접수 가능한 객실 타입이 없습니다.";
  } catch (error) {
    snapshot.value = null;
    form.roomTypeId = "";
    inventoryError.value = error instanceof Error ? error.message : "재고와 요금을 확인하지 못했습니다.";
  } finally {
    isCheckingInventory.value = false;
  }
};

const initialize = async () => {
  isInitializing.value = true;
  loadError.value = null;
  try {
    properties.value = await $operatorAdapter.listProperties(workspaceSlug.value);
    form.buildingId = properties.value[0]?.id ?? "";
    let preferredRoomTypeId: string | null = null;
    if (requestedRoomId) {
      for (const property of properties.value) {
        const room = (await $operatorAdapter.listRooms(workspaceSlug.value, property.id))
          .find((candidate) => candidate.id === requestedRoomId);
        if (!room) continue;
        form.buildingId = property.id;
        preferredRoomTypeId = room.roomTypeId;
        prefillMessage.value = `${room.roomNumber}호와 같은 객실 타입을 미리 선택했습니다. 현재 API는 특정 호실을 고정하지 않으며 서버가 가용 객실을 배정합니다.`;
        break;
      }
      if (!preferredRoomTypeId) {
        prefillMessage.value = "요청한 객실을 찾지 못해 지점의 가용 객실 타입을 표시합니다.";
      }
    }
    if (form.buildingId) await checkInventory(preferredRoomTypeId);
  } catch (error) {
    properties.value = [];
    loadError.value = error instanceof Error ? error.message : "예약 접수 화면을 준비하지 못했습니다.";
  } finally {
    isInitializing.value = false;
  }
};

const validateSubmit = () => {
  clearErrors();
  validateSearch();
  if (!inventoryMatchesForm.value) errors.roomTypeId = "현재 조건으로 재고·요금을 다시 확인해 주세요.";
  else if (!selectedItem.value || !isBookableItem(selectedItem.value)) errors.roomTypeId = "접수 가능한 객실 타입을 선택해 주세요.";
  if (!form.guestName.trim()) errors.guestName = "입주자 이름을 입력해 주세요.";
  if (!form.phone.trim()) errors.phone = "연락처를 입력해 주세요.";
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = "올바른 이메일 형식으로 입력해 주세요.";
  if (!form.source.trim()) errors.source = "예약 출처를 입력해 주세요.";
  return Object.values(errors).every((message) => !message);
};

const handleSubmit = async () => {
  submitError.value = null;
  if (!validateSubmit() || !selectedItem.value?.ratePlanId) return;
  isSubmitting.value = true;
  try {
    const request = {
      workspaceSlug: workspaceSlug.value,
      roomTypeId: selectedItem.value.roomTypeId,
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      guests: Number(form.guests),
      guest: {
        name: form.guestName.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        nationality: form.nationality.trim() || null,
        dateOfBirth: form.dateOfBirth || null,
      },
      ratePlanId: selectedItem.value.ratePlanId,
      source: form.source.trim(),
      externalReservationId: form.externalReservationId.trim() || null,
      message: form.message.trim() || null,
    };
    const fingerprint = await fingerprintBookingRequest(request);
    const idempotencyKey = getOrCreateBookingIdempotencyKey(fingerprint);
    const created = await $operatorAdapter.createReservation({ ...request, idempotencyKey });
    await navigateTo(operatorRoutes.reservation(workspaceSlug.value, created.id));
    clearBookingIdempotencyKey(fingerprint);
  } catch (error) {
    submitError.value = error instanceof Error ? error.message : "예약 요청을 접수하지 못했습니다.";
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(initialize);
</script>

<template>
  <div class="new-reservation-page">
    <header class="page-intro">
      <div>
        <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)" class="back-link">예약 관리로 돌아가기</NuxtLink>
        <p class="eyebrow">Reservation request</p>
        <h1>예약 요청 접수</h1>
        <p>운영자가 고객을 대신해 기간 견적을 확인하고 예약 요청을 접수합니다.</p>
      </div>
    </header>

    <section class="scope-notice" aria-label="접수 범위 안내">
      <strong>접수 후 바로 확정되지 않습니다.</strong>
      <span>서버가 가용 호실을 자동 배정해 REQUESTED 상태와 임시 HOLD를 생성합니다. 승인 전에는 확정 예약이 아닙니다.</span>
    </section>
    <section v-if="prefillMessage" class="prefill-notice" role="status">{{ prefillMessage }}</section>

    <section v-if="isInitializing" class="state-card" aria-live="polite">예약 가능한 지점과 요금제를 불러오고 있습니다.</section>
    <section v-else-if="loadError" class="state-card state-card--error" role="alert">
      <strong>화면을 준비하지 못했습니다.</strong><span>{{ loadError }}</span><button type="button" @click="initialize">다시 시도</button>
    </section>
    <section v-else-if="properties.length === 0" class="state-card">
      <strong>접수할 지점이 없습니다.</strong><span>먼저 지점과 객실 타입, 요금제를 등록해 주세요.</span>
      <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 관리로 이동</NuxtLink>
    </section>

    <div v-else class="reservation-form-layout">
      <form class="reservation-form" novalidate @submit.prevent="handleSubmit">
        <fieldset>
          <legend>재고·요금 확인</legend>
          <label>
            <span>지점 <b aria-hidden="true">*</b></span>
            <select v-model="form.buildingId" :aria-invalid="Boolean(errors.buildingId)">
              <option value="">지점을 선택하세요</option>
              <option v-for="property in properties" :key="property.id" :value="property.id">{{ property.name }} · {{ property.region }}</option>
            </select>
            <small v-if="errors.buildingId" class="error">{{ errors.buildingId }}</small>
          </label>
          <div class="field-grid field-grid--two">
            <label>
              <span>입주일 <b aria-hidden="true">*</b></span>
              <input v-model="form.checkIn" type="date" :aria-invalid="Boolean(errors.checkIn)" />
              <small v-if="errors.checkIn" class="error">{{ errors.checkIn }}</small>
            </label>
            <label>
              <span>퇴실일 <b aria-hidden="true">*</b></span>
              <input v-model="form.checkOut" type="date" :min="form.checkIn || undefined" :aria-invalid="Boolean(errors.checkOut)" />
              <small v-if="errors.checkOut" class="error">{{ errors.checkOut }}</small>
            </label>
          </div>
          <div class="inventory-row">
            <label>
              <span>인원 <b aria-hidden="true">*</b></span>
              <input v-model.number="form.guests" type="number" min="1" max="20" inputmode="numeric" :aria-invalid="Boolean(errors.guests)" />
              <small v-if="errors.guests" class="error">{{ errors.guests }}</small>
            </label>
            <button type="button" :disabled="isCheckingInventory" @click="checkInventory()">{{ isCheckingInventory ? "확인 중…" : "재고·요금 확인" }}</button>
          </div>
          <p v-if="inventoryError" class="inline-error" role="alert">{{ inventoryError }}</p>
          <label>
            <span>객실 타입 <b aria-hidden="true">*</b></span>
            <select v-model="form.roomTypeId" :disabled="!inventoryMatchesForm" :aria-invalid="Boolean(errors.roomTypeId)">
              <option value="">접수 가능한 객실 타입을 선택하세요</option>
              <option v-for="item in inventoryItems" :key="item.roomTypeId" :value="item.roomTypeId" :disabled="!isBookableItem(item)">
                {{ item.roomTypeName }} · {{ item.availableRoomCount }}실 가용{{ item.availabilityReason ? ` · ${item.availabilityReason.message}` : "" }}
              </option>
            </select>
            <small v-if="errors.roomTypeId" class="error">{{ errors.roomTypeId }}</small>
          </label>
        </fieldset>

        <fieldset>
          <legend>입주자 정보</legend>
          <div class="field-grid field-grid--two">
            <label><span>입주자 이름 <b aria-hidden="true">*</b></span><input v-model="form.guestName" type="text" autocomplete="name" :aria-invalid="Boolean(errors.guestName)" placeholder="예: 김지호" /><small v-if="errors.guestName" class="error">{{ errors.guestName }}</small></label>
            <label><span>연락처 <b aria-hidden="true">*</b></span><input v-model="form.phone" type="tel" autocomplete="tel" :aria-invalid="Boolean(errors.phone)" placeholder="010-0000-0000" /><small v-if="errors.phone" class="error">{{ errors.phone }}</small></label>
          </div>
          <div class="field-grid field-grid--two">
            <label><span>이메일</span><input v-model="form.email" type="email" autocomplete="email" :aria-invalid="Boolean(errors.email)" placeholder="guest@example.com" /><small v-if="errors.email" class="error">{{ errors.email }}</small></label>
            <label><span>국적</span><input v-model="form.nationality" type="text" autocomplete="country-name" placeholder="예: 대한민국" /></label>
          </div>
          <label><span>생년월일</span><input v-model="form.dateOfBirth" type="date" /></label>
          <label><span>고객 요청사항</span><textarea v-model="form.message" rows="4" placeholder="입주 준비나 고객 요청사항을 입력하세요." /></label>
          <p class="field-note">연락처·국적·생년월일은 예약 요청 생성에만 사용됩니다. 현재 운영자 고객 조회 API에서는 다시 불러올 수 없습니다.</p>
        </fieldset>

        <fieldset>
          <legend>예약 출처·연동 정보</legend>
          <div class="field-grid field-grid--two">
            <label>
              <span>예약 출처 <b aria-hidden="true">*</b></span>
              <input
                v-model="form.source"
                type="text"
                list="operator-reservation-source-options"
                :aria-invalid="Boolean(errors.source)"
                placeholder="예: OPERATOR_MANUAL"
              />
              <datalist id="operator-reservation-source-options">
                <option value="OPERATOR_MANUAL" />
                <option value="FLEXIBLE_STAY_MARKETPLACE" />
                <option value="DIRECT" />
                <option value="PARTNER" />
                <option value="OTA" />
              </datalist>
              <small v-if="errors.source" class="error">{{ errors.source }}</small>
            </label>
            <label>
              <span>외부 예약 ID</span>
              <input
                v-model="form.externalReservationId"
                type="text"
                autocomplete="off"
                placeholder="제휴 채널의 예약 번호"
              />
            </label>
          </div>
          <p class="field-note">외부 예약 ID가 없다면 비워 두세요. 접수 결과의 출처와 외부 ID는 예약 상세에서 다시 확인할 수 있습니다.</p>
        </fieldset>

        <p v-if="submitError" class="submit-error" role="alert">{{ submitError }}</p>
        <footer class="form-actions">
          <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)" class="secondary-action">취소</NuxtLink>
          <button type="submit" :disabled="isSubmitting || !selectedItem || !isBookableItem(selectedItem)">{{ isSubmitting ? "접수 중…" : "예약 요청 접수" }}</button>
        </footer>
      </form>

      <aside class="reservation-summary" aria-label="예약 요청 요약">
        <span>REQUEST SUMMARY</span>
        <dl>
          <div><dt>지점</dt><dd>{{ selectedProperty?.name ?? "선택 전" }}</dd></div>
          <div><dt>객실 타입</dt><dd>{{ selectedItem?.roomTypeName ?? "재고 확인 전" }}</dd></div>
          <div><dt>이용 기간</dt><dd>{{ form.checkIn }}<br />{{ form.checkOut }} · {{ form.guests }}명</dd></div>
          <div><dt>전 기간 가용</dt><dd>{{ selectedItem ? `${selectedItem.availableRoomCount}실` : "확인 전" }}</dd></div>
          <template v-if="selectedItem?.quote">
            <div><dt>{{ selectedItem.quote.nights }}박 이용금액</dt><dd>{{ formatKrw(selectedItem.quote.accommodationTotalAmount) }}</dd></div>
            <div><dt>보증금</dt><dd>{{ formatKrw(selectedItem.quote.depositAmount) }}</dd></div>
            <div class="summary-total"><dt>요청 총액</dt><dd>{{ formatKrw(selectedItem.quote.totalChargeAmount) }}</dd></div>
          </template>
          <div><dt>입주자</dt><dd>{{ form.guestName || "입력 전" }}</dd></div>
          <div><dt>예약 출처</dt><dd>{{ form.source || "입력 전" }}</dd></div>
          <div v-if="form.externalReservationId"><dt>외부 예약 ID</dt><dd>{{ form.externalReservationId }}</dd></div>
        </dl>
        <p>접수 시점에 서버가 가격과 재고를 다시 검증합니다. 표시된 물리 호실을 직접 지정하지 않습니다.</p>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.new-reservation-page {
  display: grid;
  gap: 20px;
  max-width: 1120px;
  margin: 0 auto;
}

.page-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.back-link {
  display: inline-flex;
  margin-bottom: 18px;
  color: #65716d;
  font-size: 11px;
  font-weight: 750;
  text-decoration: none;
}

.back-link:hover {
  color: #176b5b;
}

.eyebrow {
  margin: 0 0 7px;
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: #6f7a76;
  font-size: 13px;
}

.scope-notice,
.prefill-notice,
.prefill-warning {
  display: flex;
  gap: 8px;
  padding: 13px 15px;
  border: 1px solid #ead7aa;
  border-radius: 12px;
  background: #fff8e8;
  color: #765f28;
  font-size: 11px;
}

.scope-notice strong {
  flex: 0 0 auto;
}

.state-card {
  display: grid;
  justify-items: start;
  gap: 7px;
  padding: 24px;
  border: 1px solid #dde3e0;
  border-radius: 16px;
  background: #fff;
  color: #65716d;
  font-size: 12px;
}

.state-card--error {
  border-color: #ecd2c8;
  background: #fff8f5;
}

.state-card button,
.state-card a {
  min-height: 36px;
  margin-top: 5px;
  padding: 0 12px;
  border: 1px solid #176b5b;
  border-radius: 8px;
  color: #176b5b;
  background: #fff;
  cursor: pointer;
  font: inherit;
  font-weight: 800;
  line-height: 34px;
  text-decoration: none;
}

.prefill-notice {
  border-color: #cfe0da;
  background: #eef6f3;
  color: #386156;
}

.prefill-warning {
  border-color: #ecd2c8;
  background: #fff3ef;
  color: #845044;
}

.reservation-form-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  align-items: start;
  gap: 20px;
}

.reservation-form,
.reservation-summary {
  border: 1px solid #dde3e0;
  border-radius: 16px;
  background: #fff;
}

.reservation-form {
  overflow: hidden;
}

fieldset {
  display: grid;
  min-width: 0;
  gap: 17px;
  margin: 0;
  padding: 24px;
  border: 0;
  border-bottom: 1px solid #e5e9e7;
}

legend {
  width: 100%;
  margin: 0 0 4px;
  padding: 0;
  color: #26332f;
  font-size: 15px;
  font-weight: 800;
}

.field-grid {
  display: grid;
  gap: 15px;
}

.field-grid--two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.inventory-row {
  display: grid;
  grid-template-columns: minmax(130px, 0.4fr) minmax(150px, 0.6fr);
  align-items: end;
  gap: 15px;
}

.inventory-row > button {
  min-height: 42px;
  border: 1px solid #176b5b;
  border-radius: 9px;
  color: #fff;
  background: #176b5b;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
}

label {
  display: grid;
  gap: 7px;
  min-width: 0;
  color: #53605b;
  font-size: 11px;
  font-weight: 750;
}

label b {
  color: #b35b48;
}

input,
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #d8dfdc;
  border-radius: 9px;
  background: #fff;
  color: #26332f;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
}

input,
select {
  min-height: 42px;
  padding: 0 12px;
}

textarea {
  resize: vertical;
  padding: 11px 12px;
  line-height: 1.55;
}

input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  border-color: #176b5b;
  outline: 3px solid rgb(23 107 91 / 12%);
}

[aria-invalid="true"] {
  border-color: #b35b48;
}

.error {
  color: #a44735;
  font-size: 10px;
  font-weight: 650;
}

.inline-error,
.submit-error {
  margin: 0;
  padding: 11px 13px;
  border: 1px solid #ecd2c8;
  border-radius: 9px;
  color: #845044;
  background: #fff3ef;
  font-size: 10px;
  line-height: 1.55;
}

.submit-error {
  margin: 20px 24px 0;
}

.field-note {
  margin: -3px 0 0;
  color: #798581;
  font-size: 10px;
  line-height: 1.65;
}

.validation-success {
  display: grid;
  gap: 4px;
  margin: 20px 24px 0;
  padding: 13px 14px;
  border: 1px solid #cfe0da;
  border-radius: 10px;
  background: #eef6f3;
  color: #386156;
  font-size: 11px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 20px 24px;
}

.form-actions button,
.secondary-action {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 0 15px;
  border-radius: 9px;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  text-decoration: none;
}

.secondary-action {
  border: 1px solid #d8dfdc;
  background: #fff;
  color: #65716d;
}

.form-actions button {
  border: 1px solid #176b5b;
  background: #176b5b;
  color: #fff;
  cursor: pointer;
}

.form-actions button:hover {
  border-color: #0f584b;
  background: #0f584b;
}

.form-actions button:disabled,
.inventory-row > button:disabled {
  border-color: #cfd8d5;
  color: #8c9692;
  background: #edf1ef;
  cursor: not-allowed;
}

.reservation-summary {
  position: sticky;
  top: 24px;
  padding: 20px;
}

.reservation-summary > span {
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.08em;
}

.reservation-summary dl {
  display: grid;
  gap: 0;
  margin: 14px 0 0;
}

.reservation-summary dl > div {
  display: grid;
  gap: 5px;
  padding: 13px 0;
  border-top: 1px solid #e7ebe9;
}

.reservation-summary dt {
  color: #8b9491;
  font-size: 9px;
}

.reservation-summary dd {
  margin: 0;
  color: #34423d;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.6;
}

.reservation-summary .summary-total dd {
  color: #176b5b;
  font-size: 14px;
}

.reservation-summary p {
  margin: 14px 0 0;
  color: #8b9491;
  font-size: 10px;
  line-height: 1.6;
}

@media (max-width: 820px) {
  .reservation-form-layout {
    grid-template-columns: 1fr;
  }

  .reservation-summary {
    position: static;
    grid-row: 1;
  }
}

@media (max-width: 620px) {
  .scope-notice {
    display: grid;
  }

  .field-grid--two,
  .inventory-row {
    grid-template-columns: 1fr;
  }

  fieldset,
  .form-actions {
    padding-right: 18px;
    padding-left: 18px;
  }

  .form-actions > * {
    flex: 1;
  }
}
</style>
