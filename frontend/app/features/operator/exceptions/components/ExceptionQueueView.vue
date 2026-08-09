<script setup lang="ts">
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListFilter,
  RefreshCw,
  Search,
  X,
} from "@lucide/vue";
import type {
  OperatorExceptionAdapter,
  OperatorExceptionTask,
} from "~/adapters/operator/exception-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

type LoadState = "idle" | "loading" | "ready" | "error";
type TaskLink = { label: string; to: string };

const config = useRuntimeConfig();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $exceptionAdapter } = useNuxtApp() as unknown as {
  $exceptionAdapter?: OperatorExceptionAdapter;
};
const isMockMode = String(config.public.dataMode) !== "api";

const tasks = ref<OperatorExceptionTask[]>([]);
const loadState = ref<LoadState>("idle");
const loadError = ref("");
const isRefreshing = ref(false);
const queueNotice = ref("");
const searchQuery = ref("");
const selectedSeverity = ref("ALL");
const selectedType = ref("ALL");

const selectedTask = ref<OperatorExceptionTask | null>(null);
const resolutionNote = ref("");
const resolutionError = ref("");
const isResolving = ref(false);
const resolutionTextarea = ref<HTMLTextAreaElement | null>(null);

const typeLabels: Record<string, string> = {
  RESERVATION_APPROVAL_PENDING: "예약 승인 대기",
  HOLD_EXPIRING_SOON: "HOLD 만료 임박",
  SCHEDULE_CONFLICT: "객실 일정 충돌",
  PAYMENT_OVERDUE: "미납",
  FINANCIAL_APPROVAL_REQUIRED: "재무 승인 필요",
  CLEANING_DELAYED: "청소 지연",
  MAINTENANCE_DELAYED: "시설 작업 지연",
};

const severityRanks: Record<string, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};

const severityOptions = computed(() =>
  [...new Set(tasks.value.map((task) => task.severity))].sort(
    (left, right) =>
      (severityRanks[left] ?? 99) - (severityRanks[right] ?? 99),
  ),
);

const typeOptions = computed(() =>
  [...new Set(tasks.value.map((task) => task.exceptionType))].sort((left, right) =>
    typeLabel(left).localeCompare(typeLabel(right), "ko"),
  ),
);

const sortedTasks = computed(() =>
  tasks.value.slice().sort((left, right) => {
    const severityDelta =
      (severityRanks[left.severity] ?? 99) -
      (severityRanks[right.severity] ?? 99);
    if (severityDelta) return severityDelta;
    const leftDue = left.slaDueAt ? new Date(left.slaDueAt).getTime() : Infinity;
    const rightDue = right.slaDueAt ? new Date(right.slaDueAt).getTime() : Infinity;
    return leftDue - rightDue;
  }),
);

const filteredTasks = computed(() => {
  const normalizedQuery = searchQuery.value.trim().toLocaleLowerCase("ko");
  return sortedTasks.value.filter((task) => {
    if (selectedSeverity.value !== "ALL" && task.severity !== selectedSeverity.value) {
      return false;
    }
    if (selectedType.value !== "ALL" && task.exceptionType !== selectedType.value) {
      return false;
    }
    if (!normalizedQuery) return true;
    return [
      task.title,
      task.description,
      task.exceptionType,
      task.targetId,
      task.reservationId,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase("ko").includes(normalizedQuery));
  });
});

const summary = computed(() => ({
  total: tasks.value.length,
  critical: tasks.value.filter((task) => task.severity === "P0").length,
  overdue: tasks.value.filter((task) => isOverdue(task)).length,
  financial: tasks.value.filter((task) => isFinancial(task)).length,
}));

function typeLabel(type: string) {
  return typeLabels[type] ?? type.replaceAll("_", " ");
}

function isFinancial(task: OperatorExceptionTask) {
  return ["PAYMENT_OVERDUE", "FINANCIAL_APPROVAL_REQUIRED"].includes(
    task.exceptionType,
  );
}

