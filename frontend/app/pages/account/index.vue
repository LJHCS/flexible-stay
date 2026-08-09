<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import UiEmptyState from "~/components/ui/UiEmptyState.vue";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerBookingStatusMeta } from "~/features/consumer/account/constants";
import { consumerBookingsMock } from "~/features/consumer/account/mocks/account.mock";
import { consumerRoutes } from "~/routes/consumer-routes";
import { formatKrw } from "~/utils/format-currency";
import { formatKoreanDate } from "~/utils/format-date";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "내 계정 | Flexible Stay" });

const identity = useIdentity();
const config = useRuntimeConfig();
const isMockMode = String(config.public.dataMode ?? "mock") !== "api";
const isMockIdentity = String(config.public.authMode ?? "mock") !== "api";
const isClientReady = ref(false);
const displayName = computed(() =>
  isClientReady.value ? identity.user.value?.name ?? "게스트" : "게스트",
);
const accountStatus = computed(() =>
  isClientReady.value && identity.user.value ? "로그인됨" : "확인 중",
);
const bookings = computed(() =>
  isMockMode ? consumerBookingsMock : [],
);
const nextBooking = computed(() =>
  bookings.value.find((booking) =>
    ["confirmed", "staying"].includes(booking.status),
  ),
);

onMounted(() => {
  isClientReady.value = true;
});
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="account-content">
      <header class="page-heading">
        <div>
          <p class="eyebrow">My stay</p>
          <h1>{{ displayName }}님, 안녕하세요.</h1>
          <p>다가오는 일정과 계정 정보를 확인하세요.</p>
        </div>
        <UiBadge :tone="isMockMode ? 'warning' : 'info'" size="small">
          {{ isMockMode ? "Mock 예약 데이터" : "예약 조회 API 미지원" }}
        </UiBadge>
      </header>

      <section class="summary-grid" aria-label="계정 요약">
        <article>
          <span>전체 예약</span>
          <strong>{{ isMockMode ? bookings.length : "—" }}</strong>
          <small>{{ isMockMode ? "건" : "조회 API 없음" }}</small>
        </article>
        <article>
          <span>다가오는 예약</span>
          <strong>{{ isMockMode ? (nextBooking ? 1 : 0) : "—" }}</strong>
          <small>{{ isMockMode ? "건" : "조회 API 없음" }}</small>
        </article>
        <article>
          <span>계정 상태</span>
          <strong class="text">{{ accountStatus }}</strong>
          <small>{{ isMockIdentity ? "Mock 인증" : "/auth/me" }}</small>
        </article>
      </section>

      <section v-if="isMockMode && nextBooking" class="next-booking">
        <div class="section-title">
          <div><p class="eyebrow">Next booking</p><h2>다가오는 예약</h2></div>
          <NuxtLink :to="consumerRoutes.bookings">전체 예약 보기</NuxtLink>
        </div>
        <article>
          <img :src="nextBooking.image" :alt="nextBooking.propertyName" />
          <div>
            <UiBadge :tone="consumerBookingStatusMeta[nextBooking.status].tone">{{ consumerBookingStatusMeta[nextBooking.status].label }}</UiBadge>
            <h3>{{ nextBooking.propertyName }}</h3>
            <p>{{ nextBooking.roomTypeName }} · {{ nextBooking.district }}</p>
            <dl>
              <div><dt>입주</dt><dd>{{ formatKoreanDate(nextBooking.checkIn) }}</dd></div>
              <div><dt>퇴실</dt><dd>{{ formatKoreanDate(nextBooking.checkOut) }}</dd></div>
              <div><dt>결제 예정 금액</dt><dd>{{ formatKrw(nextBooking.totalPrice) }}</dd></div>
            </dl>
            <NuxtLink :to="consumerRoutes.booking(nextBooking.id)" class="detail-link">예약 상세 보기</NuxtLink>
          </div>
        </article>
      </section>

      <UiEmptyState
        v-else-if="!isMockMode"
        title="예약 내역 조회를 아직 지원하지 않아요."
        description="현재 백엔드에는 소비자 계정용 예약 목록 조회 API가 없습니다. 이 화면은 Mock 예약으로 대체하지 않습니다."
      >
        <template #action>
          <NuxtLink :to="consumerRoutes.stays" class="empty-action">
            예약 가능한 공간 보기
          </NuxtLink>
        </template>
      </UiEmptyState>
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.account-content { display: grid; gap: 30px; }
.page-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.page-heading h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 42px); letter-spacing: -.05em; }
.page-heading > div > p:last-child { margin: 9px 0 0; color: var(--muted); }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-grid article { padding: 20px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.summary-grid span { display: block; margin-bottom: 9px; color: var(--muted); font-size: 12px; }
.summary-grid strong { color: var(--ink); font-size: 30px; }
.summary-grid strong.text { font-size: 18px; }
.summary-grid small { margin-left: 4px; color: var(--muted); }
.next-booking { padding: 24px; border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: var(--canvas); }
.section-title { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.section-title h2 { margin: 0; color: var(--ink); font-size: 22px; }
.section-title a, .detail-link { color: var(--brand-active); font-size: 12px; font-weight: 750; }
.next-booking article { display: grid; grid-template-columns: minmax(180px, 260px) 1fr; gap: 22px; }
.next-booking img { width: 100%; height: 100%; min-height: 230px; border-radius: var(--radius-md); object-fit: cover; }
.next-booking h3 { margin: 14px 0 5px; color: var(--ink); font-size: 21px; }
.next-booking article p { margin: 0; color: var(--muted); font-size: 13px; }
.empty-action { display: inline-flex; margin-top: 8px; padding: 10px 14px; border-radius: var(--radius-sm); color: #fff; background: var(--brand); font-size: 12px; font-weight: 750; }
dl { display: grid; gap: 9px; margin: 20px 0; }
dl div { display: flex; justify-content: space-between; gap: 16px; }
dt { color: var(--muted); font-size: 12px; } dd { margin: 0; color: var(--body); font-size: 13px; font-weight: 700; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } .page-heading { flex-direction: column; } .summary-grid { grid-template-columns: 1fr; } .next-booking article { grid-template-columns: 1fr; } }
</style>
