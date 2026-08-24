<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import UiEmptyState from "~/components/ui/UiEmptyState.vue";
import UiErrorState from "~/components/ui/UiErrorState.vue";
import type { ConsumerAccountAdapter } from "~/adapters/consumer/account-adapter";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerBookingStatusMeta } from "~/features/consumer/account/constants";
import type {
  ConsumerBooking,
  ConsumerBookingStatus,
} from "~/features/consumer/account/types";
import { consumerRoutes } from "~/routes/consumer-routes";
import { formatKrw } from "~/utils/format-currency";
import { formatKoreanDate } from "~/utils/format-date";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "내 예약 | Flexible Stay" });

const config = useRuntimeConfig();
const isMockMode = String(config.public.dataMode ?? "mock") !== "api";
const { $consumerAccountAdapter } = useNuxtApp() as unknown as {
  $consumerAccountAdapter: ConsumerAccountAdapter;
};
const bookings = ref<ConsumerBooking[]>([]);
const isLoading = ref(true);
const loadError = ref("");
const selectedStatus = ref<"all" | ConsumerBookingStatus>("all");
const statusOptions: { value: "all" | ConsumerBookingStatus; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "requested", label: "예약 요청" },
  { value: "confirmed", label: "예약 확정" },
  { value: "staying", label: "투숙 중" },
  { value: "completed", label: "이용 완료" },
  { value: "cancelled", label: "취소" },
];
const visibleBookings = computed(() =>
  selectedStatus.value === "all"
    ? bookings.value
    : bookings.value.filter((booking) => booking.status === selectedStatus.value),
);

const loadBookings = async () => {
  isLoading.value = true;
  loadError.value = "";
  try {
    bookings.value = [...(await $consumerAccountAdapter.listBookings())];
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : "예약 목록을 불러오지 못했습니다.";
    bookings.value = [];
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadBookings);
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="bookings-content">
      <header class="page-heading">
        <div>
          <p class="eyebrow">Bookings</p>
          <h1>내 예약</h1>
          <p>예정된 입주부터 지난 이용 내역까지 확인할 수 있습니다.</p>
        </div>
        <UiBadge :tone="isMockMode ? 'warning' : 'info'" size="small">
          {{ isMockMode ? "Mock 예약 데이터" : "예약 API 연결" }}
        </UiBadge>
      </header>

      <div class="status-tabs" role="group" aria-label="예약 상태 필터">
        <button
          v-for="option in statusOptions"
          :key="option.value"
          type="button"
          :class="{ active: selectedStatus === option.value }"
          @click="selectedStatus = option.value"
        >{{ option.label }}</button>
      </div>

      <div v-if="visibleBookings.length" class="booking-list">
        <article v-for="booking in visibleBookings" :key="booking.id">
          <img :src="booking.image" :alt="booking.propertyName" />
          <div class="booking-copy">
            <UiBadge :tone="consumerBookingStatusMeta[booking.status].tone">{{ consumerBookingStatusMeta[booking.status].label }}</UiBadge>
            <h2>{{ booking.propertyName }}</h2>
            <p>{{ booking.roomTypeName }} · {{ booking.guests }}인</p>
            <span>{{ formatKoreanDate(booking.checkIn) }} — {{ formatKoreanDate(booking.checkOut) }}</span>
          </div>
          <div class="booking-action">
            <strong>{{ formatKrw(booking.totalPrice) }}</strong>
            <NuxtLink :to="consumerRoutes.booking(booking.id)">상세 보기</NuxtLink>
          </div>
        </article>
      </div>
      <UiErrorState
        v-else-if="loadError"
        title="예약 목록을 불러오지 못했습니다."
        :description="loadError"
        retryable
        @retry="loadBookings"
      />
      <UiEmptyState
        v-else-if="isLoading"
        title="예약 목록을 불러오는 중입니다."
        description="계정에 연결된 예약을 확인하고 있습니다."
      >
        <template #action>
          <NuxtLink :to="consumerRoutes.stays" class="empty-action">
            예약 가능한 공간 보기
          </NuxtLink>
        </template>
      </UiEmptyState>
      <UiEmptyState v-else title="해당 상태의 예약이 없습니다." description="다른 상태를 선택하거나 새 예약을 요청해 보세요." />
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.bookings-content { display: grid; align-content: start; gap: 24px; }
.page-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.page-heading h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 40px); letter-spacing: -.05em; }
.page-heading > div > p:last-child { margin: 9px 0 0; color: var(--muted); }
.status-tabs { display: flex; gap: 6px; overflow-x: auto; }
.status-tabs button { flex: 0 0 auto; padding: 9px 13px; border: 1px solid var(--border); border-radius: var(--radius-full); color: var(--muted); background: var(--canvas); cursor: pointer; font: inherit; font-size: 12px; font-weight: 700; }
.status-tabs button.active { border-color: var(--brand); color: var(--brand-active); background: var(--brand-pale); }
.booking-list { display: grid; gap: 12px; }
.booking-list article { display: grid; grid-template-columns: 145px minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 16px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.booking-list img { width: 145px; height: 112px; border-radius: var(--radius-sm); object-fit: cover; }
.booking-copy h2 { margin: 10px 0 4px; color: var(--ink); font-size: 18px; }
.booking-copy p, .booking-copy > span { display: block; margin: 0; color: var(--muted); font-size: 12px; }
.booking-copy > span { margin-top: 8px; }
.booking-action { display: grid; justify-items: end; gap: 20px; }
.booking-action strong { color: var(--ink); font-size: 15px; }
.booking-action a { padding: 9px 13px; border-radius: var(--radius-sm); color: #fff; background: var(--brand); font-size: 12px; font-weight: 750; }
.empty-action { display: inline-flex; margin-top: 8px; padding: 10px 14px; border-radius: var(--radius-sm); color: #fff; background: var(--brand); font-size: 12px; font-weight: 750; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } .page-heading { flex-direction: column; } .booking-list article { grid-template-columns: 96px 1fr; } .booking-list img { width: 96px; height: 96px; } .booking-action { grid-column: 1 / -1; grid-template-columns: 1fr auto; align-items: center; justify-items: start; } }
</style>