function isOverdue(task: OperatorExceptionTask) {
  if (!task.slaDueAt) return false;
  const dueAt = new Date(task.slaDueAt).getTime();
  return Number.isFinite(dueAt) && dueAt < Date.now();
}

function formatDateTime(value: string | null) {
  if (!value) return "기한 없음";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "시간 정보 오류";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function durationLabel(milliseconds: number) {
  const minutes = Math.max(1, Math.round(Math.abs(milliseconds) / 60_000));
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}시간`;
  return `${Math.round(hours / 24)}일`;
}

function slaLabel(task: OperatorExceptionTask) {
  if (!task.slaDueAt) return "SLA 기한 없음";
  const difference = new Date(task.slaDueAt).getTime() - Date.now();
  if (!Number.isFinite(difference)) return "SLA 정보 오류";
  return difference < 0
    ? `${durationLabel(difference)} 지연`
    : `${durationLabel(difference)} 남음`;
}

function payloadString(task: OperatorExceptionTask, key: string) {
  const value = task.actionPayload[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function taskLinks(task: OperatorExceptionTask): TaskLink[] {
  const links: TaskLink[] = [];
  const reservationId = task.reservationId ?? payloadString(task, "reservation_id");
  const roomId = payloadString(task, "room_id");
  if (reservationId) {
    links.push({
      label: "예약 보기",
      to: operatorRoutes.reservation(workspaceSlug.value, reservationId),
    });
  }
  if (roomId) {
    links.push({
      label: "객실 보기",
      to: operatorRoutes.room(workspaceSlug.value, roomId),
    });
  } else if (task.buildingId) {
    links.push({
      label: "지점 보기",
      to: operatorRoutes.building(workspaceSlug.value, task.buildingId),
    });
  }
  return links;
}

async function loadQueue(options: { refreshSource: boolean; announce: boolean }) {
  loadError.value = "";
  queueNotice.value = "";
  if (loadState.value === "idle") loadState.value = "loading";
  isRefreshing.value = true;

  try {
    if (!$exceptionAdapter) {
      throw new Error("운영 예외 데이터 연결을 초기화하지 못했습니다.");
    }
    const refreshedCount = options.refreshSource
      ? await $exceptionAdapter.refresh(workspaceSlug.value)
      : 0;
    const openTasks = await $exceptionAdapter.listOpen(workspaceSlug.value, {
      refresh: false,
    });
    tasks.value = [...openTasks];
    loadState.value = "ready";
    if (options.announce) {
      queueNotice.value = refreshedCount
        ? `${refreshedCount}건의 예외를 새로 만들거나 갱신했습니다.`
        : "현재 운영 데이터를 기준으로 예외 큐를 다시 확인했습니다.";
    }
  } catch (error) {
    tasks.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "운영 예외를 불러오지 못했습니다.";
    loadState.value = "error";
  } finally {
    isRefreshing.value = false;
  }
}

function refreshQueue() {
  if (isRefreshing.value) return;
  void loadQueue({ refreshSource: true, announce: true });
}

function resetFilters() {
  searchQuery.value = "";
  selectedSeverity.value = "ALL";
  selectedType.value = "ALL";
}

async function openResolution(task: OperatorExceptionTask) {
  selectedTask.value = task;
  resolutionNote.value = "";
  resolutionError.value = "";
  await nextTick();
  resolutionTextarea.value?.focus();
}

function closeResolution() {
  if (isResolving.value) return;
  selectedTask.value = null;
  resolutionNote.value = "";
  resolutionError.value = "";
}

async function submitResolution() {
  if (!$exceptionAdapter || !selectedTask.value || isResolving.value) return;
  const note = resolutionNote.value.trim();
  if (note.length < 2) {
    resolutionError.value = "해결 근거를 두 글자 이상 입력해 주세요.";
    return;
  }

  const taskId = selectedTask.value.id;
  isResolving.value = true;
  resolutionError.value = "";
  try {
    await $exceptionAdapter.resolve(workspaceSlug.value, taskId, note);
    tasks.value = tasks.value.filter((task) => task.id !== taskId);
    queueNotice.value =
      "예외를 해결 처리했습니다. 원인 상태가 남아 있으면 다음 갱신 때 다시 생성될 수 있습니다.";
    closeResolution();
  } catch (error) {
    resolutionError.value =
      error instanceof Error ? error.message : "예외를 해결 처리하지 못했습니다.";
  } finally {
    isResolving.value = false;
    if (selectedTask.value?.id === taskId && !resolutionError.value) {
      closeResolution();
    }
  }
}

watch(workspaceSlug, () => {
  resetFilters();
  loadState.value = "loading";
  void loadQueue({ refreshSource: true, announce: false });
});

onMounted(() => {
  loadState.value = "loading";
  void loadQueue({ refreshSource: true, announce: false });
});
</script>

<template>
  <div class="exception-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Operations exception queue</p>
        <h1>운영 예외</h1>
        <p class="page-description">
          예약·수납·청소·시설 운영에서 자동 감지된 열린 예외를 우선순위대로 확인합니다.
        </p>
        <span class="source-badge" :data-mode="isMockMode ? 'mock' : 'api'">
          {{ isMockMode ? "Mock 데이터" : "Backend exceptions API" }}
        </span>
      </div>
      <button
        type="button"
        class="refresh-button"
        :disabled="isRefreshing"
        @click="refreshQueue"
      >
        <RefreshCw :size="16" :class="{ spinning: isRefreshing }" aria-hidden="true" />
        {{ isRefreshing ? "확인 중" : "예외 새로고침" }}
      </button>
    </header>

    <aside class="scope-notice">
      <AlertTriangle :size="18" aria-hidden="true" />
      <div>
        <strong>해결 처리는 원인 업무를 변경하지 않습니다.</strong>
        <span>
          이 화면은 예외 레코드를 닫습니다. 결제·청소·시설 상태가 그대로면 다음 갱신 때 같은 원인이 다시 감지될 수 있습니다.
        </span>
      </div>
    </aside>

    <p v-if="queueNotice" class="queue-notice" role="status">
      <CheckCircle2 :size="15" aria-hidden="true" />
      {{ queueNotice }}
    </p>

    <section class="summary-grid" aria-label="운영 예외 요약">
      <article>
        <span>열린 예외</span>
        <strong>{{ summary.total }}</strong>
        <small>현재 큐 전체</small>
      </article>
      <article data-tone="critical">
        <span>P0 즉시 대응</span>
        <strong>{{ summary.critical }}</strong>
        <small>운영 중단 위험</small>
      </article>
      <article data-tone="overdue">
        <span>SLA 지연</span>
        <strong>{{ summary.overdue }}</strong>
        <small>기한이 지난 항목</small>
      </article>
      <article data-tone="financial">
        <span>수납·재무</span>
        <strong>{{ summary.financial }}</strong>
        <small>미납·승인 필요</small>
      </article>
    </section>

    <section class="queue-panel" aria-labelledby="queue-title">
      <header class="panel-header">
        <div>
          <p class="eyebrow">Open queue</p>
          <h2 id="queue-title">처리할 예외</h2>
          <span v-if="loadState === 'ready'">
            {{ tasks.length }}건 중 {{ filteredTasks.length }}건 표시
          </span>
        </div>
        <ListFilter :size="19" aria-hidden="true" />
      </header>

      <div class="filter-bar">
        <label class="search-field">
          <span class="sr-only">예외 검색</span>
          <Search :size="15" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="제목, 대상 ID, 예약 ID 검색"
          />
        </label>
        <label>
          <span>심각도</span>
          <select v-model="selectedSeverity">
            <option value="ALL">전체</option>
            <option v-for="severity in severityOptions" :key="severity" :value="severity">
              {{ severity }}
            </option>
          </select>
        </label>
        <label>
          <span>유형</span>
          <select v-model="selectedType">
            <option value="ALL">전체</option>
            <option v-for="type in typeOptions" :key="type" :value="type">
              {{ typeLabel(type) }}
            </option>
          </select>
        </label>
        <button
          v-if="searchQuery || selectedSeverity !== 'ALL' || selectedType !== 'ALL'"
          type="button"
          class="reset-button"
          @click="resetFilters"
        >
          초기화
        </button>
      </div>

      <div v-if="loadState === 'loading'" class="loading-list" aria-live="polite">
        <span class="sr-only">운영 예외를 불러오는 중입니다.</span>
        <div v-for="index in 3" :key="index" class="loading-card" />
      </div>

      <div v-else-if="loadState === 'error'" class="state-panel state-panel--error" role="alert">
        <AlertTriangle :size="24" aria-hidden="true" />
        <strong>운영 예외를 불러오지 못했습니다.</strong>
        <p>{{ loadError }}</p>
        <button type="button" @click="loadQueue({ refreshSource: true, announce: false })">
          다시 시도
        </button>
      </div>

      <div v-else-if="!tasks.length" class="state-panel">
        <CheckCircle2 :size="28" aria-hidden="true" />
        <strong>열린 운영 예외가 없습니다.</strong>
        <p>현재 백엔드 감지 조건에 해당하는 미처리 항목이 없습니다.</p>
      </div>

      <div v-else-if="!filteredTasks.length" class="state-panel">
        <Search :size="26" aria-hidden="true" />
        <strong>조건에 맞는 예외가 없습니다.</strong>
        <p>검색어나 필터를 바꿔 주세요.</p>
        <button type="button" @click="resetFilters">필터 초기화</button>
      </div>

      <div v-else class="task-list">
        <article
          v-for="task in filteredTasks"
          :key="task.id"
          class="task-card"
          :data-severity="task.severity"
        >
          <header class="task-header">
            <div class="task-badges">
              <span class="severity-badge">{{ task.severity }}</span>
              <span class="type-badge">{{ typeLabel(task.exceptionType) }}</span>
            </div>
            <div class="sla" :data-overdue="isOverdue(task)">
              <Clock :size="14" aria-hidden="true" />
              <strong>{{ slaLabel(task) }}</strong>
              <span>{{ formatDateTime(task.slaDueAt) }}</span>
            </div>
          </header>

          <div class="task-content">
            <div>
              <h3>{{ task.title }}</h3>
              <p>{{ task.description ?? "추가 설명이 없습니다." }}</p>
            </div>
            <dl>
              <div>
                <dt>감지 시각</dt>
                <dd>{{ formatDateTime(task.createdAt) }}</dd>
              </div>
              <div>
                <dt>대상</dt>
                <dd>{{ task.targetType }} · <code>{{ task.targetId }}</code></dd>
              </div>
            </dl>
          </div>

          <p v-if="isFinancial(task)" class="boundary-note">
            현재 API는 청구·결제 상세를 제공하지 않아 예약 단위 정보까지만 연결합니다.
          </p>

          <footer class="task-footer">
            <nav v-if="taskLinks(task).length" aria-label="관련 업무 바로가기">
              <NuxtLink v-for="link in taskLinks(task)" :key="link.to" :to="link.to">
                {{ link.label }}
                <ExternalLink :size="13" aria-hidden="true" />
              </NuxtLink>
            </nav>
            <span v-else>연결 가능한 상세 API가 없습니다.</span>
            <button type="button" @click="openResolution(task)">
              해결 처리
            </button>
          </footer>
        </article>
      </div>
    </section>

    <Teleport to="body">
      <div
        v-if="selectedTask"
        class="dialog-backdrop"
        role="presentation"
        tabindex="-1"
        @click.self="closeResolution"
        @keydown.esc="closeResolution"
      >
        <section
          class="resolution-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolution-title"
          aria-describedby="resolution-description"
        >
          <header>
            <div>
              <p class="eyebrow">Resolve exception</p>
              <h2 id="resolution-title">예외 해결 처리</h2>
            </div>
            <button
              type="button"
              class="close-button"
              aria-label="해결 처리 창 닫기"
              :disabled="isResolving"
              @click="closeResolution"
            >
              <X :size="18" aria-hidden="true" />
            </button>
          </header>
          <p id="resolution-description" class="dialog-task">
            <strong>{{ selectedTask.title }}</strong>
            <span>{{ selectedTask.description }}</span>
          </p>
          <form @submit.prevent="submitResolution">
            <label for="resolution-note">해결 근거</label>
            <textarea
              id="resolution-note"
              ref="resolutionTextarea"
              v-model="resolutionNote"
              rows="5"
              maxlength="1000"
              placeholder="확인한 내용과 후속 조치를 기록해 주세요."
              :disabled="isResolving"
            />
            <small>
              예외 상태만 RESOLVED로 변경됩니다. 원인 업무는 별도 화면에서 처리해야 합니다.
            </small>
            <p v-if="resolutionError" class="form-error" role="alert">
              {{ resolutionError }}
            </p>
            <div class="dialog-actions">
              <button type="button" :disabled="isResolving" @click="closeResolution">
                취소
              </button>
              <button type="submit" class="resolve-button" :disabled="isResolving">
                {{ isResolving ? "처리 중" : "해결 완료" }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.exception-page {
  display: grid;
  gap: 18px;
  color: var(--admin-ink, #1d2925);
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.eyebrow {
  margin: 0 0 7px;
  color: var(--admin-primary, #176b5b);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: .12em;
  text-transform: uppercase;
}

h1,
h2,
h3,
p {
  margin-top: 0;
}

h1 {
  margin-bottom: 7px;
  font-size: clamp(29px, 4vw, 40px);
  letter-spacing: -.05em;
}

.page-description {
  margin-bottom: 10px;
  color: var(--admin-muted, #71807b);
  font-size: 12px;
}

.source-badge {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: 999px;
  background: #e7f4ef;
  color: #176b5b;
  font-size: 9px;
  font-weight: 800;
}

.source-badge[data-mode="mock"] {
  background: #fff1d8;
  color: #8b611c;
}

.refresh-button,
.reset-button,
.state-panel button,
.task-footer button,
.dialog-actions button,
.close-button {
  border: 0;
  font: inherit;
}

.refresh-button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 10px;
  background: var(--admin-primary, #176b5b);
  color: #fff;
  cursor: pointer;
  font-size: 10px;
  font-weight: 850;
}

.refresh-button:disabled {
  cursor: progress;
  opacity: .65;
}

.spinning {
  animation: spin .8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.scope-notice,
.queue-notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 15px;
  border: 1px solid #e8dcc0;
  border-radius: 12px;
  background: #fff9eb;
  color: #745e2c;
}

.scope-notice div {
  display: grid;
  gap: 3px;
}

.scope-notice strong,
.scope-notice span,
.queue-notice {
  font-size: 10px;
  line-height: 1.55;
}

.queue-notice {
  align-items: center;
  margin: 0;
  border-color: #cce3da;
  background: #eff8f4;
  color: #176b5b;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.summary-grid article {
  display: grid;
  gap: 5px;
  padding: 16px;
  border: 1px solid var(--admin-border, #dde5e2);
  border-radius: 13px;
  background: #fff;
}

.summary-grid span,
.summary-grid small {
  color: var(--admin-muted, #71807b);
  font-size: 9px;
}

.summary-grid strong {
  font-size: 25px;
  letter-spacing: -.04em;
}

.summary-grid article[data-tone="critical"] strong { color: #b44236; }
.summary-grid article[data-tone="overdue"] strong { color: #a56125; }
.summary-grid article[data-tone="financial"] strong { color: #5267a1; }

.queue-panel {
  overflow: hidden;
  border: 1px solid var(--admin-border, #dde5e2);
  border-radius: 16px;
  background: #fff;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px;
  border-bottom: 1px solid #e8eeec;
}

.panel-header h2 {
  margin-bottom: 4px;
  font-size: 17px;
}

.panel-header span {
  color: var(--admin-muted, #71807b);
  font-size: 9px;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(230px, 1fr) 140px minmax(180px, 230px) auto;
  gap: 9px;
  padding: 13px 16px;
  border-bottom: 1px solid #edf1ef;
  background: #f8faf9;
}

.filter-bar label {
  display: grid;
  gap: 5px;
  color: var(--admin-muted, #71807b);
  font-size: 9px;
  font-weight: 750;
}

.filter-bar input,
.filter-bar select {
  min-height: 37px;
  box-sizing: border-box;
  padding: 0 10px;
  border: 1px solid #d7e0dd;
  border-radius: 9px;
  background: #fff;
  color: var(--admin-ink, #1d2925);
  font: inherit;
  font-size: 10px;
}

.search-field {
  position: relative;
}

.search-field svg {
  position: absolute;
  bottom: 11px;
  left: 10px;
  color: #7d8a85;
}

.search-field input {
  padding-left: 32px;
}

.reset-button {
  align-self: end;
  min-height: 37px;
  padding: 0 11px;
  border: 1px solid #d7e0dd;
  border-radius: 9px;
  background: #fff;
  color: var(--admin-primary, #176b5b);
  cursor: pointer;
  font-size: 9px;
  font-weight: 800;
}

.task-list,
.loading-list {
  display: grid;
  gap: 11px;
  padding: 14px;
}

.task-card {
  overflow: hidden;
  border: 1px solid #dfe6e3;
  border-left: 4px solid #aab5b1;
  border-radius: 12px;
  background: #fff;
}

.task-card[data-severity="P0"] { border-left-color: #b44236; }
.task-card[data-severity="P1"] { border-left-color: #d28a36; }
.task-card[data-severity="P2"] { border-left-color: #6681a5; }

.task-header,
.task-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  background: #fafbfb;
}

.task-header {
  border-bottom: 1px solid #edf1ef;
}

.task-badges,
.task-footer nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.severity-badge,
.type-badge {
  display: inline-flex;
  padding: 4px 7px;
  border-radius: 999px;
  background: #edf1ef;
  color: #58665f;
  font-size: 8px;
  font-weight: 900;
}

.task-card[data-severity="P0"] .severity-badge {
  background: #fae8e5;
  color: #a83d32;
}

.task-card[data-severity="P1"] .severity-badge {
  background: #fff0dd;
  color: #925b20;
}

.sla {
  display: grid;
  grid-template-columns: auto auto;
  align-items: center;
  gap: 1px 5px;
  color: #67756f;
  text-align: right;
}

.sla svg { grid-row: 1 / 3; }
.sla strong { font-size: 9px; }
.sla span { font-size: 8px; }
.sla[data-overdue="true"] { color: #ae4237; }

.task-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 20px;
  padding: 15px;
}

.task-content h3 {
  margin-bottom: 6px;
  font-size: 14px;
}

.task-content p {
  margin-bottom: 0;
  color: var(--admin-muted, #71807b);
  font-size: 10px;
  line-height: 1.6;
}

.task-content dl {
  display: grid;
  gap: 8px;
  min-width: 210px;
  margin: 0;
}

.task-content dl div {
  display: grid;
  gap: 2px;
}

.task-content dt {
  color: var(--admin-muted, #71807b);
  font-size: 8px;
}

.task-content dd {
  margin: 0;
  color: #46534e;
  font-size: 9px;
}

.task-content code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 8px;
}

.boundary-note {
  margin: 0 14px 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f0f3fa;
  color: #56698f;
  font-size: 9px;
}

.task-footer {
  border-top: 1px solid #edf1ef;
}

.task-footer nav a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--admin-primary, #176b5b);
  font-size: 9px;
  font-weight: 800;
  text-decoration: none;
}

.task-footer > span {
  color: var(--admin-muted, #71807b);
  font-size: 9px;
}

.task-footer button,
.state-panel button {
  min-height: 31px;
  padding: 0 10px;
  border-radius: 8px;
  background: var(--admin-primary, #176b5b);
  color: #fff;
  cursor: pointer;
  font-size: 9px;
  font-weight: 850;
}

.state-panel {
  display: grid;
  justify-items: center;
  gap: 7px;
  min-height: 220px;
  place-content: center;
  padding: 24px;
  color: #5f6d67;
  text-align: center;
}

.state-panel strong { font-size: 14px; }
.state-panel p { max-width: 480px; margin-bottom: 4px; font-size: 10px; }
.state-panel--error { color: #9c4037; }

.loading-card {
  height: 132px;
  border-radius: 12px;
  background: linear-gradient(90deg, #f1f4f3 25%, #fafbfb 45%, #f1f4f3 65%);
  background-size: 220% 100%;
  animation: shimmer 1.2s infinite;
}

@keyframes shimmer {
  to { background-position: -220% 0; }
}

.dialog-backdrop {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(20 31 27 / 58%);
}

.resolution-dialog {
  width: min(520px, 100%);
  overflow: hidden;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 24px 70px rgb(17 31 26 / 28%);
}

.resolution-dialog > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px;
  border-bottom: 1px solid #e8eeec;
}

.resolution-dialog h2 {
  margin-bottom: 0;
  font-size: 18px;
}

.close-button {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 8px;
  background: #f0f3f2;
  color: #52605a;
  cursor: pointer;
}

.dialog-task {
  display: grid;
  gap: 4px;
  margin: 16px 20px 0;
  padding: 12px;
  border-radius: 10px;
  background: #f7f9f8;
}

.dialog-task strong { font-size: 11px; }
.dialog-task span { color: #6a7872; font-size: 9px; line-height: 1.5; }

.resolution-dialog form {
  display: grid;
  gap: 7px;
  padding: 16px 20px 20px;
}

.resolution-dialog label {
  font-size: 10px;
  font-weight: 850;
}

.resolution-dialog textarea {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  padding: 10px;
  border: 1px solid #ccd8d4;
  border-radius: 9px;
  color: #26342f;
  font: inherit;
  font-size: 11px;
  line-height: 1.55;
}

.resolution-dialog textarea:focus-visible,
.filter-bar input:focus-visible,
.filter-bar select:focus-visible,
button:focus-visible,
a:focus-visible {
  outline: 2px solid var(--admin-primary, #176b5b);
  outline-offset: 2px;
}

.resolution-dialog small {
  color: #74817c;
  font-size: 8px;
  line-height: 1.5;
}

.form-error {
  margin-bottom: 0;
  color: #a53e34;
  font-size: 9px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 7px;
  margin-top: 8px;
}

.dialog-actions button {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid #d7e0dd;
  border-radius: 9px;
  background: #fff;
  color: #50605a;
  cursor: pointer;
  font-size: 9px;
  font-weight: 800;
}

.dialog-actions .resolve-button {
  border-color: var(--admin-primary, #176b5b);
  background: var(--admin-primary, #176b5b);
  color: #fff;
}

.dialog-actions button:disabled,
.close-button:disabled { cursor: progress; opacity: .6; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@media (max-width: 900px) {
  .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filter-bar { grid-template-columns: 1fr 1fr; }
  .search-field { grid-column: 1 / -1; }
  .task-content { grid-template-columns: 1fr; }
  .task-content dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 620px) {
  .page-header,
  .task-header,
  .task-footer { align-items: flex-start; flex-direction: column; }
  .refresh-button { width: 100%; justify-content: center; }
  .summary-grid,
  .filter-bar { grid-template-columns: 1fr; }
  .search-field { grid-column: auto; }
  .task-content dl { grid-template-columns: 1fr; min-width: 0; }
  .sla { text-align: left; }
  .dialog-backdrop { align-items: end; padding: 0; }
  .resolution-dialog { border-radius: 16px 16px 0 0; }
}
</style>
