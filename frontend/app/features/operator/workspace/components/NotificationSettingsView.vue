<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { mockNotificationPreferences } from "../mocks/workspace.mock";
import { operatorRoutes } from "~/routes/operator-routes";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const preferences = reactive(mockNotificationPreferences.map((preference) => ({ ...preference })));
const saveState = ref<"idle" | "saved">("idle");

const save = () => {
  saveState.value = "saved";
  window.setTimeout(() => {
    saveState.value = "idle";
  }, 1400);
};
</script>

<template>
  <div class="notification-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.settings(workspaceSlug)">워크스페이스 설정으로 돌아가기</NuxtLink>
        <p class="eyebrow">Notification settings</p>
        <h1>알림 설정</h1>
        <p>운영 이벤트별로 이메일과 문자 수신 여부를 선택합니다.</p>
      </div>
      <button type="button" @click="save">{{ saveState === "saved" ? "저장됨" : "설정 저장" }}</button>
    </header>

    <section class="preference-card">
      <div class="table-head">
        <span>알림 종류</span><span>이메일</span><span>문자</span>
      </div>
      <div v-for="preference in preferences" :key="preference.id" class="preference-row">
        <div><strong>{{ preference.label }}</strong><small>{{ preference.description }}</small></div>
        <label><input v-model="preference.email" type="checkbox" /><span class="switch" /><span class="sr-only">이메일 알림</span></label>
        <label><input v-model="preference.sms" type="checkbox" /><span class="switch" /><span class="sr-only">문자 알림</span></label>
      </div>
    </section>

    <aside class="notice"><strong>안내</strong><span>브라우저 푸시 알림은 앱 설치 없이도 사용할 수 있도록 추후 별도로 제공할 수 있습니다.</span></aside>
  </div>
</template>

<style scoped>
.notification-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
.page-head button { min-height: 42px; padding: 0 16px; border: 0; border-radius: 11px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
.preference-card { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.table-head, .preference-row { display: grid; grid-template-columns: minmax(0, 1fr) 90px 90px; align-items: center; }
.table-head { padding: 13px 22px; border-bottom: 1px solid #e8eeec; color: #7c8985; font-size: 9px; font-weight: 750; text-transform: uppercase; }
.table-head span:not(:first-child) { text-align: center; }
.preference-row { min-height: 76px; padding: 0 22px; border-bottom: 1px solid #edf1ef; }
.preference-row:last-child { border: 0; }
.preference-row > div { display: grid; gap: 4px; }
.preference-row strong { font-size: 12px; }
.preference-row small { color: #74817d; font-size: 10px; }
.preference-row label { position: relative; display: grid; place-items: center; cursor: pointer; }
.preference-row input { position: absolute; opacity: 0; }
.switch { position: relative; width: 35px; height: 20px; border-radius: 99px; background: #cbd4d1; transition: background 150ms ease; }
.switch::after { position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 18%); content: ""; transition: transform 150ms ease; }
input:checked + .switch { background: #176b5b; }
input:checked + .switch::after { transform: translateX(15px); }
.notice { display: flex; gap: 10px; padding: 13px 15px; border: 1px solid #dce5e2; border-radius: 12px; background: #f8faf9; color: #62706b; font-size: 10px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
@media (max-width: 620px) { .page-head { align-items: flex-start; } .table-head, .preference-row { grid-template-columns: minmax(0, 1fr) 58px 58px; } .preference-row { padding: 12px 14px; } .table-head { padding: 12px 14px; } }
</style>

