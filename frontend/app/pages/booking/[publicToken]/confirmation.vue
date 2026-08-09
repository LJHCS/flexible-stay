<script setup lang="ts">
import type { BookingReceipt } from "~/features/consumer/booking/types";
import StayQuoteBreakdown from "~/features/consumer/stays/components/StayQuoteBreakdown.vue";

definePageMeta({
  layout: "booking",
});

const route = useRoute();
const reservationId = computed(() => String(route.params.publicToken));
const receiptState = useState<BookingReceipt | null>(
  "consumer-booking-receipt",
  () => null,
);
const receipt = computed(() =>
  receiptState.value?.confirmation.reservationId === reservationId.value
    ? receiptState.value
    : null,
);

const visibleReference = computed(() => reservationId.value);

const formatDateTime = (value: string | null) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(parsed);
};

const statusLabel = computed(() => {
  const status = receipt.value?.confirmation.status;
  if (status === "REQUESTED") return "검토 대기";
  if (status === "CONFIRMED") return "예약 확정";
  if (status === "REJECTED") return "요청 거절";
  if (status === "EXPIRED") return "HOLD 만료";
  if (status === "CANCELLED") return "예약 취소";
  return status ?? "상세 확인 필요";
});

const sourceLabel = computed(() => {
  const source = receipt.value?.confirmation.source;
  if (source === "FLEXIBLE_STAY_MARKETPLACE") return "Flexible Stay 웹 예약";
  if (source === "OPERATOR_MANUAL") return "운영팀 접수";
  return source ? "제휴 채널 예약" : "확인 필요";
});

const statusDescription = computed(() => {
  const status = receipt.value?.confirmation.status;
  if (status === "REQUESTED") {
    return "서버가 배정 객실을 임시 HOLD했지만, 운영팀 승인과 결제는 아직 완료되지 않았습니다.";
  }
  if (status === "CONFIRMED") {
    return "운영팀이 예약 요청을 승인했습니다. 결제 완료 여부와 다음 절차는 운영팀 안내를 확인해 주세요.";
  }
  if (status === "REJECTED") return "운영팀이 이 예약 요청을 승인하지 않았습니다.";
  if (status === "EXPIRED") return "임시 재고 HOLD가 만료되어 현재 객실이 확보된 상태가 아닙니다.";
  if (status === "CANCELLED") return "이 예약은 취소된 상태입니다.";
  return "자세한 내용은 운영팀에 확인해 주세요.";
});

const isPendingRequest = computed(
  () => receipt.value?.confirmation.status === "REQUESTED",
);
const heroTitle = computed(() =>
  isPendingRequest.value ? "예약 요청이 접수됐어요" : "예약 상태를 확인해 주세요",
);

useSeoMeta({
  title: "예약 요청 접수 | Flexible Stay",
  description: "Flexible Stay 예약 요청의 접수 결과를 확인합니다.",
  robots: "noindex",
});
</script>

