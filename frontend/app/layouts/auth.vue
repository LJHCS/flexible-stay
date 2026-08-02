<script setup lang="ts">
import BrandLogo from "~/components/brand/BrandLogo.vue";
</script>

<template>
  <div class="auth-layout">
    <aside class="auth-layout__story" aria-label="Flexible Stay 소개">
      <BrandLogo inverse />
      <div>
        <p>Flexible living in Seoul</p>
        <h1>한 달부터 시작하는<br />유연한 서울 생활</h1>
        <span>예약과 머무름의 정보를 한 계정에서 관리하세요.</span>
      </div>
      <small>Frontend mock · 실제 예약 및 결제 없음</small>
    </aside>

    <main id="main-content" class="auth-layout__content">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.auth-layout {
  display: grid;
  min-height: 100vh;
  grid-template-columns: minmax(320px, 0.8fr) minmax(460px, 1.2fr);
  background: var(--surface);
}

.auth-layout__story {
  display: flex;
  min-height: 100vh;
  box-sizing: border-box;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(32px, 5vw, 72px);
  background:
    linear-gradient(150deg, rgb(13 76 64 / 94%), rgb(11 52 44 / 98%)),
    url("https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1400&q=82") center / cover;
  color: #fff;
}

.auth-layout__story p {
  margin: 0 0 14px;
  color: #f2c96d;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.auth-layout__story h1 {
  margin: 0;
  font-size: clamp(34px, 4vw, 58px);
  line-height: 1.14;
  letter-spacing: -0.055em;
}

.auth-layout__story span,
.auth-layout__story small {
  display: block;
  margin-top: 20px;
  color: rgb(255 255 255 / 68%);
  line-height: 1.7;
}

.auth-layout__content {
  display: grid;
  min-width: 0;
  place-items: center;
  padding: 32px;
}

@media (max-width: 820px) {
  .auth-layout {
    grid-template-columns: 1fr;
  }

  .auth-layout__story {
    min-height: auto;
    padding: 24px;
  }

  .auth-layout__story > div,
  .auth-layout__story > small {
    display: none;
  }

  .auth-layout__content {
    padding: 24px 18px 40px;
  }
}
</style>
