<script setup lang="ts">
useSeoMeta({
  title: "개인정보 처리방침 | Flexible Stay",
  description: "Flexible Stay 개인정보 처리방침 예시 문서입니다.",
});
</script>

<template>
  <article class="legal-page">
    <header class="legal-page__header">
      <div class="container legal-page__header-inner">
        <p class="eyebrow">Privacy policy</p>
        <h1>개인정보 처리방침</h1>
        <p>시행 예정일 2026년 8월 1일 · 프론트엔드 데모용 문서</p>
      </div>
    </header>
    <div class="container legal-page__layout">
      <nav class="legal-page__toc" aria-label="개인정보 처리방침 목차">
        <a href="#collection">수집 항목</a>
        <a href="#purpose">이용 목적</a>
        <a href="#retention">보유 기간</a>
        <a href="#rights">이용자 권리</a>
      </nav>
      <div class="legal-page__body">
        <section id="collection">
          <h2>1. 수집하는 정보</h2>
          <p>
            정식 예약 단계에서는 이름, 이메일, 휴대폰 번호, 예약 조건과 이용자가
            직접 남긴 요청 사항을 수집할 수 있습니다. 현재 데모 화면에 입력한
            정보는 서버 또는 데이터베이스로 전송되지 않습니다.
          </p>
        </section>
        <section id="purpose">
          <h2>2. 이용 목적</h2>
          <p>
            수집 정보는 예약 확인, 입주 안내, 계약 절차 진행, 고객 문의 처리,
            법적 의무 이행을 위해 사용합니다. 선택 동의를 받은 경우에만 혜택과
            공간 소식을 안내합니다.
          </p>
        </section>
        <section id="retention">
          <h2>3. 보유 및 파기</h2>
          <p>
            개인정보는 목적을 달성한 뒤 지체 없이 파기하되, 관련 법령에서
            정하는 기간이 있다면 해당 기간 동안 안전하게 보관합니다. 구체적인
            보유 기간은 실제 서비스 정책 확정 후 명시합니다.
          </p>
        </section>
        <section id="rights">
          <h2>4. 이용자의 권리</h2>
          <p>
            이용자는 자신의 개인정보 열람, 정정, 삭제, 처리 정지를 요청할 수
            있습니다. 정식 서비스의 문의 채널과 처리 절차는 출시 전에 이 문서에
            추가됩니다.
          </p>
        </section>
        <aside class="legal-page__notice">
          <strong>현재 데모에서는 저장하지 않습니다</strong>
          <p>
            예약 입력 화면은 브라우저 안에서만 동작하며 API, DB, 분석 도구로
            개인정보를 보내지 않습니다. 페이지를 벗어나면 입력 내용은
            사라집니다.
          </p>
        </aside>
      </div>
    </div>
  </article>
</template>
