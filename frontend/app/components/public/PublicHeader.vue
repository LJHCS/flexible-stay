<script setup lang="ts">
import { computed, ref, watch } from "vue";
import BrandLogo from "~/components/brand/BrandLogo.vue";

const route = useRoute();
const isMenuOpen = ref(false);

watch(
  () => route.fullPath,
  () => {
    isMenuOpen.value = false;
  },
);

const isStaysRoute = computed(() => route.path.startsWith("/stays"));
</script>

<template>
  <header class="public-header">
    <div class="public-header__inner">
      <BrandLogo />

      <button
        class="public-header__menu-button"
        type="button"
        :aria-expanded="isMenuOpen"
        aria-controls="public-navigation"
        aria-label="메뉴 열기"
        @click="isMenuOpen = !isMenuOpen"
      >
        <span />
        <span />
        <span />
      </button>

      <nav
        id="public-navigation"
        class="public-header__navigation"
        :class="{ 'public-header__navigation--open': isMenuOpen }"
        aria-label="주요 메뉴"
      >
        <NuxtLink
          to="/stays"
          class="public-header__link"
          :class="{ 'public-header__link--active': isStaysRoute }"
        >
          공간 찾기
        </NuxtLink>
        <a class="public-header__link" href="/#how-it-works">이용 방법</a>
        <a class="public-header__link" href="/#locations">지점 소개</a>
        <NuxtLink to="/login" class="public-header__login">로그인</NuxtLink>
        <NuxtLink to="/stays" class="button button--primary button--small">
          내 공간 찾기
        </NuxtLink>
      </nav>
    </div>
  </header>
</template>
