<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

const operatorWorkspace = useOperatorWorkspace();

const openWorkspace = async (slug: string) => {
  operatorWorkspace.selectWorkspace(slug);
  await navigateTo(operatorRoutes.dashboard(slug));
};
</script>

<template>
  <div class="workspace-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Your workspaces</p>
        <h1>워크스페이스 선택</h1>
        <p>운영할 공간을 선택하면 해당 워크스페이스의 대시보드로 이동합니다.</p>
      </div>
      <NuxtLink :to="operatorRoutes.onboarding">새 워크스페이스</NuxtLink>
    </header>

    <section v-if="operatorWorkspace.memberships.value.length" class="workspace-grid">
      <article
        v-for="membership in operatorWorkspace.memberships.value"
        :key="membership.workspace.id"
      >
        <div class="workspace-icon" aria-hidden="true">{{ membership.workspace.name.slice(0, 1) }}</div>
        <div>
          <span>{{ membership.workspace.kind === "BUSINESS" ? "사업자 운영" : "개인 운영" }}</span>
          <h2>{{ membership.workspace.name }}</h2>
          <p>/app/w/{{ membership.workspace.slug }}</p>
        </div>
        <dl>
          <div><dt>내 역할</dt><dd>{{ membership.role }}</dd></div>
          <div><dt>상태</dt><dd>{{ membership.workspace.status }}</dd></div>
        </dl>
        <button type="button" @click="openWorkspace(membership.workspace.slug)">운영 화면 열기</button>
      </article>
    </section>

    <section v-else class="empty-state">
      <strong>아직 참여 중인 워크스페이스가 없습니다.</strong>
      <p>개인 운영과 사업자 운영 중 상황에 맞는 유형으로 첫 공간을 만들어 보세요.</p>
      <NuxtLink :to="operatorRoutes.onboarding">첫 워크스페이스 만들기</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.workspace-page { display: grid; gap: 22px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
.page-head > a { display: grid; min-height: 42px; padding: 0 16px; place-items: center; border-radius: 11px; background: #176b5b; color: #fff; font-size: 11px; font-weight: 850; text-decoration: none; }
.workspace-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 360px)); gap: 14px; }
.workspace-grid article { display: grid; grid-template-columns: auto 1fr; gap: 14px; padding: 21px; border: 1px solid #dce5e2; border-radius: 16px; background: #fff; }
.workspace-icon { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 13px; background: #e9f4f0; color: #176b5b; font-size: 17px; font-weight: 900; }
.workspace-grid article > div:nth-child(2) > span { color: #176b5b; font-size: 9px; font-weight: 800; }
h2 { margin: 5px 0 3px; font-size: 17px; }
.workspace-grid article > div:nth-child(2) > p { margin: 0; color: #83908c; font-size: 9px; }
dl { display: grid; grid-column: 1 / -1; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0 0; }
dl div { padding: 10px; border-radius: 9px; background: #f5f7f6; }
dt { color: #7f8b87; font-size: 9px; }
dd { margin: 4px 0 0; font-size: 10px; font-weight: 800; }
.workspace-grid button { grid-column: 1 / -1; min-height: 40px; border: 0; border-radius: 9px; background: #176b5b; color: #fff; font: inherit; font-size: 10px; font-weight: 850; cursor: pointer; }
.empty-state { display: grid; justify-items: center; gap: 9px; padding: 50px 24px; border: 1px dashed #cdd8d4; border-radius: 16px; background: #fff; text-align: center; }
.empty-state strong { font-size: 15px; }
.empty-state p { margin: 0; color: #75827e; font-size: 10px; }
.empty-state a { margin-top: 8px; padding: 10px 13px; border-radius: 9px; background: #176b5b; color: #fff; font-size: 10px; font-weight: 800; text-decoration: none; }
@media (max-width: 620px) { .page-head { align-items: flex-start; } }
</style>

