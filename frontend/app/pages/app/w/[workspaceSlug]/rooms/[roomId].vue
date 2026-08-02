<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import {
  roomOperationsRooms,
  roomOperationsStatusOptions,
} from "~/features/operator/rooms/mocks/room-operations.mock";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const roomId = computed(() => String(route.params.roomId));
const room = computed(() => roomOperationsRooms.find(({ id }) => id === roomId.value) ?? null);
const reservation = computed(() => room.value?.currentReservation ?? room.value?.nextReservation ?? null);
const statusLabel = computed(
  () => roomOperationsStatusOptions.find(({ value }) => value === room.value?.status)?.label ?? "알 수 없음",
);

useHead(() => ({ title: `${room.value ? `${room.value.roomNumber}호` : "객실 상세"} | Flexible Stay` }));
</script>

<template>
  <div class="room-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실 운영으로 돌아가기</NuxtLink>
        <p class="eyebrow">Room detail</p>
        <h1>{{ room ? `${room.roomNumber}호` : "객실 정보를 찾을 수 없습니다" }}</h1>
        <p>{{ room ? `${room.floor}층 · ${room.roomTypeName}` : roomId }}</p>
      </div>
      <span v-if="room" class="status" :class="room.status">{{ statusLabel }}</span>
    </header>

    <template v-if="room">
      <section class="summary-grid">
        <article><span>현재 상태</span><strong>{{ statusLabel }}</strong><small>{{ room.nextAction }}</small></article>
        <article><span>객실 타입</span><strong>{{ room.roomTypeName }}</strong><NuxtLink :to="operatorRoutes.roomType(workspaceSlug, room.roomTypeId)">타입 정보 보기</NuxtLink></article>
        <article><span>예약</span><strong>{{ reservation?.guestName ?? "예약 없음" }}</strong><NuxtLink v-if="reservation" :to="operatorRoutes.reservation(workspaceSlug, reservation.id)">예약 상세 보기</NuxtLink><small v-else>즉시 판매 가능한 객실입니다.</small></article>
      </section>

      <section class="detail-grid">
        <article>
          <h2>객실 정보</h2>
          <dl><div><dt>객실 ID</dt><dd>{{ room.id }}</dd></div><div><dt>건물 ID</dt><dd>{{ room.buildingId }}</dd></div><div><dt>층 / 호</dt><dd>{{ room.floor }}층 {{ room.roomNumber }}호</dd></div></dl>
        </article>
        <article>
          <h2>최근 활동</h2>
          <ol><li v-for="activity in room.activity" :key="activity"><span />{{ activity }}</li></ol>
        </article>
      </section>
    </template>

    <section v-else class="empty-state"><strong>{{ roomId }}에 해당하는 Mock 객실이 없습니다.</strong><NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실 목록 보기</NuxtLink></section>
  </div>
</template>

<style scoped>
.room-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 6px 0 0; color: #74817d; font-size: 11px; }
.status { padding: 7px 10px; border-radius: 99px; background: #e7f4ef; color: #176b5b; font-size: 9px; font-weight: 850; }
.status.maintenance, .status.blocked { background: #fff0df; color: #955a27; }
.status.occupied, .status.move_in, .status.move_out { background: #eaf0fb; color: #3a6095; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-grid article { display: grid; gap: 8px; padding: 18px; border: 1px solid #dde5e2; border-radius: 14px; background: #fff; }
.summary-grid span { color: #75827e; font-size: 10px; }
.summary-grid strong { font-size: 17px; }
.summary-grid small { color: #71807b; font-size: 9px; }
.summary-grid a { color: #176b5b; font-size: 9px; font-weight: 800; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.detail-grid article, .empty-state { padding: 22px; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
h2 { margin: 0; font-size: 16px; }
dl { display: grid; gap: 10px; margin: 17px 0 0; }
dl div { display: flex; justify-content: space-between; gap: 14px; padding-bottom: 9px; border-bottom: 1px solid #edf1ef; }
dt { color: #75827e; font-size: 10px; }
dd { margin: 0; font-size: 10px; font-weight: 800; }
ol { display: grid; gap: 12px; margin: 17px 0 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: 9px; color: #5f6d68; font-size: 10px; }
li span { width: 7px; height: 7px; border-radius: 50%; background: #176b5b; }
.empty-state { display: grid; justify-items: start; gap: 12px; }
.empty-state a { color: #176b5b; font-size: 10px; font-weight: 800; }
@media (max-width: 720px) { .summary-grid, .detail-grid { grid-template-columns: 1fr; } }
</style>

