<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();

const roomOptions = [
  { id: "room-401", label: "진성빌딩 · 스탠다드 401" },
  { id: "room-402", label: "진성빌딩 · 스탠다드 402" },
  { id: "room-403", label: "진성빌딩 · 컴팩트 403" },
  { id: "room-404", label: "진성빌딩 · 코너 404" },
  { id: "room-301", label: "진성빌딩 · 가든 301" },
  { id: "room-302", label: "진성빌딩 · 스탠다드 302" },
  { id: "room-303", label: "진성빌딩 · 컴팩트 303" },
  { id: "room-304", label: "진성빌딩 · 코너 304" },
  { id: "room-201", label: "진성빌딩 · 스탠다드 201" },
  { id: "room-202", label: "진성빌딩 · 가든 202" },
  { id: "room-203", label: "진성빌딩 · 컴팩트 203" },
  { id: "room-204", label: "진성빌딩 · 스탠다드 204" },
] as const;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toSingleQueryValue = (value: unknown) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" ? candidate : null;
};

const isValidIsoDate = (value: string) => {
  if (!ISO_DATE_PATTERN.test(value)) return false;

  const [yearPart, monthPart, dayPart] = value.split("-");
  if (!yearPart || !monthPart || !dayPart) return false;

  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const requestedRoomId = toSingleQueryValue(route.query.room_id);
const requestedCheckIn = toSingleQueryValue(route.query.check_in);
const requestedCheckOut = toSingleQueryValue(route.query.check_out);

const initialRoomId = roomOptions.some((room) => room.id === requestedRoomId)
  ? requestedRoomId ?? ""
  : "";
const initialCheckIn =
  requestedCheckIn && isValidIsoDate(requestedCheckIn)
    ? requestedCheckIn
    : "";
const validRequestedCheckOut =
  requestedCheckOut && isValidIsoDate(requestedCheckOut)
    ? requestedCheckOut
    : "";
const initialCheckOut =
  validRequestedCheckOut &&
  (!initialCheckIn || validRequestedCheckOut > initialCheckIn)
    ? validRequestedCheckOut
    : "";

const ignoredPrefillKeys = [
  route.query.room_id !== undefined && !initialRoomId ? "객실" : null,
  route.query.check_in !== undefined && !initialCheckIn ? "입주일" : null,
  route.query.check_out !== undefined && !initialCheckOut ? "퇴실일" : null,
].filter((value): value is string => Boolean(value));

const form = reactive({
  guestName: "",
  phone: "",
  email: "",
  roomId: initialRoomId,
  checkIn: initialCheckIn,
  checkOut: initialCheckOut,
  note: "",
});

type ErrorField =
  | "guestName"
  | "phone"
  | "email"
  | "roomId"
  | "checkIn"
  | "checkOut";

const errors = reactive<Record<ErrorField, string>>({
  guestName: "",
  phone: "",
  email: "",
  roomId: "",
  checkIn: "",
  checkOut: "",
});
const submitted = ref(false);

const selectedRoom = computed(() =>
  roomOptions.find((room) => room.id === form.roomId),
);

const hasValidPrefill = Boolean(
  initialRoomId || initialCheckIn || initialCheckOut,
);

const clearErrors = () => {
  for (const key of Object.keys(errors) as ErrorField[]) errors[key] = "";
};

const validate = () => {
  clearErrors();

  if (!form.guestName.trim()) errors.guestName = "입주자 이름을 입력해 주세요.";
  if (!form.phone.trim()) errors.phone = "연락처를 입력해 주세요.";
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = "올바른 이메일 형식으로 입력해 주세요.";
  }
  if (!form.roomId) errors.roomId = "객실을 선택해 주세요.";
  if (!form.checkIn || !isValidIsoDate(form.checkIn)) {
    errors.checkIn = "올바른 입주일을 선택해 주세요.";
  }
  if (!form.checkOut || !isValidIsoDate(form.checkOut)) {
    errors.checkOut = "올바른 퇴실일을 선택해 주세요.";
  } else if (form.checkIn && form.checkOut <= form.checkIn) {
    errors.checkOut = "퇴실일은 입주일보다 늦어야 합니다.";
  }

  return Object.values(errors).every((message) => !message);
};

const handleSubmit = () => {
  submitted.value = false;
  if (!validate()) return;
  submitted.value = true;
};
</script>

