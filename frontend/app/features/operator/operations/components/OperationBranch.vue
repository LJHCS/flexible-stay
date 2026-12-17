<script setup lang="ts">
defineProps<{ branches: { id: string; name: string }[] }>();
const branchId = defineModel<string>({ required: true });
const { selectedPropertyId } = useOperatorPropertyScope();
</script>

<template>
  <label
    >등록 지점
    <select
      v-model="branchId"
      required
      :disabled="selectedPropertyId !== 'all'"
    >
      <option value="" disabled>지점을 선택하세요</option>
      <option v-for="branch in branches" :key="branch.id" :value="branch.id">
        {{ branch.name }}
      </option>
    </select>
  </label>
</template>
