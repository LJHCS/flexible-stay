<script setup lang="ts">
import PublicHeader from "~/components/public/PublicHeader.vue";
import SiteFooter from "~/components/public/SiteFooter.vue";
</script>

<template>
  <div class="site-shell">
    <PublicHeader />
    <main id="main-content">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
