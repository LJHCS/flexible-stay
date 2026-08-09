<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { roomOperationsRooms } from "~/features/operator/rooms/mocks/room-operations.mock";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const reservationId = computed(() => String(route.params.reservationId));

const reservation = computed(() => {
  for (const room of roomOperationsRooms) {
    for (const item of [room.currentReservation, room.nextReservation]) {
      if (item?.id === reservationId.value) return { ...item, room };
    }
  }
  return null;
});

const statusLabels = {
  requested: "예약 요청",
  confirmed: "예약 확정",
  checked_in: "거주 중",
  checking_out: "퇴실 예정",
  checked_out: "퇴실 완료",
  cancelled: "예약 취소",
  no_show: "노쇼",
  unknown: "상태 미확인",
} as const;

useHead(() => ({
  title: `${reservation.value?.guestName ?? "예약 상세"} | Flexible Stay`,
}));
</script>

<template>
  <div class="detail-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">예약 관리로 돌아가기</NuxtLink>
        <p class="eyebrow">Reservation detail</p>
        <h1>{{ reservation?.guestName ?? "예약 정보를 찾을 수 없습니다" }}</h1>
        <p>{{ reservationId }}</p>
      </div>
      <span v-if="reservation" class="status">{{ statusLabels[reservation.status] }}</span>
    </header>

    <template v-if="reservation">
      <section class="detail-grid">
        <article>
          <h2>이용 일정</h2>
          <dl>
            <div><dt>입주일</dt><dd>{{ reservation.startDate }}</dd></div>
            <div><dt>퇴실일</dt><dd>{{ reservation.endDate }}</dd></div>
            <div><dt>이용 객실</dt><dd>{{ reservation.room.roomTypeName }} {{ reservation.room.roomNumber }}</dd></div>
          </dl>
          <NuxtLink :to="operatorRoutes.room(workspaceSlug, reservation.room.id)">객실 상세 보기</NuxtLink>
        </article>
        <article>
          <h2>입주자 정보</h2>
          <dl>
            <div><dt>이름</dt><dd>{{ reservation.guestName }}</dd></div>
            <div><dt>연락처</dt><dd>010-0000-0000</dd></div>
            <div><dt>이메일</dt><dd>guest@example.com</dd></div>
          </dl>
        </article>
      </section>

      <section class="timeline-card">
        <h2>예약 활동</h2>
        <ol>
          <li v-for="activity in reservation.room.activity" :key="activity"><span />{{ activity }}</li>
          <li><span />예약 정보 확인 완료</li>
        </ol>
      </section>
    </template>

    <section v-else class="empty-state">
      <strong>{{ reservationId }}에 해당하는 Mock 예약이 없습니다.</strong>
      <p>예약 목록에서 존재하는 예약을 선택해 주세요.</p>
      <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">예약 목록 보기</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.detail-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 6px 0 0; color: #7c8985; font-size: 10px; }
.status { padding: 7px 10px; border-radius: 99px; background: #e7f4ef; color: #176b5b; font-size: 10px; font-weight: 850; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.detail-grid article, .timeline-card, .empty-state { padding: 22px; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
h2 { margin: 0; font-size: 16px; }
dl { display: grid; gap: 11px; margin: 18px 0; }
dl div { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 10px; border-bottom: 1px solid #edf1ef; }
dt { color: #7a8783; font-size: 10px; }
dd { margin: 0; font-size: 11px; font-weight: 800; }
.detail-grid article > a { color: #176b5b; font-size: 10px; font-weight: 800; }
ol { display: grid; gap: 13px; margin: 18px 0 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: 9px; color: #5e6c67; font-size: 10px; }
li span { width: 7px; height: 7px; border-radius: 50%; background: #176b5b; }
.empty-state { display: grid; justify-items: start; gap: 8px; }
.empty-state p { margin: 0; color: #74817d; font-size: 10px; }
.empty-state a { margin-top: 6px; color: #176b5b; font-size: 10px; font-weight: 800; }
@media (max-width: 680px) { .detail-grid { grid-template-columns: 1fr; } }
</style>

