<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import UiEmptyState from "~/components/ui/UiEmptyState.vue";
import UiErrorState from "~/components/ui/UiErrorState.vue";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerBookingStatusMeta } from "~/features/consumer/account/constants";
import { consumerBookingsMock } from "~/features/consumer/account/mocks/account.mock";
import { consumerRoutes } from "~/routes/consumer-routes";
import { formatKrw } from "~/utils/format-currency";
import { formatKoreanDate } from "~/utils/format-date";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "예약 상세 | Flexible Stay" });

const route = useRoute();
const config = useRuntimeConfig();
const isMockMode = String(config.public.dataMode ?? "mock") !== "api";
const bookingId = computed(() => String(route.params.bookingId));
const booking = computed(() =>
  isMockMode
    ? consumerBookingsMock.find((item) => item.id === bookingId.value)
    : undefined,
);
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="booking-detail">
      <NuxtLink :to="consumerRoutes.bookings" class="back-link">← 내 예약으로 돌아가기</NuxtLink>
      <UiEmptyState
        v-if="!isMockMode"
        title="예약 상세 조회를 아직 지원하지 않아요."
        description="현재 백엔드에는 소비자 계정용 예약 상세 조회 endpoint가 없습니다. 이 주소와 일치하는 Mock 예약을 대신 표시하지 않습니다."
      >
        <template #action>
          <NuxtLink :to="consumerRoutes.bookings" class="error-link">
            내 예약 안내 보기
          </NuxtLink>
        </template>
      </UiEmptyState>
      <template v-else-if="booking">
        <header>
          <div>
            <p class="eyebrow">Booking detail</p>
            <h1>{{ booking.propertyName }}</h1>
            <span>예약번호 {{ booking.publicToken }}</span>
          </div>
          <div class="booking-badges">
            <UiBadge tone="warning" size="small">Mock 예약</UiBadge>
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
        <section class="demo-notice">
          <strong>Mock 시연 예약</strong>
          <p>이 예약은 Mock 모드에서만 보이는 데모 데이터입니다. 예약 변경·취소 API 요청은 전송되지 않습니다.</p>
          <button type="button" disabled>예약 취소 요청</button>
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
.details, .demo-notice { padding: 24px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.details h2 { margin: 0 0 18px; color: var(--ink); font-size: 19px; }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 30px; margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--border-soft); }
dt { color: var(--muted); font-size: 12px; } dd { margin: 0; color: var(--body); font-size: 13px; font-weight: 700; text-align: right; }
.demo-notice strong { color: var(--ink); }.demo-notice p { margin: 6px 0 15px; color: var(--muted); font-size: 12px; line-height: 1.6; }.demo-notice button { padding: 9px 12px; border: 0; border-radius: var(--radius-sm); color: var(--muted); background: var(--surface); }
.error-link { display: inline-flex; margin-top: 8px; padding: 9px 13px; border-radius: var(--radius-sm); color: #fff; background: var(--brand); font-size: 12px; font-weight: 750; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } dl { grid-template-columns: 1fr; } }
</style>
