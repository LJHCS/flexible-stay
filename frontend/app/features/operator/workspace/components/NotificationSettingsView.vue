<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { mockNotificationPreferences } from "../mocks/workspace.mock";
import { operatorRoutes } from "~/routes/operator-routes";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const config = useRuntimeConfig();
const isApiMode = computed(() => String(config.public.dataMode) === "api");
const preferences = reactive(mockNotificationPreferences.map((preference) => ({ ...preference })));
const saveState = ref<"idle" | "saved">("idle");

const save = () => {
  if (isApiMode.value) return;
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
      <button type="button" :disabled="isApiMode" @click="save">{{ isApiMode ? "API 미지원" : saveState === "saved" ? "저장됨" : "설정 저장" }}</button>
    </header>

    <section v-if="!isApiMode" class="preference-card">
      <div class="table-head">
        <span>알림 종류</span><span>이메일</span><span>문자</span>
      </div>
      <div v-for="preference in preferences" :key="preference.id" class="preference-row">
        <div><strong>{{ preference.label }}</strong><small>{{ preference.description }}</small></div>
        <label><input v-model="preference.email" type="checkbox" /><span class="switch" /><span class="sr-only">이메일 알림</span></label>
        <label><input v-model="preference.sms" type="checkbox" /><span class="switch" /><span class="sr-only">문자 알림</span></label>
      </div>
    </section>

    <section v-else class="unsupported-card" role="status">
      <span class="unsupported-icon" aria-hidden="true">!</span>
      <div>
        <h2>알림 설정 API가 아직 없습니다.</h2>
        <p>API 모드에서는 저장되지 않는 Mock 설정을 표시하지 않습니다. 알림 채널 조회·수정 endpoint가 준비되면 이 화면에서 연결합니다.</p>
      </div>
    </section>

    <aside class="notice"><strong>안내</strong><span>{{ isApiMode ? "현재 알림 수신 설정은 조회하거나 변경할 수 없습니다." : "이 설정은 Mock 모드의 화면 시연용이며 서버에 저장되지 않습니다." }}</span></aside>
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
.page-head button:disabled { background: #c7d0cd; cursor: not-allowed; }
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
.unsupported-card { display: flex; align-items: flex-start; gap: 14px; padding: 24px; border: 1px solid #cfe0da; border-radius: 16px; background: #f6fbf9; }
.unsupported-card h2 { margin: 0; font-size: 15px; }
.unsupported-card p { max-width: 680px; margin: 7px 0 0; color: #64746e; font-size: 11px; line-height: 1.65; }
.unsupported-icon { display: grid; flex: 0 0 30px; width: 30px; height: 30px; place-items: center; border-radius: 50%; background: #dcefe8; color: #176b5b; font-size: 14px; font-weight: 900; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
@media (max-width: 620px) { .page-head { align-items: flex-start; } .table-head, .preference-row { grid-template-columns: minmax(0, 1fr) 58px 58px; } .preference-row { padding: 12px 14px; } .table-head { padding: 12px 14px; } }
</style>

