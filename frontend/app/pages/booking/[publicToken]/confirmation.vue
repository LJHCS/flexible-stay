<script setup lang="ts">
import { stays } from "~/features/consumer/stays/mocks/public-stays.mock";
import { formatWon } from "~/utils/format-currency";

definePageMeta({
  layout: "booking",
});

const route = useRoute();
const publicToken = computed(() => String(route.params.publicToken));
const buildingSlug = computed(() =>
  typeof route.query.building === "string" ? route.query.building : "seongsu",
);
const roomTypeSlug = computed(() =>
  typeof route.query.room === "string" ? route.query.room : "standard-studio",
);
const stay = computed(
  () =>
    stays.find(
      (item) =>
        item.buildingSlug === buildingSlug.value &&
        item.roomTypeSlug === roomTypeSlug.value,
    ) ?? stays[0],
);
const checkIn = computed(() =>
  typeof route.query.checkIn === "string" ? route.query.checkIn : "2026-08-03",
);
const checkOut = computed(() =>
  typeof route.query.checkOut === "string" ? route.query.checkOut : "2026-10-03",
);

const visibleReference = computed(() => {
  const suffix = publicToken.value.replace(/[^a-zA-Z0-9]/g, "").slice(-8);
  return `FS-DEMO-${suffix.toUpperCase() || "PREVIEW"}`;
});

useSeoMeta({
  title: "예약 화면 확인 | Flexible Stay",
  description: "Flexible Stay 예약 화면 데모의 확인 페이지입니다.",
  robots: "noindex",
});
</script>

<template>
  <div v-if="stay" class="confirmation-page">
    <section class="confirmation-hero">
      <div class="confirmation-hero__mark" aria-hidden="true">✓</div>
      <p class="eyebrow">Demo complete</p>
      <h1>예약 화면을 끝까지 확인했어요</h1>
      <p>
        현재는 프론트엔드 데모 단계라 실제 예약·결제·객실 확보는 처리되지
        않았습니다.
      </p>
    </section>

    <section class="container confirmation-content">
      <article class="confirmation-card">
        <div class="confirmation-card__heading">
          <div>
            <span>화면용 확인 번호</span>
            <strong>{{ visibleReference }}</strong>
          </div>
          <span class="booking-status-badge">데모 완료</span>
        </div>

        <div class="confirmation-card__stay">
          <img :src="stay.image" :alt="`${stay.roomTypeName} 객실`" />
          <div>
            <span>{{ stay.buildingName }}</span>
            <h2>{{ stay.roomTypeName }}</h2>
            <p>{{ stay.district }} · {{ stay.station }}</p>
          </div>
        </div>

        <dl class="confirmation-card__details">
          <div>
            <dt>입주일</dt>
            <dd>{{ checkIn }}</dd>
          </div>
          <div>
            <dt>퇴실일</dt>
            <dd>{{ checkOut }}</dd>
          </div>
          <div>
            <dt>예상 총액</dt>
            <dd>{{ formatWon(stay.totalPrice) }}원</dd>
          </div>
        </dl>

        <div class="confirmation-card__notice">
          <strong>백엔드 연결 후 달라지는 부분</strong>
          <p>
            향후에는 서버가 발급한 만료형 견적과 HOLD를 기준으로 재고와 가격을
            다시 검증한 뒤, 예약 완료 알림을 이메일 또는 휴대폰으로 보냅니다.
          </p>
        </div>
      </article>

      <aside class="confirmation-next">
        <p class="eyebrow">What’s next</p>
        <h2>다음 단계도 미리 확인하세요</h2>
        <ol>
          <li>
            <span>01</span>
            <p><strong>예약 검토</strong>운영팀이 예약 조건과 입주 일정을 확인해요.</p>
          </li>
          <li>
            <span>02</span>
            <p><strong>계약 안내</strong>확정 조건과 계약 방법을 별도로 안내해요.</p>
          </li>
          <li>
            <span>03</span>
            <p><strong>입주 준비</strong>입주 전 출입과 생활 안내를 전달해요.</p>
          </li>
        </ol>
      </aside>
    </section>

    <div class="container confirmation-actions">
      <NuxtLink to="/" class="button button--outline">홈으로 돌아가기</NuxtLink>
      <NuxtLink to="/stays" class="button button--primary">
        다른 공간 둘러보기
      </NuxtLink>
    </div>
  </div>
</template>
