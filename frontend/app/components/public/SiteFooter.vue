<script setup lang="ts">
import BrandLogo from "~/components/brand/BrandLogo.vue";

const config = useRuntimeConfig();
const isApiDataMode = computed(() => config.public.dataMode === "api");
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <div class="site-footer__brand">
        <BrandLogo inverse />
        <p>
          서울에서 한 달부터.<br />
          머무는 기간도, 사는 방식도 유연하게.
        </p>
      </div>

      <div class="site-footer__nav">
        <div>
          <h2>Flexible Stay</h2>
          <NuxtLink to="/stays">공간 찾기</NuxtLink>
          <a href="/#how-it-works">이용 방법</a>
          <a href="/#locations">지점 소개</a>
        </div>
        <div>
          <h2>안내</h2>
          <NuxtLink to="/terms">이용약관</NuxtLink>
          <NuxtLink to="/privacy">개인정보 처리방침</NuxtLink>
          <NuxtLink to="/cancellation-policy">취소 및 환불 정책</NuxtLink>
        </div>
        <div>
          <h2>문의</h2>
          <a href="mailto:stay@flexiblestay.example">stay@flexiblestay.example</a>
          <span>평일 10:00–18:00</span>
          <span>서울특별시 성동구</span>
        </div>
      </div>
    </div>

    <div class="site-footer__bottom">
      <span>© 2026 Flexible Stay.</span>
      <span v-if="isApiDataMode">온라인 결제는 지원하지 않으며, 예약 요청은 운영자 승인 전 확정되지 않습니다.</span>
      <span v-else>Mock 모드에서는 예약과 결제가 실제로 처리되지 않습니다.</span>
    </div>
  </footer>
</template>
