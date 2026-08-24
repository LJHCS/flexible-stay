<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";
import { operatorRoutes } from "~/routes/operator-routes";
import type { OperatorWorkspaceProfile } from "../types";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const config = useRuntimeConfig();
const { $workspaceAdapter } = useNuxtApp() as unknown as {
  $workspaceAdapter?: OperatorWorkspaceAdapter;
};
const isApiMode = computed(() => String(config.public.dataMode) === "api");
const emptyProfile = (slug: string): OperatorWorkspaceProfile => ({
  name: "",
  slug,
  kind: "BUSINESS",
  status: "ACTIVE",
  businessNumber: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
});
const form = reactive<OperatorWorkspaceProfile>(emptyProfile(workspaceSlug.value));
const savedSnapshot = ref(JSON.stringify(form));
const saveState = ref<"idle" | "loading" | "saving" | "saved">("idle");
const loadError = ref("");
const saveError = ref("");
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);

const syncProfile = (profile: OperatorWorkspaceProfile) => {
  Object.assign(form, profile);
  savedSnapshot.value = JSON.stringify(form);
};

const loadProfile = async () => {
  if (!$workspaceAdapter) {
    loadError.value = "워크스페이스 데이터 연결을 초기화하지 못했습니다.";
    return;
  }
  saveState.value = "loading";
  loadError.value = "";
  try {
    syncProfile(await $workspaceAdapter.getProfile(workspaceSlug.value));
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : "워크스페이스 정보를 불러오지 못했습니다.";
    syncProfile(emptyProfile(workspaceSlug.value));
  } finally {
    saveState.value = "idle";
  }
};

const save = async () => {
  if (!$workspaceAdapter || !isDirty.value || saveState.value === "saving") return;
  saveState.value = "saving";
  saveError.value = "";
  try {
    const updated = await $workspaceAdapter.updateProfile({
      workspaceSlug: workspaceSlug.value,
      patch: {
        name: form.name,
        kind: form.kind,
        status: form.status,
        businessNumber: form.businessNumber,
        contactName: form.contactName,
        contactPhone: form.contactPhone,
        contactEmail: form.contactEmail,
      },
    });
    syncProfile(updated);
    saveState.value = "saved";
    window.setTimeout(() => {
      saveState.value = "idle";
    }, 1400);
  } catch (error) {
    saveError.value =
      error instanceof Error
        ? error.message
        : "워크스페이스 정보를 저장하지 못했습니다.";
    saveState.value = "idle";
  }
};

onMounted(() => {
  void loadProfile();
});

watch(workspaceSlug, () => {
  void loadProfile();
});
</script>

<template>
  <div class="settings-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Workspace settings</p>
        <h1>워크스페이스 설정</h1>
        <p>운영 주체와 고객 응대에 사용할 기본 정보를 관리합니다.</p>
      </div>
      <button type="button" :disabled="!isDirty || saveState === 'saving' || saveState === 'loading'" @click="save">
        {{ saveState === "saving" ? "저장 중..." : saveState === "saved" ? "저장됨" : "변경사항 저장" }}
      </button>
    </header>

    <nav class="settings-links" aria-label="워크스페이스 설정 메뉴">
      <NuxtLink :to="operatorRoutes.settings(workspaceSlug)" class="active">기본 정보</NuxtLink>
      <NuxtLink :to="operatorRoutes.notificationSettings(workspaceSlug)">알림 설정</NuxtLink>
      <NuxtLink :to="operatorRoutes.members(workspaceSlug)">멤버와 권한</NuxtLink>
      <NuxtLink :to="operatorRoutes.billing(workspaceSlug)">서비스 요금제</NuxtLink>
    </nav>

    <form class="settings-card" @submit.prevent="save">
      <section>
        <div class="section-title">
          <h2>기본 정보</h2>
          <p>사이드바와 운영 문서에 표시되는 워크스페이스 정보입니다.</p>
        </div>
        <div class="field-grid">
          <label>
            <span>워크스페이스 이름</span>
            <input v-model="form.name" maxlength="40" />
          </label>
          <label>
            <span>워크스페이스 주소</span>
            <div class="slug-field"><code>/app/w/</code><input v-model="form.slug" readonly /></div>
            <small>URL 식별자는 고객지원 확인 후 변경할 수 있습니다.</small>
          </label>
          <label>
            <span>운영 유형</span>
            <select v-model="form.kind">
              <option value="PERSONAL">개인 운영</option>
              <option value="BUSINESS">사업자 운영</option>
            </select>
          </label>
          <label>
            <span>사업자 등록번호</span>
            <input v-model="form.businessNumber" inputmode="numeric" />
          </label>
        </div>
      </section>

      <section>
        <div class="section-title">
          <h2>대표 연락처</h2>
          <p>운영 공지와 검수 관련 안내를 받을 담당자입니다.</p>
        </div>
        <div class="field-grid">
          <label><span>담당자 이름</span><input v-model="form.contactName" /></label>
          <label><span>연락처</span><input v-model="form.contactPhone" type="tel" /></label>
          <label class="full"><span>이메일</span><input v-model="form.contactEmail" type="email" /></label>
        </div>
      </section>
    </form>

    <p v-if="loadError || saveError" class="state-note error" role="alert">{{ loadError || saveError }}</p>
    <aside class="mock-note" :class="{ api: isApiMode }">
      <strong>{{ isApiMode ? "API 연결" : "프론트엔드 Mock 설정" }}</strong>
      <span>{{ isApiMode ? "워크스페이스 기본 정보와 연락처를 서버에 저장합니다." : "저장 상태는 Mock 어댑터 메모리에 유지됩니다." }}</span>
    </aside>
  </div>
