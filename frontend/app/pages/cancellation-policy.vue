<script setup lang="ts">
useSeoMeta({
  title: "취소 및 환불 정책 | Flexible Stay",
  description: "Flexible Stay 예약 취소 및 환불 기준 예시입니다.",
});
</script>

<template>
  <article class="legal-page">
    <header class="legal-page__header">
      <div class="container legal-page__header-inner">
        <p class="eyebrow">Cancellation policy</p>
        <h1>취소 및 환불 정책</h1>
        <p>시행 예정일 2026년 8월 1일 · 프론트엔드 데모용 문서</p>
      </div>
    </header>
    <div class="container legal-page__layout">
      <nav class="legal-page__toc" aria-label="취소 정책 목차">
        <a href="#before">입주 전 취소</a>
        <a href="#after">입주 후 해지</a>
        <a href="#exception">예외 사항</a>
      </nav>
      <div class="legal-page__body">
        <section id="before">
          <h2>1. 입주 전 취소</h2>
          <div class="policy-table" role="table" aria-label="입주 전 환불 기준">
            <div role="row">
              <strong role="columnheader">취소 시점</strong>
              <strong role="columnheader">예시 환불 기준</strong>
            </div>
            <div role="row">
              <span role="cell">입주일 30일 전까지</span>
              <span role="cell">결제 금액 전액</span>
            </div>
            <div role="row">
              <span role="cell">입주일 15–29일 전</span>
              <span role="cell">결제 금액의 90%</span>
            </div>
            <div role="row">
              <span role="cell">입주일 7–14일 전</span>
              <span role="cell">결제 금액의 70%</span>
            </div>
            <div role="row">
              <span role="cell">입주일 6일 전부터</span>
              <span role="cell">개별 계약 조건에 따름</span>
            </div>
          </div>
        </section>
        <section id="after">
          <h2>2. 입주 후 중도 해지</h2>
          <p>
            입주 후 해지 기준은 계약 유형과 잔여 기간에 따라 달라집니다. 정식
            서비스에서는 예약 확정 전에 적용 기준과 예상 공제액을 명확히
            안내합니다.
          </p>
        </section>
        <section id="exception">
          <h2>3. 예외 사항</h2>
          <p>
            천재지변, 시설 이용 불가 등 운영사 책임 또는 불가항력 사유가 발생한
            경우에는 별도 기준을 적용할 수 있습니다. 환불은 최초 결제 수단을
            원칙으로 처리합니다.
          </p>
        </section>
        <aside class="legal-page__notice legal-page__notice--warning">
          <strong>정책 확정 전 예시입니다</strong>
          <p>
            위 비율은 UX 흐름 확인을 위한 목업입니다. 실제 서비스 출시 전 숙박,
            임대차, 전자상거래 관련 규정과 계약 구조에 맞춰 확정해야 합니다.
          </p>
        </aside>
      </div>
    </div>
  </article>
</template>