<template>
  <div class="new-reservation-page">
    <header class="page-intro">
      <div>
        <NuxtLink
          :to="operatorRoutes.reservations(workspaceSlug)"
          class="back-link"
        >
          예약 관리로 돌아가기
        </NuxtLink>
        <p class="eyebrow">New reservation</p>
        <h1>예약 등록</h1>
        <p>입주자와 객실, 이용 기간을 확인해 예약 내용을 준비합니다.</p>
      </div>
    </header>

    <section class="mock-notice" aria-label="Mock 기능 안내">
      <strong>프론트엔드 시연 기능입니다.</strong>
      <span>
        입력값과 유효성은 확인할 수 있지만 API가 연결되지 않아 실제 예약은 생성되거나
        저장되지 않습니다.
      </span>
    </section>

    <section v-if="hasValidPrefill" class="prefill-notice" role="status">
      객실 운영 화면에서 선택한 객실 또는 날짜를 미리 입력했습니다. 등록 전에 내용을
      확인해 주세요.
    </section>

    <section
      v-if="ignoredPrefillKeys.length"
      class="prefill-warning"
      role="status"
    >
      유효하지 않은 사전 입력값({{ ignoredPrefillKeys.join(", ") }})은 적용하지
      않았습니다.
    </section>

    <div class="reservation-form-layout">
      <form
        class="reservation-form"
        novalidate
        @input="submitted = false"
        @submit.prevent="handleSubmit"
      >
        <fieldset>
          <legend>입주자 정보</legend>
          <div class="field-grid field-grid--two">
            <label>
              <span>입주자 이름 <b aria-hidden="true">*</b></span>
              <input
                v-model="form.guestName"
                type="text"
                autocomplete="name"
                :aria-invalid="Boolean(errors.guestName)"
                aria-describedby="guest-name-error"
                placeholder="예: 김지호"
              />
              <small v-if="errors.guestName" id="guest-name-error" class="error">
                {{ errors.guestName }}
              </small>
            </label>

            <label>
              <span>연락처 <b aria-hidden="true">*</b></span>
              <input
                v-model="form.phone"
                type="tel"
                autocomplete="tel"
                :aria-invalid="Boolean(errors.phone)"
                aria-describedby="phone-error"
                placeholder="010-0000-0000"
              />
              <small v-if="errors.phone" id="phone-error" class="error">
                {{ errors.phone }}
              </small>
            </label>
          </div>

          <label>
            <span>이메일</span>
            <input
              v-model="form.email"
              type="email"
              autocomplete="email"
              :aria-invalid="Boolean(errors.email)"
              aria-describedby="email-error"
              placeholder="guest@example.com"
            />
            <small v-if="errors.email" id="email-error" class="error">
              {{ errors.email }}
            </small>
          </label>
        </fieldset>

        <fieldset>
          <legend>객실과 이용 기간</legend>
          <label>
            <span>객실 <b aria-hidden="true">*</b></span>
            <select
              v-model="form.roomId"
              :aria-invalid="Boolean(errors.roomId)"
              aria-describedby="room-error"
            >
              <option value="">객실을 선택하세요</option>
              <option v-for="room in roomOptions" :key="room.id" :value="room.id">
                {{ room.label }}
              </option>
            </select>
            <small v-if="errors.roomId" id="room-error" class="error">
              {{ errors.roomId }}
            </small>
          </label>

          <div class="field-grid field-grid--two">
            <label>
              <span>입주일 <b aria-hidden="true">*</b></span>
              <input
                v-model="form.checkIn"
                type="date"
                :aria-invalid="Boolean(errors.checkIn)"
                aria-describedby="check-in-error"
              />
              <small v-if="errors.checkIn" id="check-in-error" class="error">
                {{ errors.checkIn }}
              </small>
            </label>

            <label>
              <span>퇴실일 <b aria-hidden="true">*</b></span>
              <input
                v-model="form.checkOut"
                type="date"
                :min="form.checkIn || undefined"
                :aria-invalid="Boolean(errors.checkOut)"
                aria-describedby="check-out-error"
              />
              <small v-if="errors.checkOut" id="check-out-error" class="error">
                {{ errors.checkOut }}
              </small>
            </label>
          </div>

          <label>
            <span>운영 메모</span>
            <textarea
              v-model="form.note"
              rows="4"
              placeholder="입주 준비나 고객 요청사항을 입력하세요."
            />
          </label>
        </fieldset>

        <div v-if="submitted" class="validation-success" role="status">
          <strong>필수 입력값을 모두 확인했습니다.</strong>
          <span>Mock 화면이므로 이 내용은 저장되지 않았습니다.</span>
        </div>

        <footer class="form-actions">
          <NuxtLink
            :to="operatorRoutes.reservations(workspaceSlug)"
            class="secondary-action"
          >
            취소
          </NuxtLink>
          <button type="submit">입력 내용 확인</button>
        </footer>
      </form>

      <aside class="reservation-summary" aria-label="예약 입력 요약">
        <span>입력 요약</span>
        <dl>
          <div>
            <dt>객실</dt>
            <dd>{{ selectedRoom?.label ?? "선택 전" }}</dd>
          </div>
          <div>
            <dt>이용 기간</dt>
            <dd>
              {{ form.checkIn || "입주일 선택 전" }}<br />
              {{ form.checkOut || "퇴실일 선택 전" }}
            </dd>
          </div>
          <div>
            <dt>입주자</dt>
            <dd>{{ form.guestName || "입력 전" }}</dd>
          </div>
        </dl>
        <p>예약 가능 여부와 이용 기간 충돌은 실제 예약 API 연결 단계에서 검증합니다.</p>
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

.mock-notice,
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

.mock-notice strong {
  flex: 0 0 auto;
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
  .mock-notice {
    display: grid;
  }

  .field-grid--two {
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
