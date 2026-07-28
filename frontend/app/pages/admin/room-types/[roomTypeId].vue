<script setup lang="ts">
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

useHead({
  title: "객실 타입 편집 | Flexible Stay",
});

const route = useRoute();
const roomTypeId = computed(() => String(route.params.roomTypeId));
</script>

<template>
  <RoomTypeBuilder :room-type-id="roomTypeId" />
</template>
