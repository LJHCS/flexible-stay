<script setup lang="ts">
useSeoMeta({
  title: "이용약관 | Flexible Stay",
  description: "Flexible Stay 서비스 이용약관 예시 문서입니다.",
});
</script>

<template>
  <article class="legal-page">
    <header class="legal-page__header">
      <div class="container legal-page__header-inner">
        <p class="eyebrow">Terms of service</p>
        <h1>이용약관</h1>
        <p>시행 예정일 2026년 8월 1일 · 프론트엔드 데모용 문서</p>
      </div>
    </header>
    <div class="container legal-page__layout">
      <nav class="legal-page__toc" aria-label="약관 목차">
        <a href="#purpose">목적</a>
        <a href="#service">서비스 이용</a>
        <a href="#booking">예약과 계약</a>
        <a href="#responsibility">이용자 책임</a>
      </nav>
      <div class="legal-page__body">
        <section id="purpose">
          <h2>제1조 목적</h2>
          <p>
            본 문서는 Flexible Stay의 공개 웹과 예약 흐름을 시연하기 위해 작성한
            예시 약관입니다. 현재 웹에서는 실제 계약, 결제, 객실 확보가 이뤄지지
            않습니다.
          </p>
        </section>
        <section id="service">
          <h2>제2조 서비스 이용</h2>
          <p>
            이용자는 로그인하지 않고 공간과 객실 유형, 예시 가격을 둘러볼 수
            있습니다. 표시된 가용성과 금액은 목업 데이터이며 실제 조건을
            보장하지 않습니다.
          </p>
        </section>
        <section id="booking">
          <h2>제3조 예약과 계약</h2>
          <p>
            정식 서비스에서는 서버가 최종 가격과 실제 재고를 다시 확인한 후
            예약을 확정합니다. 예약 요청만으로 임대 또는 숙박 계약이 성립하지
            않으며, 별도의 확정 안내를 기준으로 합니다.
          </p>
        </section>
        <section id="responsibility">
          <h2>제4조 이용자의 책임</h2>
          <p>
            이용자는 정확한 예약자 정보를 제공하고, 공동생활 공간의 운영 정책과
            안전 수칙을 준수해야 합니다. 타인의 정보를 무단으로 사용해서는 안
            됩니다.
          </p>
        </section>
        <aside class="legal-page__notice">
          <strong>문서 상태 안내</strong>
          <p>
            이 약관은 법률 검토 전의 제품 목업용 초안입니다. 실제 서비스 출시
            전에 사업 모델과 관할 법령에 맞춘 전문 검토가 필요합니다.
          </p>
        </aside>
      </div>
    </div>
  </article>
</template>
