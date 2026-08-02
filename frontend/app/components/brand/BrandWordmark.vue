<script setup lang="ts">
withDefaults(
  defineProps<{
    to?: string;
    inverse?: boolean;
    showTagline?: boolean;
  }>(),
  {
    to: "/",
    inverse: false,
    showTagline: false,
  },
);
</script>

<template>
  <NuxtLink
    :to="to"
    class="brand-wordmark"
    :class="{ 'brand-wordmark--inverse': inverse }"
    aria-label="Flexible Stay 홈"
  >
    <strong>Flexible Stay</strong>
    <span v-if="showTagline">Stay for a month, live your way.</span>
  </NuxtLink>
</template>

<style scoped>
.brand-wordmark {
  display: inline-grid;
  gap: 3px;
  color: var(--ink);
  text-decoration: none;
}

.brand-wordmark strong {
  font-size: 19px;
  font-weight: 850;
  letter-spacing: -0.04em;
}

.brand-wordmark span {
  color: var(--muted);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.05em;
}

.brand-wordmark--inverse,
.brand-wordmark--inverse span {
  color: #fff;
}
</style>
