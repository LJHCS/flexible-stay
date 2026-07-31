<script setup lang="ts">
import {
  CalendarDays,
  Clock3,
  CreditCard,
  ExternalLink,
  History,
  UserRound,
  X,
} from "@lucide/vue";
import DashboardStatusBadge from "./DashboardStatusBadge.vue";
import type { DashboardRoom } from "~/pages/admin/dashboard/dashboard.types";

const props = defineProps<{
  room: DashboardRoom;
  stacked?: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const closeButton = ref<HTMLButtonElement | null>(null);
let previousBodyOverflow = "";

const reservation = computed(
  () => props.room.currentReservation ?? props.room.nextReservation,
);

const reservationTitle = computed(() =>
  props.room.currentReservation ? "현재 예약" : "다음 예약",
);

const paymentLabel = computed(() => {
  const status = reservation.value?.paymentStatus;
  if (status === "paid") return "결제 완료";
  if (status === "partial") return "일부 결제";
  if (status === "overdue") return "연체";
  return "예약 없음";
});

const primaryActionLabel = computed(() => {
  const labels = {
    available: "예약 등록",
    reserved: "예약 상세 보기",
    move_in: "체크인 처리",
    occupied: "예약·계약 보기",
    move_out: "체크아웃 처리",
    cleaning: "청소 상태 확인",
    maintenance: "수리 상태 확인",
    blocked: "판매 중지 검토",
  };

  return labels[props.room.status];
});

const formatFullDate = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00`));

onMounted(() => {
  closeButton.value?.focus();
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
});

onBeforeUnmount(() => {
  document.body.style.overflow = previousBodyOverflow;
});
</script>

<template>
  <Teleport to="body">
    <div
      class="drawer-overlay"
      :class="{ 'drawer-overlay--stacked': stacked }"
      @click.self="emit('close')"
    >
      <aside
        class="room-drawer"
        role="dialog"
        :aria-modal="stacked ? 'false' : 'true'"
        :aria-labelledby="`drawer-title-${room.id}`"
        @keydown.esc="emit('close')"
      >
        <header class="drawer-header">
          <div>
            <span>{{ room.floor }}층 · {{ room.roomTypeName }}</span>
            <h2 :id="`drawer-title-${room.id}`">{{ room.roomNumber }}호</h2>
          </div>
          <button
            ref="closeButton"
            type="button"
            class="drawer-close"
            aria-label="객실 상세 닫기"
            @click="emit('close')"
          >
            <X :size="19" aria-hidden="true" />
          </button>
        </header>

        <div class="drawer-body">
          <section class="drawer-status">
            <div>
              <span>현재 운영 상태</span>
              <DashboardStatusBadge :status="room.status" />
            </div>
            <p>{{ room.nextAction }}</p>
          </section>

          <section class="drawer-section">
            <header>
              <CalendarDays :size="17" aria-hidden="true" />
              <h3>{{ reservationTitle }}</h3>
            </header>

            <div v-if="reservation" class="reservation-summary">
              <dl>
                <div>
                  <dt><UserRound :size="14" aria-hidden="true" />고객</dt>
                  <dd>{{ reservation.guestName }}</dd>
                </div>
                <div>
                  <dt><CalendarDays :size="14" aria-hidden="true" />이용 기간</dt>
                  <dd>
                    {{ formatFullDate(reservation.startDate) }} –
                    {{ formatFullDate(reservation.endDate) }}
                  </dd>
                </div>
                <div>
                  <dt><CreditCard :size="14" aria-hidden="true" />결제</dt>
                  <dd :class="{ overdue: reservation.paymentStatus === 'overdue' }">
                    {{ paymentLabel }}
                  </dd>
                </div>
              </dl>
            </div>
            <p v-else class="drawer-empty">현재 연결된 예약이 없습니다.</p>
          </section>

          <section class="drawer-section">
            <header>
              <Clock3 :size="17" aria-hidden="true" />
              <h3>다음 운영 업무</h3>
            </header>
            <div class="next-action">
              <strong>{{ room.nextAction }}</strong>
              <span>담당자가 상태를 확인하면 관련 화면에서 완료 처리합니다.</span>
            </div>
          </section>

          <section class="drawer-section">
            <header>
              <History :size="17" aria-hidden="true" />
              <h3>최근 활동</h3>
            </header>
            <ol class="activity-list">
              <li v-for="(activity, index) in room.activity" :key="activity">
                <span aria-hidden="true">{{ index + 1 }}</span>
                <p>{{ activity }}</p>
              </li>
            </ol>
          </section>
        </div>

        <footer class="drawer-footer">
          <button type="button" class="drawer-secondary" @click="emit('close')">
            닫기
          </button>
          <NuxtLink to="/admin/reservations" class="drawer-primary">
            {{ primaryActionLabel }}
            <ExternalLink :size="15" aria-hidden="true" />
          </NuxtLink>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.drawer-overlay {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: flex;
  justify-content: flex-end;
  background: rgb(26 26 26 / 30%);
  backdrop-filter: blur(2px);
}

.drawer-overlay--stacked {
  z-index: 120;
  pointer-events: none;
  background: transparent;
  backdrop-filter: none;
}

.drawer-overlay--stacked .room-drawer {
  pointer-events: auto;
}

.room-drawer {
  display: flex;
  width: min(430px, 100%);
  height: 100%;
  flex-direction: column;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  box-shadow: -18px 0 44px rgb(26 26 26 / 14%);
  animation: drawer-in 180ms ease-out;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
  border-bottom: 1px solid var(--admin-border);
}

.drawer-header span {
  color: var(--admin-muted);
  font-size: 11px;
}

.drawer-header h2 {
  margin: 2px 0 0;
  color: var(--admin-ink);
  font-size: 24px;
  font-weight: 680;
}

.drawer-close {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.drawer-close:hover {
  background: var(--admin-surface);
}

.drawer-body {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 20px 22px;
}

.drawer-status {
  padding: 16px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-surface-soft);
}

.drawer-status > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.drawer-status > div > span {
  color: var(--admin-muted);
  font-size: 11px;
  font-weight: 650;
}

.drawer-status p {
  margin: 13px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  font-size: 13px;
  font-weight: 650;
}

.drawer-section {
  padding: 22px 0;
  border-bottom: 1px solid var(--admin-border);
}

.drawer-section:last-child {
  border-bottom: 0;
}

.drawer-section > header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  color: var(--admin-muted);
}

.drawer-section h3 {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 14px;
  font-weight: 680;
}

.reservation-summary dl {
  display: grid;
  gap: 13px;
  margin: 0;
}

.reservation-summary dl > div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 12px;
}

.reservation-summary dt {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--admin-muted);
  font-size: 11px;
}

.reservation-summary dd {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 12px;
  font-weight: 600;
  text-align: right;
}

.reservation-summary dd.overdue {
  color: #aa4439;
}

.drawer-empty {
  margin: 0;
  padding: 14px;
  border-radius: 8px;
  color: var(--admin-muted);
  background: var(--admin-surface);
  font-size: 12px;
}

.next-action {
  display: grid;
  gap: 4px;
  padding-left: 13px;
  border-left: 3px solid var(--admin-primary);
}

.next-action strong {
  color: var(--admin-charcoal);
  font-size: 13px;
}

.next-action span {
  color: var(--admin-muted);
  font-size: 11px;
}

.activity-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.activity-list li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
}

.activity-list li > span {
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 50%;
  color: var(--admin-primary);
  background: #e9f3f0;
  font-size: 9px;
  font-weight: 700;
}

.activity-list p {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 12px;
}

.drawer-footer {
  display: grid;
  grid-template-columns: 0.7fr 1.3fr;
  gap: 9px;
  padding: 14px 22px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.drawer-secondary,
.drawer-primary {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 14px;
  border-radius: var(--admin-radius-control);
  font-size: 12px;
  font-weight: 680;
}

.drawer-secondary {
  border: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.drawer-primary {
  border: 1px solid var(--admin-primary);
  color: #fff;
  background: var(--admin-primary);
  text-decoration: none;
}

.drawer-primary:hover {
  background: var(--admin-primary-hover);
}

@keyframes drawer-in {
  from {
    opacity: 0;
    transform: translateX(24px);
  }
}

@media (max-width: 960px) {
  .drawer-overlay--stacked {
    pointer-events: auto;
    background: rgb(26 26 26 / 30%);
    backdrop-filter: blur(2px);
  }
}

@media (max-width: 560px) {
  .room-drawer {
    width: 100%;
  }
}
</style>
