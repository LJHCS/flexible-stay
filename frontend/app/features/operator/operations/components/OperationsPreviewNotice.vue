<script setup lang="ts">
defineProps<{
  isPreview: boolean;
  sampleLoaded: boolean;
  unavailable?: string;
}>();
defineEmits<{ sample: [] }>();
</script>
<template>
  <aside class="ops-preview">
    <span v-if="isPreview"
      ><strong>화면 미리보기</strong> · 등록과 변경은 현재 브라우저 세션에만
      반영됩니다.</span
    >
    <span v-else>{{
      unavailable ??
      "현재 자동 감지된 업무를 확인할 수 있습니다. 일반 작업 등록과 배정 기능은 준비 중입니다."
    }}</span>
    <button
      v-if="isPreview && !sampleLoaded"
      type="button"
      class="ops-button small"
      @click="$emit('sample')"
    >
      샘플 데이터 보기
    </button>
    <span v-else-if="isPreview" class="ops-badge green">예시 데이터 포함</span>
  </aside>
</template>
