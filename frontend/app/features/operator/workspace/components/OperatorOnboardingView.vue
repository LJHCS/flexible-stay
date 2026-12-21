<script setup lang="ts">
import type { WorkspaceKind } from "~/types/workspace";
import { operatorRoutes } from "~/routes/operator-routes";

import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";
const identity = useIdentity();
const { selectWorkspace } = useOperatorWorkspace();
const { $workspaceAdapter: api } = useNuxtApp() as unknown as { $workspaceAdapter?: OperatorWorkspaceAdapter };
const error = ref("");
const pending = ref(false);
const config = useRuntimeConfig();
const isApiMode = computed(() => String(config.public.authMode) === "api");

const form = reactive({
  name: "",
  kind: "PERSONAL" as WorkspaceKind,
  buildingName: "",
  address: "",
});
const submitted = ref(false);

const submit = async () => {
  if (pending.value || !form.name.trim() || !form.buildingName.trim() || !form.address.trim()) return;
  if (!isApiMode.value) {
    submitted.value = true;
    return;
  }
  pending.value = true;
  error.value = "";
  try {
    if (!api?.createFirstWorkspace) throw new Error();
    const created = await api.createFirstWorkspace({ ...form });
    submitted.value = true;
    await identity.refresh();
    if (!selectWorkspace(created.slug)) throw new Error();
    await navigateTo(operatorRoutes.building(created.slug, created.buildingId));
  } catch (cause) {
    error.value = submitted.value || (cause as {status?: number}).status === 409
      ? "이미 운영 공간이 만들어졌습니다. 새로고침 후 운영 공간 목록을 확인해 주세요."
      : "운영 공간을 만들지 못했습니다. 입력값과 로그인 상태를 확인해 주세요.";
  } finally {
    pending.value = false;
  }
};
</script>

<template>
  <div class="onboarding-page">
    <header>
      <p class="eyebrow">Operator onboarding</p>
      <h1>첫 운영 공간을 설정해 볼까요?</h1>
      <p>회사뿐 아니라 개인 집주인도 동일한 워크스페이스에서 숙소를 운영할 수 있습니다.</p>
    </header>

    <p v-if="error" role="alert">{{ error }}</p>
    <section v-if="identity.workspaceMemberships.value.length || submitted" class="success" role="status">
      <strong v-if="!isApiMode">데모 환경에서는 새 공간이 저장되지 않습니다.</strong>
      <NuxtLink :to="operatorRoutes.workspaces">워크스페이스 목록 보기</NuxtLink>
    </section>
    <form v-else class="onboarding-card" @submit.prevent="submit">
      <fieldset>
        <legend>운영 주체</legend>
        <div class="kind-grid">
          <label :class="{ selected: form.kind === 'PERSONAL' }">
            <input v-model="form.kind" type="radio" value="PERSONAL" />
            <strong>개인 운영</strong>
            <span>집주인 또는 소규모 호스트가 직접 운영합니다.</span>
          </label>
          <label :class="{ selected: form.kind === 'BUSINESS' }">
            <input v-model="form.kind" type="radio" value="BUSINESS" />
            <strong>사업자 운영</strong>
            <span>법인이나 운영사가 여러 공간과 멤버를 관리합니다.</span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>워크스페이스 정보</legend>
        <label class="field">
          <span>워크스페이스 이름</span>
          <input v-model="form.name" required maxlength="40" placeholder="예: 진성 스테이" />
          <small>첫 지점은 비공개 초안으로 등록됩니다.</small>
        </label>
        <label class="field">
          <span>첫 지점 또는 건물 이름</span>
          <input v-model="form.buildingName" required maxlength="50" placeholder="예: 진성빌딩" />
        </label>
      </fieldset>

      <label class="field"><span>첫 지점 주소</span><input v-model="form.address" required maxlength="500" placeholder="도로명 주소" /></label>
      <button type="submit" :disabled="pending || !form.name.trim() || !form.address.trim() || !form.buildingName.trim()">{{ pending ? "저장 중…" : "운영 공간 만들기" }}</button>
    </form>
  </div>
</template>

<style scoped>
.onboarding-page { width: min(760px, 100%); margin: 0 auto; }
header { margin-bottom: 22px; text-align: center; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 4vw, 42px); letter-spacing: -.05em; }
header > p:last-child { max-width: 560px; margin: 10px auto 0; color: #71807b; font-size: 12px; line-height: 1.7; }
.onboarding-card { display: grid; gap: 24px; padding: 26px; border: 1px solid #dce5e2; border-radius: 18px; background: #fff; }
fieldset { display: grid; gap: 14px; margin: 0; padding: 0; border: 0; }
legend { margin-bottom: 12px; font-size: 14px; font-weight: 850; }
.kind-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.kind-grid label { display: grid; gap: 6px; padding: 17px; border: 1px solid #dce4e1; border-radius: 13px; cursor: pointer; }
.kind-grid label.selected { border-color: #176b5b; background: #f0f8f5; }
.kind-grid input { width: 16px; height: 16px; accent-color: #176b5b; }
.kind-grid strong { font-size: 12px; }
.kind-grid span { color: #73807c; font-size: 10px; line-height: 1.6; }
.field { display: grid; gap: 7px; }
.field span { font-size: 10px; font-weight: 800; }
.field input { min-height: 42px; box-sizing: border-box; padding: 0 12px; border: 1px solid #d4dfdb; border-radius: 10px; font: inherit; font-size: 11px; }
.field small { color: #81908b; font-size: 9px; }
button { min-height: 44px; border: 0; border-radius: 11px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
.success { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 24px; border: 1px solid #b9ddcf; border-radius: 16px; background: #edf8f4; }
.success strong { color: #176b5b; font-size: 15px; }
.success p { max-width: 480px; margin: 7px 0 0; color: #60716b; font-size: 10px; line-height: 1.6; }
.success a { flex: 0 0 auto; padding: 11px 13px; border-radius: 9px; background: #176b5b; color: #fff; font-size: 10px; font-weight: 800; text-decoration: none; }
.unsupported { display: flex; align-items: flex-start; gap: 15px; padding: 26px; border: 1px solid #cfe0da; border-radius: 17px; background: #f6fbf9; }
.unsupported strong { color: #214a3f; font-size: 16px; }
.unsupported p { max-width: 590px; margin: 8px 0 16px; color: #64746e; font-size: 11px; line-height: 1.7; }
.unsupported a { display: inline-flex; padding: 10px 13px; border-radius: 9px; background: #176b5b; color: #fff; font-size: 10px; font-weight: 800; text-decoration: none; }
.unsupported-icon { display: grid; flex: 0 0 32px; width: 32px; height: 32px; place-items: center; border-radius: 50%; background: #dcefe8; color: #176b5b; font-size: 15px; font-weight: 900; }
@media (max-width: 620px) { .kind-grid { grid-template-columns: 1fr; } .success { align-items: flex-start; flex-direction: column; } }
</style>