</template>

<style scoped>
.settings-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
.page-head button { min-height: 42px; padding: 0 16px; border: 0; border-radius: 11px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
.page-head button:disabled { background: #c7d0cd; cursor: not-allowed; }
.source-badge { display: inline-flex; align-items: center; min-height: 34px; padding: 0 11px; border-radius: 99px; background: #e7f2ee; color: #176b5b; font-size: 10px; font-weight: 850; }
.settings-links { display: flex; gap: 7px; overflow-x: auto; padding-bottom: 2px; }
.settings-links a { flex: 0 0 auto; padding: 9px 12px; border-radius: 9px; color: #687570; font-size: 10px; font-weight: 750; text-decoration: none; }
.settings-links a.active { background: #e7f2ee; color: #176b5b; }
.settings-card { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.settings-card section { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 28px; padding: 24px; border-bottom: 1px solid #e8eeec; }
.settings-card section:last-child { border: 0; }
.section-title h2 { margin: 0; font-size: 16px; }
.section-title p { margin: 7px 0 0; color: #76837f; font-size: 10px; line-height: 1.6; }
.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 17px; }
label { display: grid; gap: 7px; }
label.full { grid-column: 1 / -1; }
label > span { font-size: 10px; font-weight: 800; }
input, select { width: 100%; min-height: 40px; box-sizing: border-box; padding: 0 11px; border: 1px solid #d4dfdb; border-radius: 9px; background: #fff; color: #293631; font: inherit; font-size: 11px; }
input:read-only { background: #f5f7f6; color: #76837f; }
select:disabled { background: #f5f7f6; color: #76837f; opacity: 1; }
label small { color: #87928e; font-size: 9px; }
.slug-field { display: flex; align-items: center; border: 1px solid #d4dfdb; border-radius: 9px; overflow: hidden; }
.slug-field code { padding-left: 11px; color: #77837f; font-size: 10px; }
.slug-field input { border: 0; border-radius: 0; }
.mock-note { display: flex; gap: 10px; padding: 13px 15px; border: 1px solid #e8dcc0; border-radius: 12px; background: #fff9eb; color: #796635; font-size: 10px; }
.mock-note.api { border-color: #cfe0da; background: #f0f8f5; color: #41645a; }
.state-note { margin: 0; padding: 12px 14px; border-radius: 11px; font-size: 10px; }
.state-note.error { border: 1px solid #ead0cd; background: #fff5f4; color: #a44943; }
@media (max-width: 760px) { .page-head { align-items: flex-start; } .settings-card section { grid-template-columns: 1fr; } .field-grid { grid-template-columns: 1fr; } label.full { grid-column: auto; } }
</style>

