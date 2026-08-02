<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

useHead({
  title: "숙소 운영자를 위한 Flexible Stay",
  meta: [
    { name: "description", content: "예약, 객실, 숙소 공개 상태를 한 곳에서 관리하는 운영자 웹 서비스입니다." },
  ],
});

const features = [
  { number: "01", title: "예약 흐름", description: "입주 예정부터 퇴실까지 예약 상태를 한눈에 확인합니다." },
  { number: "02", title: "객실 운영", description: "날짜별 판매 가능 여부와 정비 일정을 함께 관리합니다." },
  { number: "03", title: "숙소 공개", description: "고객에게 보여줄 객실 타입과 소개 정보를 직접 정리합니다." },
];
</script>

<template>
  <div class="host-page">
    <section class="host-hero">
      <div class="container host-hero__inner">
        <div>
          <p class="eyebrow">Flexible Stay for hosts</p>
          <h1>객실 운영의 복잡함을<br />하나의 흐름으로</h1>
          <p>개인 집주인부터 운영 회사까지, 예약과 객실 정보를 같은 워크스페이스에서 관리하세요.</p>
          <div class="host-actions">
            <NuxtLink :to="operatorRoutes.signup" class="button button--primary">운영자 시작하기</NuxtLink>
            <NuxtLink :to="operatorRoutes.login" class="button button--outline">운영자 로그인</NuxtLink>
          </div>
        </div>
        <div class="dashboard-preview" aria-label="운영 화면 미리보기">
          <span>오늘의 운영</span>
          <strong>12개 객실</strong>
          <div><i /><p>입주 예정 <b>3건</b></p></div>
          <div><i /><p>퇴실 예정 <b>2건</b></p></div>
          <div><i /><p>판매 가능 <b>5실</b></p></div>
        </div>
      </div>
    </section>
    <section class="host-features container">
      <div class="section-heading"><div><p class="eyebrow">One workspace</p><h2>매일 확인하는 운영 업무에 집중했습니다.</h2></div></div>
      <div class="feature-grid">
        <article v-for="feature in features" :key="feature.number">
          <span>{{ feature.number }}</span><h3>{{ feature.title }}</h3><p>{{ feature.description }}</p>
        </article>
      </div>
    </section>
    <section class="host-cta">
      <div class="container"><div><p class="eyebrow">Frontend demo</p><h2>운영 워크스페이스를 미리 둘러보세요.</h2></div><NuxtLink :to="operatorRoutes.login" class="button button--primary">데모 로그인</NuxtLink></div>
    </section>
  </div>
</template>

<style scoped>
.host-hero { padding: clamp(60px, 9vw, 120px) 0; overflow: hidden; background: linear-gradient(145deg, var(--brand-pale), #fff 65%); }
.host-hero__inner { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(330px, .9fr); gap: clamp(38px, 7vw, 90px); align-items: center; }
.host-hero h1 { max-width: 720px; margin: 0; color: var(--ink); font-size: clamp(42px, 6vw, 76px); line-height: 1.08; letter-spacing: -.065em; }
.host-hero__inner > div > p:not(.eyebrow) { max-width: 600px; margin: 24px 0 0; color: var(--muted); font-size: 17px; line-height: 1.75; }
.host-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 30px; }
.dashboard-preview { display: grid; gap: 10px; padding: 28px; border: 1px solid var(--border-soft); border-radius: var(--radius-xl); background: var(--canvas); box-shadow: var(--shadow-md); transform: rotate(2deg); }
.dashboard-preview > span { color: var(--muted); font-size: 11px; text-transform: uppercase; }.dashboard-preview > strong { margin-bottom: 14px; color: var(--ink); font-size: 28px; }.dashboard-preview div { display: flex; align-items: center; gap: 10px; padding: 14px; border-radius: var(--radius-sm); background: var(--surface); }.dashboard-preview i { width: 8px; height: 8px; border-radius: 50%; background: var(--brand); }.dashboard-preview p { display: flex; flex: 1; justify-content: space-between; margin: 0; color: var(--body); font-size: 13px; }
.host-features { padding-block: 90px; }.feature-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }.feature-grid article { padding: 26px; border: 1px solid var(--border-soft); border-radius: var(--radius-lg); }.feature-grid span { color: var(--brand); font-size: 11px; font-weight: 800; }.feature-grid h3 { margin: 34px 0 9px; color: var(--ink); font-size: 22px; }.feature-grid p { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.7; }
.host-cta { padding: 28px 0; background: var(--ink); color: #fff; }.host-cta .container { display: flex; align-items: center; justify-content: space-between; gap: 24px; }.host-cta h2 { margin: 0; font-size: clamp(22px, 3vw, 34px); }.host-cta .eyebrow { color: #82c4b6; }
@media (max-width: 800px) { .host-hero__inner { grid-template-columns: 1fr; }.dashboard-preview { transform: none; }.feature-grid { grid-template-columns: 1fr; }.host-cta .container { align-items: flex-start; flex-direction: column; } }
</style>
