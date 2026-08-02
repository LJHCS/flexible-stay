<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "새 지점 추가 | Flexible Stay" });

const { workspaceSlug } = useOperatorWorkspaceRoute();
const form = reactive({ name: "", address: "", floors: 1, description: "" });
const submitted = ref(false);

const submit = () => {
  if (!form.name.trim() || !form.address.trim() || form.floors < 1) return;
  submitted.value = true;
};
</script>

<template>
  <div class="form-page">
    <header>
      <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 관리로 돌아가기</NuxtLink>
      <p class="eyebrow">New building</p>
      <h1>새 지점 추가</h1>
      <p>객실을 등록하기 전에 운영할 건물 또는 지점의 기본 정보를 입력합니다.</p>
    </header>

    <section v-if="submitted" class="success" role="status">
      <div><strong>{{ form.name }} 정보를 준비했습니다.</strong><p>Mock 단계이므로 실제로 저장되지는 않습니다.</p></div>
      <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 목록 보기</NuxtLink>
    </section>

    <form v-else @submit.prevent="submit">
      <div class="form-title"><h2>지점 기본 정보</h2><p>운영 화면과 고객 노출 정보의 기준이 됩니다.</p></div>
      <label><span>지점 이름</span><input v-model="form.name" required maxlength="50" placeholder="예: 진성빌딩" /></label>
      <label><span>주소</span><input v-model="form.address" required placeholder="도로명 주소를 입력하세요" /></label>
      <label><span>운영 층 수</span><input v-model.number="form.floors" type="number" min="1" max="100" /></label>
      <label><span>운영 메모</span><textarea v-model="form.description" rows="4" maxlength="300" placeholder="입주 안내나 현장 운영에 필요한 내용을 입력하세요." /></label>
      <div class="actions"><NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">취소</NuxtLink><button type="submit">지점 정보 준비</button></div>
    </form>
  </div>
</template>

<style scoped>
.form-page { display: grid; gap: 22px; max-width: 800px; }
header a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
header > p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
form { display: grid; gap: 18px; padding: 24px; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.form-title { padding-bottom: 15px; border-bottom: 1px solid #e8eeec; }
h2 { margin: 0; font-size: 16px; }
.form-title p { margin: 6px 0 0; color: #75827e; font-size: 10px; }
label { display: grid; gap: 7px; }
label span { font-size: 10px; font-weight: 800; }
input, textarea { width: 100%; box-sizing: border-box; padding: 11px 12px; border: 1px solid #d4dfdb; border-radius: 10px; font: inherit; font-size: 11px; }
input { min-height: 42px; }
textarea { resize: vertical; }
.actions { display: flex; justify-content: flex-end; gap: 9px; padding-top: 5px; }
.actions a, .actions button, .success a { display: grid; min-height: 40px; box-sizing: border-box; padding: 0 14px; place-items: center; border: 1px solid #d4dfdb; border-radius: 9px; background: #fff; color: #64716c; font: inherit; font-size: 10px; font-weight: 800; text-decoration: none; }
.actions button, .success a { border-color: #176b5b; background: #176b5b; color: #fff; cursor: pointer; }
.success { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 22px; border: 1px solid #b9ddcf; border-radius: 15px; background: #edf8f4; }
.success strong { color: #176b5b; }
.success p { margin: 5px 0 0; color: #687771; font-size: 10px; }
@media (max-width: 600px) { .success { align-items: flex-start; flex-direction: column; } }
</style>

