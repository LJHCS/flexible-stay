<script setup lang="ts">
import RoomTypeBuilder from "~/features/operator/room-types/components/RoomTypeBuilder.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "객실 타입 편집 | Flexible Stay" });

const route = useRoute();
const roomTypeId = computed(() => String(route.params.roomTypeId));
</script>

<template>
  <RoomTypeBuilder :room-type-id="roomTypeId" />
</template>
