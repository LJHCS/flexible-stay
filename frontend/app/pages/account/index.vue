<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerBookingStatusMeta } from "~/features/consumer/account/constants";
import { consumerBookingsMock } from "~/features/consumer/account/mocks/account.mock";
import { consumerRoutes } from "~/routes/consumer-routes";
import { formatKrw } from "~/utils/format-currency";
import { formatKoreanDate } from "~/utils/format-date";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "내 계정 | Flexible Stay" });

const identity = useIdentity();
const nextBooking = consumerBookingsMock.find((booking) =>
  ["confirmed", "staying"].includes(booking.status),
);
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="account-content">
      <header>
        <p class="eyebrow">My stay</p>
        <h1>{{ identity.user.value?.name ?? "게스트" }}님, 안녕하세요.</h1>
        <p>다가오는 일정과 계정 정보를 확인하세요.</p>
      </header>

      <section class="summary-grid" aria-label="계정 요약">
        <article><span>전체 예약</span><strong>{{ consumerBookingsMock.length }}</strong><small>건</small></article>
        <article><span>다가오는 예약</span><strong>{{ nextBooking ? 1 : 0 }}</strong><small>건</small></article>
        <article><span>계정 상태</span><strong class="text">이메일 확인</strong><small>Mock</small></article>
      </section>

      <section v-if="nextBooking" class="next-booking">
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
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.account-content { display: grid; gap: 30px; }
header h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 42px); letter-spacing: -.05em; }
header > p:last-child { margin: 9px 0 0; color: var(--muted); }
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
dl { display: grid; gap: 9px; margin: 20px 0; }
dl div { display: flex; justify-content: space-between; gap: 16px; }
dt { color: var(--muted); font-size: 12px; } dd { margin: 0; color: var(--body); font-size: 13px; font-weight: 700; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } .summary-grid { grid-template-columns: 1fr; } .next-booking article { grid-template-columns: 1fr; } }
</style>
