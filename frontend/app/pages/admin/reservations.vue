<script setup lang="ts">
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

useHead({
  title: "예약 관리 | Flexible Stay",
});

const activeFilter = ref("전체");
const filters = ["전체", "예약 확정", "입주 예정", "거주 중", "퇴실 예정"];

const reservations = [
  {
    id: "FS-260728-041",
    guest: "이서윤",
    room: "성수 · 스탠다드 402",
    period: "07.28 — 09.27",
    amount: "2,861,000원",
    status: "입주 예정",
  },
  {
    id: "FS-260726-039",
    guest: "김지호",
    room: "신림 · 컴팩트 301",
    period: "07.26 — 10.25",
    amount: "2,750,000원",
    status: "거주 중",
  },
  {
    id: "FS-260724-036",
    guest: "박현우",
    room: "연남 · 가든룸 203",
    period: "07.30 — 09.29",
    amount: "2,290,000원",
    status: "예약 확정",
  },
  {
    id: "FS-260719-031",
    guest: "한예린",
    room: "성수 · 코너 602",
    period: "05.20 — 08.19",
    amount: "4,670,000원",
    status: "퇴실 예정",
  },
  {
    id: "FS-260715-027",
    guest: "정하린",
    room: "신림 · 컴팩트 508",
    period: "08.01 — 10.31",
    amount: "2,750,000원",
    status: "예약 확정",
  },
];

const visibleReservations = computed(() =>
  activeFilter.value === "전체"
    ? reservations
    : reservations.filter(
        (reservation) => reservation.status === activeFilter.value,
      ),
);
</script>

<template>
  <div class="reservations-page">
    <section class="page-intro">
      <div>
        <p class="eyebrow">Reservations</p>
        <h1>예약 관리</h1>
        <p>예약부터 입주, 퇴실까지 예정된 흐름을 확인합니다.</p>
      </div>
      <button type="button" disabled>예약 내보내기</button>
    </section>

    <section class="reservation-panel">
      <div class="filter-row" aria-label="예약 상태 필터">
        <button
          v-for="filter in filters"
          :key="filter"
          type="button"
          :class="{ active: activeFilter === filter }"
          @click="activeFilter = filter"
        >
          {{ filter }}
        </button>
      </div>

      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>예약 번호</th>
              <th>입주자</th>
              <th>객실</th>
              <th>이용 기간</th>
              <th>결제 예정액</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reservation in visibleReservations" :key="reservation.id">
              <td><code>{{ reservation.id }}</code></td>
              <td><strong>{{ reservation.guest }}</strong></td>
              <td>{{ reservation.room }}</td>
              <td>{{ reservation.period }}</td>
              <td>{{ reservation.amount }}</td>
              <td>
                <span class="status-chip" :data-status="reservation.status">
                  {{ reservation.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="panel-footer">
        <span>샘플 예약 {{ visibleReservations.length }}건</span>
        <span>DB 연결 전 · 읽기 전용 시연</span>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.reservations-page {
  display: grid;
  gap: 24px;
}

.page-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.eyebrow {
  margin: 0 0 7px;
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: #6f7a76;
  font-size: 13px;
}

.page-intro button {
  min-height: 42px;
  padding: 0 15px;
  border: 1px solid #d9e0dd;
  border-radius: 10px;
  background: #fff;
  color: #a0a8a5;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
}

.reservation-panel {
  overflow: hidden;
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
}

.filter-row {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding: 16px 18px;
  border-bottom: 1px solid #e2e7e5;
}

.filter-row button {
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #75807c;
  cursor: pointer;
  font: inherit;
  font-size: 10px;
  font-weight: 800;
}

.filter-row button:hover,
.filter-row button.active {
  background: #e7f1ee;
  color: #176b5b;
}

.table-scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  min-width: 112px;
  padding: 15px 18px;
  border-bottom: 1px solid #e7ebe9;
  color: #5f6a66;
  font-size: 11px;
  text-align: left;
  white-space: nowrap;
}

th {
  background: #fafbfa;
  color: #8b9491;
  font-size: 9px;
  letter-spacing: 0.04em;
}

td code {
  color: #176b5b;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

td strong {
  color: #2c3934;
}

.status-chip {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: 99px;
  background: #edf1ef;
  color: #63706b;
  font-size: 9px;
  font-weight: 850;
}

.status-chip[data-status="예약 확정"],
.status-chip[data-status="입주 예정"] {
  background: #e6f2ee;
  color: #176b5b;
}

.status-chip[data-status="거주 중"] {
  background: #edf1ff;
  color: #4f62a0;
}

.status-chip[data-status="퇴실 예정"] {
  background: #fff3df;
  color: #8d6927;
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 18px;
  color: #919a97;
  font-size: 9px;
}

@media (max-width: 650px) {
  .page-intro button {
    display: none;
  }

  .panel-footer {
    display: grid;
    gap: 4px;
  }
}
</style>
