<script setup lang="ts">
type BrandLogoProps = {
  inverse?: boolean;
  compact?: boolean;
};

withDefaults(
  defineProps<BrandLogoProps>(),
  {
    inverse: false,
    compact: false,
  },
);
</script>

<template>
  <NuxtLink
    to="/"
    class="brand-logo"
    :class="{ 'brand-logo--inverse': inverse, 'brand-logo--compact': compact }"
    aria-label="Flexible Stay 홈"
  >
    <span class="brand-logo__mark" aria-hidden="true">
      <span class="brand-logo__door" />
    </span>
    <span v-if="!compact" class="brand-logo__wordmark">Flexible Stay</span>
  </NuxtLink>
</template>
