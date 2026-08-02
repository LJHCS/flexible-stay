<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({ layout: false });

await navigateTo(operatorRoutes.base, { replace: true });
</script>

<template>
  <main>운영자 포털로 이동하고 있습니다.</main>
</template>
