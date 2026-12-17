<script setup lang="ts">
defineProps<{
  isPreview: boolean;
  sampleLoaded: boolean;
  error: string;
  busy: boolean;
  canCreate: boolean;
}>();
defineEmits<{ sample: [] }>();
</script>
<template>
  <aside v-if="isPreview || error || busy || !canCreate" class="ops-preview">
    <span v-if="isPreview"
      ><strong>화면 미리보기</strong> · 등록과 변경은 현재 브라우저 세션에만
      반영됩니다.</span
    >
    <span v-else-if="busy" role="status">처리 중…</span>
    <span v-else-if="error" role="alert">{{ error }}</span>
    <span v-else>지점을 먼저 등록해 주세요.</span>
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
