<script setup lang="ts">
import BrandLogo from "~/components/brand/BrandLogo.vue";

const isApiDataMode = computed(
  () => useRuntimeConfig().public.dataMode === "api",
);
</script>

<template>
  <div class="booking-shell">
    <header class="booking-header">
      <div class="booking-header__inner">
        <BrandLogo />
        <span>안전한 예약</span>
      </div>
    </header>
    <main id="main-content" class="booking-main">
      <slot />
    </main>
    <footer class="booking-footer">
      <nav aria-label="예약 관련 정책">
        <NuxtLink to="/terms">이용약관</NuxtLink>
        <NuxtLink to="/privacy">개인정보 처리방침</NuxtLink>
        <NuxtLink to="/cancellation-policy">취소 정책</NuxtLink>
      </nav>
      <span v-if="isApiDataMode">© 2026 Flexible Stay · 예약 요청은 승인 전 확정되지 않습니다.</span>
      <span v-else>© 2026 Flexible Stay · Mock 예약 화면</span>
    </footer>
  </div>
</template>
