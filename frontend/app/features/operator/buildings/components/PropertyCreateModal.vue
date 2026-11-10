<script setup lang="ts">
import { ArrowRight, Building2, LoaderCircle, X } from "@lucide/vue";
import type { OperatorPropertyAdapter, OperatorPropertyDetail } from "~/adapters/operator/property-adapter";
import { operatorRoutes } from "~/routes/operator-routes";

const route = useRoute();
const { source, close } = usePropertyRegistration();
const { upsertProperty, selectProperty } = useOperatorPropertyScope();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};
const dialog = ref<HTMLDialogElement | null>(null);
const nameInput = ref<HTMLInputElement | null>(null);
const addressInput = ref<HTMLInputElement | null>(null);
const titleId = useId();
const descriptionId = `${titleId}-description`;
const form = reactive({ name: "", address: "", region: "" });
const isSaving = ref(false);
const errorMessage = ref("");
const createdProperty = shallowRef<OperatorPropertyDetail | null>(null);
let previousOverflow: string | undefined;

function restoreScroll() {
  if (previousOverflow === undefined) return;
  document.body.style.overflow = previousOverflow;
  previousOverflow = undefined;
}

async function syncDialog() {
  if (!dialog.value) return;
  if (source.value && !dialog.value.open) {
    Object.assign(form, { name: "", address: "", region: "" });
    errorMessage.value = "";
    createdProperty.value = null;
    await nextTick();
    if (!source.value || !dialog.value || dialog.value.open) return;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.value.showModal();
    nameInput.value?.focus();
  } else if (!source.value && dialog.value.open) {
    dialog.value.close();
    restoreScroll();
  }
}

function requestClose() {
  if (!isSaving.value) void close();
}

function onBackdropClick(event: MouseEvent) {
  if (event.target !== dialog.value || !dialog.value) return;
  const bounds = dialog.value.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose();
}

async function submitProperty() {
  if (isSaving.value) return;
  errorMessage.value = "";
  if (!form.name.trim() || !form.address.trim()) {
    const missingName = !form.name.trim();
    errorMessage.value = missingName ? "지점명을 입력해 주세요." : "주소를 입력해 주세요.";
    (missingName ? nameInput.value : addressInput.value)?.focus();
    return;
  }
  if (!$operatorAdapter) {
    errorMessage.value = "지점 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return;
  }

  const workspaceSlug = String(route.params.workspaceSlug);
  const registrationSource = source.value ?? "additional";
  isSaving.value = true;
  try {
    // Keep a successful result if navigation fails so retrying never creates it twice.
    createdProperty.value ??= await $operatorAdapter.createProperty({
      workspaceSlug,
      property: {
        name: form.name.trim(),
        address: form.address.trim(),
        neighborhood: form.region.trim() || null,
        timezone: "Asia/Seoul",
        status: "DRAFT",
        overview: null,
        overviewImage: null,
        location: null,
        infra: null,
        spots: null,
        accommodationPolicy: null,
        precautions: null,
      },
    });
    upsertProperty(createdProperty.value);
    selectProperty(createdProperty.value.id);
    await navigateTo({
      path: operatorRoutes.building(workspaceSlug, createdProperty.value.id),
      query: { setup: "1", created: "1", source: registrationSource },
    }, { replace: true });
  } catch (error) {
    errorMessage.value = createdProperty.value
      ? "지점은 생성됐지만 설정 센터를 열지 못했습니다. 다시 눌러 이동해 주세요."
      : error instanceof Error && error.message
        ? error.message
        : "지점을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.";
  } finally {
    isSaving.value = false;
  }
}

