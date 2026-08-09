<script setup lang="ts">
import type { StayQuote } from "~/features/consumer/stays/types";
import { formatWon } from "~/utils/format-currency";

const props = withDefaults(
  defineProps<{
    quote: StayQuote;
    variant?: "quote-card" | "booking-summary" | "confirmation";
  }>(),
  {
    variant: "quote-card",
  },
);

const rootClass = computed(() => {
  if (props.variant === "booking-summary") return "booking-summary__price";
  if (props.variant === "confirmation") return "confirmation-card__details";
  return "quote-card__breakdown";
});

const totalClass = computed(() => {
  if (props.variant === "booking-summary") return "booking-summary__total";
  if (props.variant === "quote-card") return "quote-card__total";
  return undefined;
});
</script>

<template>
  <dl :class="rootClass">
    <div>
      <dt>{{ quote.nights }}박 임대료</dt>
      <dd>{{ formatWon(quote.rentAmount) }}원</dd>
    </div>
    <div v-if="quote.discountAmount">
      <dt>장기 숙박 할인</dt>
      <dd>-{{ formatWon(quote.discountAmount) }}원</dd>
    </div>
    <div v-if="quote.managementFeeAmount">
      <dt>관리비</dt>
      <dd>{{ formatWon(quote.managementFeeAmount) }}원</dd>
    </div>
    <div v-if="quote.utilityAmount">
      <dt>공과금</dt>
      <dd>{{ formatWon(quote.utilityAmount) }}원</dd>
    </div>
    <div v-if="quote.cleaningFeeAmount">
      <dt>청소비</dt>
      <dd>{{ formatWon(quote.cleaningFeeAmount) }}원</dd>
    </div>
    <div v-if="quote.additionalFeeAmount">
      <dt>추가 비용</dt>
      <dd>{{ formatWon(quote.additionalFeeAmount) }}원</dd>
    </div>
    <div v-if="quote.taxAmount">
      <dt>세금</dt>
      <dd>{{ formatWon(quote.taxAmount) }}원</dd>
    </div>
    <div>
      <dt>기간 이용금액</dt>
      <dd>{{ formatWon(quote.accommodationTotalAmount) }}원</dd>
    </div>
    <div>
      <dt>보증금</dt>
      <dd>{{ formatWon(quote.depositAmount) }}원</dd>
    </div>
    <div :class="totalClass">
      <dt>예약 요청 총액</dt>
      <dd>{{ formatWon(quote.totalChargeAmount) }}원</dd>
    </div>
  </dl>
</template>
