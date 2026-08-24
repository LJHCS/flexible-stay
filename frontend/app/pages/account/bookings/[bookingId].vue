<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import UiEmptyState from "~/components/ui/UiEmptyState.vue";
import UiErrorState from "~/components/ui/UiErrorState.vue";
import type { ConsumerAccountAdapter } from "~/adapters/consumer/account-adapter";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerBookingStatusMeta } from "~/features/consumer/account/constants";
import type { ConsumerBooking } from "~/features/consumer/account/types";
import { consumerRoutes } from "~/routes/consumer-routes";
import { formatKrw } from "~/utils/format-currency";
import { formatKoreanDate } from "~/utils/format-date";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "예약 상세 | Flexible Stay" });

const route = useRoute();
const config = useRuntimeConfig();
const isMockMode = String(config.public.dataMode ?? "mock") !== "api";
const { $consumerAccountAdapter } = useNuxtApp() as unknown as {
  $consumerAccountAdapter: ConsumerAccountAdapter;
};
const bookingId = computed(() => String(route.params.bookingId));
const booking = ref<ConsumerBooking | null>(null);
const isLoading = ref(true);
const loadError = ref("");
const cancelReason = ref("사용자 요청으로 취소");
const cancelError = ref("");
const isCancelling = ref(false);
const canCancel = computed(() =>
  booking.value
    ? ["requested", "confirmed"].includes(booking.value.status)
    : false,
);

const loadBooking = async () => {
  isLoading.value = true;
  loadError.value = "";
  cancelError.value = "";
  try {
    booking.value = await $consumerAccountAdapter.getBooking(bookingId.value);
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : "예약 상세를 불러오지 못했습니다.";
    booking.value = null;
  } finally {
    isLoading.value = false;
  }
};

const cancelBooking = async () => {
  if (!booking.value || !canCancel.value) return;
  isCancelling.value = true;
  cancelError.value = "";
  try {
    booking.value = await $consumerAccountAdapter.cancelBooking(
      booking.value.id,
      cancelReason.value.trim() || "사용자 요청으로 취소",
    );
  } catch (error) {
    cancelError.value =
      error instanceof Error ? error.message : "예약을 취소하지 못했습니다.";
  } finally {
    isCancelling.value = false;
  }
};

onMounted(loadBooking);
watch(bookingId, () => {
  void loadBooking();
});
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="booking-detail">
      <NuxtLink :to="consumerRoutes.bookings" class="back-link">← 내 예약으로 돌아가기</NuxtLink>
      <UiErrorState
        v-if="loadError"
        title="예약 상세를 불러오지 못했습니다."
        :description="loadError"
        retryable
        @retry="loadBooking"
      />
      <UiEmptyState
        v-else-if="isLoading"
        title="예약 상세를 불러오는 중입니다."
        description="계정에 연결된 예약 정보를 확인하고 있습니다."
      />
      <template v-else-if="booking">
        <header>
          <div>
            <p class="eyebrow">Booking detail</p>
            <h1>{{ booking.propertyName }}</h1>
            <span>예약번호 {{ booking.publicToken }}</span>
          </div>
          <div class="booking-badges">
            <UiBadge v-if="isMockMode" tone="warning" size="small">Mock 예약</UiBadge>
            <UiBadge v-else tone="info" size="small">예약 API 연결</UiBadge>
            <UiBadge :tone="consumerBookingStatusMeta[booking.status].tone">{{ consumerBookingStatusMeta[booking.status].label }}</UiBadge>
          </div>
        </header>
        <img class="hero" :src="booking.image" :alt="booking.propertyName" />
        <section class="details">
          <h2>예약 정보</h2>
          <dl>
            <div><dt>객실 타입</dt><dd>{{ booking.roomTypeName }}</dd></div>
            <div><dt>위치</dt><dd>{{ booking.district }}</dd></div>
            <div><dt>입주일</dt><dd>{{ formatKoreanDate(booking.checkIn) }}</dd></div>
            <div><dt>퇴실일</dt><dd>{{ formatKoreanDate(booking.checkOut) }}</dd></div>
            <div><dt>투숙 인원</dt><dd>{{ booking.guests }}명</dd></div>
            <div><dt>총 이용 금액</dt><dd>{{ formatKrw(booking.totalPrice) }}</dd></div>
          </dl>
        </section>
        <section class="action-panel">
          <strong>{{ canCancel ? "예약 취소" : "예약 상태" }}</strong>
          <p v-if="canCancel">취소 사유를 남기면 예약 상태가 취소로 변경됩니다.</p>
          <p v-else-if="booking.cancelledAt">
            취소 사유: {{ booking.cancellationReason || "사유 없음" }}
          </p>
          <p v-else>현재 상태에서는 소비자 화면에서 취소할 수 없습니다.</p>
          <form v-if="canCancel" class="cancel-form" @submit.prevent="cancelBooking">
            <label>
              <span>취소 사유</span>
              <textarea v-model="cancelReason" rows="3" />
            </label>
            <p v-if="cancelError" class="form-error">{{ cancelError }}</p>
            <button type="submit" :disabled="isCancelling">
              {{ isCancelling ? "취소 처리 중" : "예약 취소" }}
            </button>
          </form>
        </section>
      </template>
      <UiErrorState v-else title="예약을 찾을 수 없습니다." description="예약 주소를 다시 확인하거나 내 예약 목록으로 돌아가 주세요.">
        <template #action><NuxtLink :to="consumerRoutes.bookings" class="error-link">내 예약 보기</NuxtLink></template>
      </UiErrorState>
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.booking-detail { display: grid; align-content: start; gap: 22px; }
.back-link { width: fit-content; color: var(--brand-active); font-size: 12px; font-weight: 750; }
header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
header h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 40px); letter-spacing: -.05em; }
header span { display: block; margin-top: 7px; color: var(--muted); font-size: 12px; }
.booking-badges { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.hero { width: 100%; height: min(360px, 45vw); min-height: 230px; border-radius: var(--radius-lg); object-fit: cover; }
.details, .action-panel { padding: 24px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.details h2 { margin: 0 0 18px; color: var(--ink); font-size: 19px; }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 30px; margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--border-soft); }
dt { color: var(--muted); font-size: 12px; } dd { margin: 0; color: var(--body); font-size: 13px; font-weight: 700; text-align: right; }
.action-panel strong { color: var(--ink); }
.action-panel > p { margin: 6px 0 15px; color: var(--muted); font-size: 12px; line-height: 1.6; }
.cancel-form { display: grid; max-width: 520px; gap: 10px; }
.cancel-form label { display: grid; gap: 6px; color: var(--muted); font-size: 12px; font-weight: 700; }
.cancel-form textarea { width: 100%; resize: vertical; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px; color: var(--body); background: var(--surface); font: inherit; font-size: 13px; }
.cancel-form button { width: fit-content; padding: 9px 12px; border: 0; border-radius: var(--radius-sm); color: #fff; background: var(--danger); cursor: pointer; font: inherit; font-size: 12px; font-weight: 750; }
.cancel-form button:disabled { cursor: wait; opacity: .62; }
.form-error { margin: 0; color: var(--danger); font-size: 12px; }
.error-link { display: inline-flex; margin-top: 8px; padding: 9px 13px; border-radius: var(--radius-sm); color: #fff; background: var(--brand); font-size: 12px; font-weight: 750; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } dl { grid-template-columns: 1fr; } }
</style>