<template>
  <div class="confirmation-page">
    <section class="confirmation-hero">
      <div class="confirmation-hero__mark" aria-hidden="true">
        {{ receipt ? "✓" : "!" }}
      </div>
      <p class="eyebrow">Reservation request</p>
      <h1 v-if="receipt">{{ heroTitle }}</h1>
      <h1 v-else>예약 요청 번호를 확인해 주세요</h1>
      <p v-if="receipt">
        현재 서버 상태는 {{ statusLabel }}입니다. {{ statusDescription }}
      </p>
      <p v-else>
        이 주소만으로는 예약 상세와 현재 HOLD 상태를 다시 조회할 수 없습니다.
        아래 접수 번호를 보관해 주세요.
      </p>
    </section>

    <section class="container confirmation-content">
      <article class="confirmation-card">
        <div class="confirmation-card__heading">
          <div>
            <span>예약 요청 접수 번호</span>
            <strong>{{ visibleReference }}</strong>
          </div>
          <span class="booking-status-badge">{{ statusLabel }}</span>
        </div>

        <template v-if="receipt">
          <div class="confirmation-card__stay">
            <img
              :src="receipt.stay.image"
              :alt="`${receipt.stay.roomTypeName} 객실`"
            />
            <div>
              <span>{{ receipt.stay.buildingName }}</span>
              <h2>{{ receipt.stay.roomTypeName }}</h2>
              <p>
                {{ receipt.stay.district }}<template v-if="receipt.stay.station">
                  · {{ receipt.stay.station }}</template
                >
              </p>
            </div>
          </div>

          <dl class="confirmation-card__details">
            <div>
              <dt>입주일</dt>
              <dd>{{ receipt.checkIn }}</dd>
            </div>
            <div>
              <dt>퇴실일</dt>
              <dd>{{ receipt.checkOut }}</dd>
            </div>
            <div>
              <dt>인원</dt>
              <dd>{{ receipt.guests }}명</dd>
            </div>
          </dl>

          <StayQuoteBreakdown
            :quote="receipt.confirmation.quote"
            variant="confirmation"
          />

          <section class="server-snapshot" aria-labelledby="server-snapshot-title">
            <div class="server-snapshot__heading">
              <div>
                <span>Server receipt</span>
                <h2 id="server-snapshot-title">접수 시 서버 기록</h2>
              </div>
              <strong>{{ statusLabel }}</strong>
            </div>
            <dl class="server-snapshot__lifecycle">
              <div>
                <dt>접수 일시</dt>
                <dd>{{ formatDateTime(receipt.confirmation.submittedAt) }}</dd>
              </div>
              <div>
                <dt>접수 경로</dt>
                <dd>{{ sourceLabel }}</dd>
              </div>
              <div v-if="receipt.confirmation.checkedInAt">
                <dt>체크인 처리</dt>
                <dd>{{ formatDateTime(receipt.confirmation.checkedInAt) }}</dd>
              </div>
              <div v-if="receipt.confirmation.checkedOutAt">
                <dt>체크아웃 처리</dt>
                <dd>{{ formatDateTime(receipt.confirmation.checkedOutAt) }}</dd>
              </div>
              <div v-if="receipt.confirmation.cancelledAt">
                <dt>취소 처리</dt>
                <dd>{{ formatDateTime(receipt.confirmation.cancelledAt) }}</dd>
              </div>
              <div v-if="receipt.confirmation.cancellationReason">
                <dt>취소 사유</dt>
                <dd>{{ receipt.confirmation.cancellationReason }}</dd>
              </div>
              <div>
                <dt>객실 배정</dt>
                <dd>{{ receipt.confirmation.roomId ? "배정됨" : "확인 필요" }}</dd>
              </div>
              <div>
                <dt>고객 연결</dt>
                <dd>{{ receipt.confirmation.guestId ? "연결됨" : "확인 필요" }}</dd>
              </div>
              <div>
                <dt>임시 HOLD</dt>
                <dd>{{ receipt.confirmation.roomScheduleBlockId ? "생성됨" : "응답에 없음" }}</dd>
              </div>
            </dl>
            <p class="server-snapshot__privacy-note">
              내부 객실·고객·HOLD 식별자는 이 확인 상태에 보존되지만 공개 화면에는 표시하지 않습니다.
            </p>
          </section>

          <div class="confirmation-card__notice">
            <strong>결제가 완료된 예약이 아닙니다</strong>
            <p>
              표시 금액은 요청 접수 시 서버가 저장한 견적이며 보증금을 포함합니다.
              임시 HOLD의 만료 시각은 현재 공개 응답에 제공되지 않으므로 운영팀의
              확정 안내를 확인해 주세요.
            </p>
          </div>
        </template>

        <div v-else class="confirmation-card__notice" role="status">
          <strong>상세 견적을 다시 불러올 수 없어요</strong>
          <p>
            현재는 접수 번호로 예약을 다시 조회하는 공개 API가 없습니다. 화면을
            새로고침했거나 다른 기기에서 열었다면 접수 번호와 함께 운영팀에 문의해
            주세요. 임의의 예시 가격은 표시하지 않습니다.
          </p>
        </div>
      </article>

      <aside class="confirmation-next">
        <p class="eyebrow">What’s next</p>
        <h2>{{ isPendingRequest ? "운영팀 검토 후 확정됩니다" : "서버 상태를 기준으로 안내합니다" }}</h2>
        <ol v-if="!receipt || isPendingRequest">
          <li>
            <span>01</span>
            <p><strong>재고 HOLD</strong>요청 접수 시 배정 객실을 임시 확보해요.</p>
          </li>
          <li>
            <span>02</span>
            <p><strong>예약 검토</strong>운영팀이 예약 조건과 입주 일정을 확인해요.</p>
          </li>
          <li>
            <span>03</span>
            <p><strong>확정 안내</strong>승인 후 계약과 결제 방법을 별도로 안내해요.</p>
          </li>
        </ol>
        <p v-else>현재 상태 이후의 결제·계약 절차는 공개 응답에 포함되지 않습니다. 접수 번호와 함께 운영팀 안내를 확인해 주세요.</p>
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

<style scoped>
.server-snapshot {
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 1px solid #dce5e2;
  border-radius: 12px;
  background: #f8fbfa;
}

.server-snapshot__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.server-snapshot__heading span {
  color: #73817c;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.server-snapshot__heading h2 {
  margin: 4px 0 0;
  font-size: 17px;
}

.server-snapshot__heading strong {
  color: #176b5b;
  font-size: 12px;
}

.server-snapshot__lifecycle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
  margin: 0;
}

.server-snapshot dt,
.server-snapshot dd {
  margin: 0;
}

.server-snapshot dt {
  margin-bottom: 4px;
  color: #73817c;
  font-size: 10px;
}

.server-snapshot dd {
  overflow-wrap: anywhere;
  color: #34423d;
  font-size: 12px;
  font-weight: 700;
}

.server-snapshot__privacy-note {
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid #dce5e2;
  color: #73817c;
  font-size: 11px;
  line-height: 1.6;
}

@media (max-width: 620px) {
  .server-snapshot__lifecycle {
    grid-template-columns: 1fr;
  }
}
</style>
