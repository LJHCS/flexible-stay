<script setup lang="ts">
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

useHead({
  title: "운영 대시보드 | Flexible Stay",
});

const occupancy = [
  { label: "성수", value: 88, rooms: "22 / 25" },
  { label: "연남", value: 74, rooms: "14 / 19" },
  { label: "신림", value: 91, rooms: "20 / 22" },
];

const arrivals = [
  {
    name: "이서윤",
    room: "성수 · 스탠다드 402",
    date: "오늘 15:00",
    status: "입주 예정",
  },
  {
    name: "박현우",
    room: "연남 · 가든룸 203",
    date: "7월 30일",
    status: "서류 확인",
  },
  {
    name: "정하린",
    room: "신림 · 컴팩트 508",
    date: "8월 1일",
    status: "결제 확인",
  },
  {
    name: "최도윤",
    room: "성수 · 코너 602",
    date: "8월 3일",
    status: "입주 예정",
  },
];

const issues = [
  { label: "계약 만료 7일 전", value: "5건", tone: "warning" },
  { label: "답변 대기 문의", value: "3건", tone: "normal" },
  { label: "객실 점검 필요", value: "2건", tone: "danger" },
];
</script>

<template>
  <div class="dashboard">
    <section class="dashboard-intro">
      <div>
        <p class="eyebrow">Live overview · mock data</p>
        <h1>좋은 아침이에요, 김매니저님.</h1>
        <p>오늘 입주 1건과 확인이 필요한 운영 항목 10건이 있습니다.</p>
      </div>
      <NuxtLink to="/admin/reservations" class="primary-link">
        예약 전체 보기
      </NuxtLink>
    </section>

    <section class="metrics-grid" aria-label="핵심 운영 지표">
      <AdminMetric
        label="전체 점유율"
        value="84.8%"
        detail="지난달보다 3.2%p 상승"
        trend="up"
      />
      <AdminMetric
        label="이번 달 입주"
        value="18건"
        detail="앞으로 7일 내 6건"
        trend="neutral"
      />
      <AdminMetric
        label="월 예상 매출"
        value="₩67.4M"
        detail="목표 대비 92%"
        trend="up"
      />
      <AdminMetric
        label="공실 객실"
        value="10실"
        detail="즉시 입주 가능 6실"
        trend="down"
      />
    </section>

    <div class="dashboard-grid">
      <section class="panel occupancy-panel">
        <div class="panel-head">
          <div>
            <p class="eyebrow">Occupancy</p>
            <h2>지점별 점유 현황</h2>
          </div>
          <span>2026년 7월</span>
        </div>
        <div class="occupancy-list">
          <article v-for="item in occupancy" :key="item.label" class="occupancy-item">
            <div class="occupancy-copy">
              <strong>{{ item.label }}</strong>
              <span>{{ item.rooms }}실</span>
            </div>
            <div class="bar-track">
              <span :style="{ width: `${item.value}%` }" />
            </div>
            <strong class="occupancy-value">{{ item.value }}%</strong>
          </article>
        </div>
      </section>

      <section class="panel issue-panel">
        <div class="panel-head">
          <div>
            <p class="eyebrow">Needs attention</p>
            <h2>확인할 항목</h2>
          </div>
        </div>
        <div class="issue-list">
          <article v-for="issue in issues" :key="issue.label" :class="issue.tone">
            <span>{{ issue.label }}</span>
            <strong>{{ issue.value }}</strong>
          </article>
        </div>
        <p class="mock-note">현재 화면은 샘플 데이터로만 구성되어 있습니다.</p>
      </section>
    </div>

    <section class="panel arrivals-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Upcoming move-ins</p>
          <h2>다가오는 입주</h2>
        </div>
        <NuxtLink to="/admin/reservations">모두 보기</NuxtLink>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>입주자</th>
              <th>객실</th>
              <th>입주일</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="arrival in arrivals" :key="`${arrival.name}-${arrival.room}`">
              <td>
                <span class="guest-avatar">{{ arrival.name.slice(0, 1) }}</span>
                <strong>{{ arrival.name }}</strong>
              </td>
              <td>{{ arrival.room }}</td>
              <td>{{ arrival.date }}</td>
              <td><span class="status-chip">{{ arrival.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard {
  display: grid;
  gap: 22px;
}

.dashboard-intro {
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
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.dashboard-intro h1 {
  margin: 0;
  color: #1d2925;
  font-size: clamp(26px, 3.3vw, 38px);
  letter-spacing: -0.05em;
}

.dashboard-intro > div > p:last-child {
  margin: 9px 0 0;
  color: #6f7a76;
  font-size: 13px;
}

.primary-link {
  display: inline-flex;
  min-height: 42px;
  flex: 0 0 auto;
  align-items: center;
  padding: 0 16px;
  border-radius: 11px;
  background: #176b5b;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  text-decoration: none;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(260px, 0.7fr);
  gap: 14px;
}

.panel {
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
}

.occupancy-panel,
.issue-panel {
  padding: 22px;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.panel-head h2 {
  margin: 0;
  color: #26332f;
  font-size: 17px;
  letter-spacing: -0.03em;
}

.panel-head > span,
.panel-head > a {
  color: #77827e;
  font-size: 10px;
}

.panel-head > a {
  color: #176b5b;
  font-weight: 800;
  text-decoration: none;
}

.occupancy-list {
  display: grid;
  gap: 20px;
  margin-top: 24px;
}

.occupancy-item {
  display: grid;
  grid-template-columns: 96px minmax(100px, 1fr) 42px;
  align-items: center;
  gap: 13px;
}

.occupancy-copy {
  display: grid;
  gap: 3px;
}

.occupancy-copy strong {
  font-size: 13px;
}

.occupancy-copy span {
  color: #8b9491;
  font-size: 9px;
}

.bar-track {
  height: 8px;
  overflow: hidden;
  border-radius: 99px;
  background: #e7ecea;
}

.bar-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #176b5b, #55a08f);
}

.occupancy-value {
  color: #34423d;
  font-size: 12px;
  text-align: right;
}

.issue-list {
  display: grid;
  gap: 8px;
  margin-top: 20px;
}

.issue-list article {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 14px;
  border-radius: 11px;
  background: #f5f7f5;
  color: #5f6a66;
  font-size: 11px;
}

.issue-list article strong {
  color: #31403a;
  font-size: 13px;
}

.issue-list article.warning {
  background: #fff7e6;
  color: #796535;
}

.issue-list article.danger {
  background: #fff0ed;
  color: #934a40;
}

.mock-note {
  margin: 14px 0 0;
  color: #969e9b;
  font-size: 9px;
}

.arrivals-panel {
  overflow: hidden;
}

.arrivals-panel .panel-head {
  padding: 21px 22px 14px;
}

.table-scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

th,
td {
  min-width: 120px;
  padding: 12px 22px;
  border-top: 1px solid #e6ebe9;
  text-align: left;
}

th {
  background: #fafbfa;
  color: #88918e;
  font-size: 9px;
  letter-spacing: 0.04em;
}

td {
  color: #5e6965;
}

td:first-child {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #2e3b36;
}

.guest-avatar {
  display: grid;
  width: 29px;
  height: 29px;
  place-items: center;
  border-radius: 50%;
  background: #e6f1ed;
  color: #176b5b;
  font-size: 10px;
  font-weight: 800;
}

.status-chip {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: 99px;
  background: #eef5f2;
  color: #176b5b;
  font-size: 9px;
  font-weight: 800;
}

@media (max-width: 1100px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 800px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .dashboard-intro {
    display: grid;
  }

  .primary-link {
    width: fit-content;
  }

  .metrics-grid {
    grid-template-columns: 1fr;
  }

  .occupancy-item {
    grid-template-columns: 75px minmax(100px, 1fr) 38px;
  }
}
</style>