watch(source, syncDialog, { flush: "post" });
onMounted(syncDialog);
onBeforeUnmount(() => {
  dialog.value?.close();
  restoreScroll();
});
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="property-create-modal"
      :aria-labelledby="titleId"
      :aria-describedby="descriptionId"
      @cancel.prevent="requestClose"
      @click="onBackdropClick"
    >
      <header class="modal-header">
        <span class="property-icon"><Building2 :size="22" aria-hidden="true" /></span>
        <button class="close-button" type="button" aria-label="지점 등록 닫기" :disabled="isSaving" @click="requestClose">
          <X :size="20" aria-hidden="true" />
        </button>
        <h2 :id="titleId">지점 정보 입력</h2>
        <p :id="descriptionId">기본 정보만 입력하면 지점이 만들어집니다.<br />객실과 요금은 다음 화면에서 설정해 주세요.</p>
      </header>

      <form :aria-busy="isSaving" @submit.prevent="submitProperty">
        <fieldset :disabled="isSaving || !!createdProperty">
          <legend class="sr-only">지점 기본 정보</legend>
          <label>
            <span>지점명 <small>필수</small></span>
            <input ref="nameInput" v-model="form.name" name="property-name" autocomplete="off" placeholder="예: 진성 스테이 강남점" required />
          </label>
          <label>
            <span>주소 <small>필수</small></span>
            <input ref="addressInput" v-model="form.address" name="property-address" autocomplete="street-address" placeholder="예: 서울특별시 강남구 테헤란로 123" required />
          </label>
          <label>
            <span>지역 <small class="optional">선택</small></span>
            <input v-model="form.region" name="property-region" autocomplete="off" placeholder="예: 서울 강남" />
          </label>
        </fieldset>
        <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
        <p class="form-note">입력한 정보는 지점 설정에서 언제든 수정할 수 있어요.</p>
        <footer>
          <button class="secondary-button" type="button" :disabled="isSaving" @click="requestClose">취소</button>
          <button class="primary-button" type="submit" :disabled="isSaving">
            <LoaderCircle v-if="isSaving" class="spin" :size="17" aria-hidden="true" />
            {{ isSaving ? "지점 만드는 중…" : createdProperty ? "설정 센터로 이동" : "지점 만들기" }}
            <ArrowRight v-if="!isSaving" :size="17" aria-hidden="true" />
          </button>
        </footer>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.property-create-modal { box-sizing: border-box; width: min(480px, calc(100% - 32px)); max-height: calc(100dvh - 32px); margin: auto; padding: 0; overflow-y: auto; border: 1px solid var(--op-rule); border-radius: 16px; color: var(--op-ink); background: var(--op-surface); box-shadow: 0 24px 80px rgb(12 35 28 / 24%); font-family: var(--op-font); }
.property-create-modal[open] { animation: property-modal-in 240ms cubic-bezier(.2, .8, .2, 1) both; }
.property-create-modal::backdrop { background: rgb(13 31 27 / 42%); backdrop-filter: blur(3px); animation: property-backdrop-in 220ms ease-out both; }
.modal-header { position: relative; padding: 28px 28px 0; }
.property-icon { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 12px; color: var(--op-primary); background: var(--op-soft); }
.close-button { position: absolute; top: 20px; right: 20px; display: grid; width: 36px; height: 36px; place-items: center; padding: 0; border: 0; border-radius: 8px; color: var(--op-muted); background: transparent; }
.close-button:hover { color: var(--op-ink); background: var(--op-paper); }
h2 { margin: 20px 0 8px; font-size: 23px; font-weight: 700; letter-spacing: -.6px; }
.modal-header p { margin: 0; color: var(--op-muted); font-size: 14px; line-height: 1.7; }
form { padding: 24px 28px 28px; }
fieldset { display: grid; min-width: 0; gap: 18px; margin: 0; padding: 0; border: 0; }
label { display: grid; gap: 8px; }
label > span { display: flex; align-items: baseline; gap: 6px; font-size: 14px; font-weight: 600; }
small { color: var(--op-primary); font-size: 11px; font-weight: 500; }
small.optional { color: var(--op-muted); }
input { box-sizing: border-box; width: 100%; min-height: 46px; padding: 11px 13px; border: 1px solid var(--op-rule-strong); border-radius: 8px; color: var(--op-ink); background: var(--op-surface); font: inherit; font-size: 14px; transition: border-color var(--op-duration), box-shadow var(--op-duration); }
input::placeholder { color: var(--op-muted); }
input:focus { border-color: var(--op-focus); outline: 0; box-shadow: 0 0 0 3px var(--op-soft); }
button { font: inherit; cursor: pointer; }
button:focus-visible { outline: 2px solid var(--op-focus); outline-offset: 3px; }
button:disabled, input:disabled { cursor: wait; opacity: .6; }
.form-note { margin: 18px 0 24px; color: var(--op-muted); font-size: 12px; line-height: 1.6; }
.error-message { margin: 16px 0 0; padding: 10px 12px; border-radius: 8px; color: var(--op-danger); background: var(--op-danger-soft); font-size: 13px; line-height: 1.6; }
footer { display: flex; justify-content: flex-end; gap: 10px; }
footer button { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; gap: 8px; padding: 0 18px; border: 1px solid var(--op-rule); border-radius: 8px; font-size: 14px; font-weight: 600; }
.secondary-button { color: var(--op-body); background: var(--op-surface); }
.secondary-button:hover { background: var(--op-paper); }
.primary-button { border-color: var(--op-primary); color: var(--op-surface); background: var(--op-primary); }
.primary-button:hover { background: var(--op-primary-hover); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.spin { animation: property-spin 900ms linear infinite; }
@keyframes property-modal-in { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes property-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes property-spin { to { transform: rotate(360deg); } }
@media (max-width: 480px) {
  .modal-header { padding: 24px 20px 0; }
  form { padding: 20px; }
  h2 { font-size: 21px; }
  footer .primary-button { flex: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .property-create-modal[open], .property-create-modal::backdrop, .spin { animation: none; }
  input { transition: none; }
}
</style>
