<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{ error: NuxtError }>();
const title = computed(() =>
  props.error.statusCode === 404
    ? "페이지를 찾을 수 없습니다"
    : "화면을 불러오지 못했습니다",
);
const handleError = () => clearError({ redirect: "/" });
</script>

<template>
  <main class="error-page">
    <section>
      <p>{{ error.statusCode }}</p>
      <h1>{{ title }}</h1>
      <p>{{ error.statusMessage || "잠시 후 다시 시도해 주세요." }}</p>
      <button type="button" @click="handleError">메인으로 돌아가기</button>
    </section>
  </main>
</template>

<style scoped>
.error-page { display: grid; min-height: 100vh; place-items: center; padding: 24px; background: #f4f7f6; color: #1d2925; }
section { max-width: 480px; text-align: center; }
section > p:first-child { color: #176b5b; font-size: 14px; font-weight: 850; letter-spacing: .12em; }
h1 { margin: 10px 0; font-size: clamp(28px, 5vw, 44px); }
button { margin-top: 18px; padding: 12px 18px; border: 0; border-radius: 9px; background: #176b5b; color: #fff; font-weight: 800; cursor: pointer; }
</style>
