<script setup lang="ts">
import {
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Plus,
  RefreshCw,
  Search,
} from "@lucide/vue";
import type {
  OperatorExceptionAdapter,
  OperatorExceptionTask,
} from "~/adapters/operator/exception-adapter";
import { operatorRoutes } from "~/routes/operator-routes";
import { useOperationsPreview } from "../composables/useOperationsPreview";
import {
  dateInSeoul,
  taskOriginForException,
  taskOriginLabels,
  workStatusLabels,
} from "../types";
import type { OperationTask, TaskOrigin, WorkStatus } from "../types";
import OperationBranch from "./OperationBranch.vue";
import OperationsDialog from "./OperationsDialog.vue";
import OperationsPreviewNotice from "./OperationsPreviewNotice.vue";

interface WorkRow {
  id: string;
  title: string;
  description: string;
  origin: TaskOrigin;
  category: string;
  location: string;
  assignee: string | null;
  dueDate: string;
  urgent: boolean;
  status: WorkStatus;
  task?: OperationTask;
  exception?: OperatorExceptionTask;
}

const route = useRoute();
const identity = useIdentity();
const { selectedPropertyId } = useOperatorPropertyScope();
const preview = useOperationsPreview();
const { isPreview, data, workspaceSlug } = preview;
const { $exceptionAdapter } = useNuxtApp() as unknown as {
  $exceptionAdapter?: OperatorExceptionAdapter;
};
const exceptions = ref<OperatorExceptionTask[]>([]);
const loading = ref(true);
const loadError = ref("");
const notice = ref("");
const search = ref("");
const origin = ref<TaskOrigin | "all">("all");
const status = ref<WorkStatus | "active" | "all">("active");
const assignment = ref("all");
const categoryFilter = ref("all");
const selectedId = ref<string | null>(null);
const creating = ref(false);
const saving = ref(false);
const formError = ref("");
const note = ref("");
const editAssignee = ref("");
const editStatus = ref<WorkStatus>("open");
const createForm = reactive({
  title: "",
  description: "",
  origin: "internal" as TaskOrigin,
  category: "점검",
  room: "",
  assignee: "",
  dueDate: dateInSeoul(),
  priority: "normal" as "normal" | "urgent",
});
let requestSequence = 0;
let handledTaskQuery: string | undefined;

const exceptionLabels: Record<string, string> = {
  RESERVATION_APPROVAL_PENDING: "예약 승인",
  HOLD_EXPIRING_SOON: "예약 확인",
  SCHEDULE_CONFLICT: "일정 확인",
  PAYMENT_OVERDUE: "미납 확인",
  FINANCIAL_APPROVAL_REQUIRED: "금전 확인",
  CLEANING_DELAYED: "청소",
  MAINTENANCE_DELAYED: "수리",
};
const rows = computed<WorkRow[]>(() =>
  [
    ...data.value.tasks.filter(preview.matchesScope).map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      origin: task.origin,
      category: task.category,
      location: `${task.buildingName}${task.room ? ` · ${task.room}` : ""}`,
      assignee: task.assignee,
      dueDate: task.dueDate,
      urgent: task.priority === "urgent",
      status: task.status,
      task,
    })),
    ...exceptions.value
      .filter(
        (task) =>
          selectedPropertyId.value === "all" ||
          task.buildingId === selectedPropertyId.value,
      )
      .map((exception) => ({
        id: exception.id,
        title: exception.title,
        description: exception.description ?? "",
        origin: taskOriginForException(exception.exceptionType),
        category: exceptionLabels[exception.exceptionType] ?? "운영 확인",
        location: "자동 감지",
        assignee: null,
        dueDate: exception.slaDueAt
          ? dateInSeoul(new Date(exception.slaDueAt))
          : "",
        urgent: exception.severity === "P0",
        status: "open" as const,
        exception,
      })),
  ].sort(
    (a, b) =>
      Number(b.urgent) - Number(a.urgent) ||
      (a.dueDate || "9999").localeCompare(b.dueDate || "9999"),
  ),
);

const overdue = (row: WorkRow) =>
  row.status !== "done" &&
  (row.exception?.slaDueAt
    ? new Date(row.exception.slaDueAt).getTime() < Date.now()
    : Boolean(row.dueDate && row.dueDate < dateInSeoul()));
const active = computed(() =>
  rows.value.filter((row) => row.status !== "done"),
);
const filtered = computed(() =>
  rows.value.filter((row) => {
    if (origin.value !== "all" && row.origin !== origin.value) return false;
    if (
      status.value === "active"
        ? row.status === "done"
        : status.value !== "all" && row.status !== status.value
    )
      return false;
    if (
      assignment.value === "mine" &&
      row.assignee !== identity.user.value?.name
    )
      return false;
    if (assignment.value === "unassigned" && row.assignee !== "") return false;
    if (categoryFilter.value !== "all" && row.category !== categoryFilter.value)
      return false;
    return `${row.title} ${row.description} ${row.location} ${row.assignee ?? ""}`
      .toLowerCase()
      .includes(search.value.trim().toLowerCase());
  }),
);
const selected = computed(() =>
  rows.value.find((row) => row.id === selectedId.value),
);
const origins = [
  { value: "all", label: "전체" },
  ...Object.entries(taskOriginLabels).map(([value, label]) => ({
    value,
    label,
  })),
] as { value: TaskOrigin | "all"; label: string }[];

const { $workspaceAdapter } = useNuxtApp() as unknown as {
  $workspaceAdapter?: import("~/adapters/operator/workspace-adapter").OperatorWorkspaceAdapter;
};
async function loadQueue(refreshSource: boolean | "policy" = false) {
  const sequence = ++requestSequence;
  loading.value = true;
  loadError.value = "";
  try {
    if (!$exceptionAdapter) throw new Error("업무 목록을 불러올 수 없습니다.");
    const slug = workspaceSlug.value;
    if (refreshSource === "policy") {
      refreshSource = $workspaceAdapter?.getPolicy
        ? (await $workspaceAdapter.getPolicy(slug)).exceptionRefresh
        : true;
      if (sequence !== requestSequence) return;
    }
    if (refreshSource) await $exceptionAdapter.refresh(slug);
    const result = await $exceptionAdapter.listOpen(slug, { refresh: false });
    if (sequence === requestSequence) exceptions.value = [...result];
  } catch (error) {
    if (sequence !== requestSequence) return;
    exceptions.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "업무 목록을 불러오지 못했습니다.";
  } finally {
    if (sequence === requestSequence) loading.value = false;
  }
}

function openTask(row: WorkRow) {
  selectedId.value = row.id;
  editAssignee.value = row.assignee ?? "";
  editStatus.value = row.status;
  note.value = "";
  formError.value = "";
}
function openCreation() {
  Object.assign(createForm, {
    title: "",
    description: "",
    origin: "internal",
    category: "점검",
    room: "",
    assignee: "",
    dueDate: dateInSeoul(),
    priority: "normal",
  });
  formError.value = "";
  creating.value = true;
}
async function createTask() {
  if (!preview.canCreate.value) return;
  if (!createForm.title.trim()) {
    formError.value = "작업 제목을 입력해 주세요.";
    return;
  }
  const branch = preview.creationScope();
  if (!branch) return;
  const task = await preview.createTask({
    ...createForm,
    ...branch,
    title: createForm.title.trim(),
    assignee: createForm.assignee.trim(),
    status: "open",
  });
  if (!task) return;
  creating.value = false;
  origin.value = "all";
  status.value = "active";
  assignment.value = "all";
  categoryFilter.value = "all";
  search.value = "";
  notice.value = "작업을 등록했습니다.";
  const row = rows.value.find((candidate) => candidate.id === task.id);
  if (row) openTask(row);
}
async function saveTask() {
  const row = selected.value;
  if (!row || saving.value) return;
  if (
    (row.exception || editStatus.value === "done") &&
    note.value.trim().length < 2
  ) {
    formError.value = "확인한 결과를 두 글자 이상 기록해 주세요.";
    return;
  }
  formError.value = "";
  saving.value = true;
  const slug = workspaceSlug.value;
  try {
    if (row.task) {
      const changes: string[] = [];
      if (row.task.assignee !== editAssignee.value.trim())
        changes.push(
          `담당: ${row.task.assignee || "미배정"} → ${editAssignee.value.trim() || "미배정"}`,
        );
      if (row.task.status !== editStatus.value)
        changes.push(
          `상태: ${workStatusLabels[row.task.status]} → ${workStatusLabels[editStatus.value]}`,
        );
      const text = [...changes, note.value.trim()].filter(Boolean).join("\n");
      const entry = text
        ? `${identity.user.value?.name ?? "운영자"} · ${text}`
        : undefined;
      const patch = {
        assignee: editAssignee.value.trim(),
        status: editStatus.value,
      };
      if (isPreview) {
        Object.assign(row.task, patch);
        if (entry)
          row.task.notes.push({ text: entry, at: new Date().toISOString() });
      } else if (
        !(await preview.update(row.task, `/tasks/${row.id}`, {
          ...patch,
          note: entry,
        }))
      )
        return;
    } else if (row.exception && $exceptionAdapter) {
      await $exceptionAdapter.resolve(slug, row.id, note.value.trim());
      if (slug !== workspaceSlug.value) return;
      exceptions.value = exceptions.value.filter((task) => task.id !== row.id);
    } else throw new Error("처리할 업무를 찾을 수 없습니다.");
    selectedId.value = null;
    notice.value = row.exception
      ? "확인 기록을 저장했습니다. 예약 승인·수납·현장 작업은 해당 업무에서 처리해 주세요."
      : "작업 변경사항을 반영했습니다.";
  } catch (error) {
    formError.value =
      error instanceof Error
        ? error.message
        : "변경사항을 저장하지 못했습니다.";
  } finally {
    saving.value = false;
  }
}

function reservationId(row: WorkRow) {
  const id =
    row.exception?.reservationId ?? row.exception?.actionPayload.reservation_id;
  return typeof id === "string" ? id : null;
}
function roomId(row: WorkRow) {
  const id = row.exception?.actionPayload.room_id;
  return typeof id === "string" ? id : null;
}
watch(
  [rows, () => route.query.task_id],
  () => {
    const id = route.query.task_id;
    if (typeof id === "string" && handledTaskQuery !== id) {
      const row = rows.value.find((candidate) => candidate.id === id);
      if (row) {
        handledTaskQuery = id;
        openTask(row);
      }
    }
  },
  { immediate: true },
);
watch([workspaceSlug, selectedPropertyId], () => {
  selectedId.value = null;
  creating.value = false;
  notice.value = "";
  search.value = "";
  origin.value = "all";
  assignment.value = "all";
  categoryFilter.value = "all";
  handledTaskQuery = undefined;
});
watch(workspaceSlug, () => {
  exceptions.value = [];
  void loadQueue("policy");
});
onMounted(() => void loadQueue("policy"));
onBeforeUnmount(() => {
  requestSequence += 1;
});
watch(creating, (open) => {
  if (open) preview.prepareCreation();
});
watch([creating, selectedId], () => {
  preview.error.value = "";
});
</script>

<template>
  <div class="ops-page">
    <header class="ops-page-header">
      <div>
        <span class="ops-kicker">운영 업무</span>
        <h1>요청·작업</h1>
        <p class="ops-description">
          고객 요청부터 입퇴실 준비, 청소·수리까지 한곳에서 이어서 처리하세요.
        </p>
      </div>
      <div class="ops-actions">
        <button class="ops-button" :disabled="loading" @click="loadQueue(true)">
          <RefreshCw :size="15" />새로고침</button
        ><button
          class="ops-button primary"
          :disabled="!preview.canCreate.value"
          @click="openCreation"
        >
          <Plus :size="16" />작업 등록
        </button>
      </div>
    </header>
    <OperationsPreviewNotice
      :is-preview="isPreview"
      :error="preview.error.value"
      :busy="preview.busy.value"
      :can-create="preview.canCreate.value"
      :sample-loaded="data.sampleLoaded"
      @sample="preview.loadSample"
    />
    <p v-if="notice" class="ops-notice" role="status">{{ notice }}</p>
    <dl class="ops-summary">
      <div>
        <dt>처리 대기</dt>
        <dd>
          {{ loading || loadError ? "—" : active.length }}<small>건</small>
        </dd>
      </div>
      <div>
        <dt>오늘까지 처리</dt>
        <dd>
          {{
            loading || loadError
              ? "—"
              : active.filter(
                  (row) => row.dueDate && row.dueDate <= dateInSeoul(),
                ).length
          }}<small>건</small>
        </dd>
      </div>
      <div>
        <dt>기한 초과</dt>
        <dd class="danger">
          {{ loading || loadError ? "—" : active.filter(overdue).length
          }}<small>건</small>
        </dd>
      </div>
      <div>
        <dt>미배정 작업</dt>
        <dd>
          {{
            loading || loadError
              ? "—"
              : active.filter((row) => row.assignee === "").length
          }}<small>건</small>
        </dd>
      </div>
    </dl>
    <section class="ops-panel" aria-label="요청·작업 목록">
      <nav class="ops-tabs" aria-label="작업 발생 계기">
        <button
          v-for="item in origins"
          :key="item.value"
          :class="{ active: origin === item.value }"
          :aria-pressed="origin === item.value"
          @click="origin = item.value"
        >
          {{ item.label
          }}<span>{{
            rows.filter(
              (row) => item.value === "all" || row.origin === item.value,
            ).length
          }}</span>
        </button>
      </nav>
      <div class="ops-toolbar">
        <label class="ops-search"
          ><Search :size="17" /><input
            v-model="search"
            type="search"
            aria-label="요청·작업 검색"
            placeholder="작업명, 객실, 담당자 검색"
        /></label>
        <label
          >담당<select v-model="assignment">
            <option value="all">전체 업무</option>
            <option value="mine">내 업무</option>
            <option value="unassigned">미배정</option>
          </select></label
        >
        <label
          >유형<select v-model="categoryFilter">
            <option value="all">전체 유형</option>
            <option
              v-for="category in [...new Set(rows.map((row) => row.category))]"
              :key="category"
            >
              {{ category }}
            </option>
          </select></label
        >
        <label
          >상태<select v-model="status">
            <option value="active">미완료</option>
            <option value="all">전체 상태</option>
            <option
              v-for="(label, key) in workStatusLabels"
              :key="key"
              :value="key"
            >
              {{ label }}
            </option>
          </select></label
        >
      </div>
      <div v-if="loading" class="ops-empty" role="status">
        업무 목록을 불러오는 중입니다.
      </div>
      <div v-else-if="loadError" class="ops-empty" role="alert">
        <strong>자동 감지 업무를 불러오지 못했습니다.</strong>
        <p>{{ loadError }}</p>
        <button class="ops-button" @click="loadQueue()">다시 시도</button>
      </div>
      <div v-else-if="!filtered.length" class="ops-empty">
        <ClipboardCheck :size="32" /><strong>{{
          rows.length
            ? "조건에 맞는 작업이 없습니다."
            : "등록된 요청·작업이 없습니다."
        }}</strong>
        <button
          v-if="preview.canCreate.value"
          class="ops-button primary"
          @click="openCreation"
        >
          작업 등록
        </button>
        <button
          class="ops-button"
          @click="
            search = '';
            origin = 'all';
            status = 'all';
            assignment = 'all';
            categoryFilter = 'all';
          "
        >
          필터 초기화
        </button>
      </div>
      <div v-else class="ops-table-scroll">
        <table class="ops-table ops-responsive">
          <thead>
            <tr>
              <th>요청·작업</th>
              <th>유형</th>
              <th>담당자</th>
              <th>처리 기한</th>
              <th>상태</th>
              <th><span class="sr-only">상세</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filtered" :key="row.id">
              <td data-col="작업">
                <button class="ops-row-link" @click="openTask(row)">
                  <span v-if="row.urgent" class="ops-badge red">긴급</span>
                  {{ row.title }}</button
                ><small>{{ row.location }}</small>
              </td>
              <td data-col="유형">
                <span class="ops-badge" :class="{ red: row.urgent }">{{
                  row.category
                }}</span><small>{{ taskOriginLabels[row.origin] }}</small>
              </td>
              <td data-col="담당자">
                {{
                  row.assignee === null
                    ? "담당 정보 없음"
                    : row.assignee || "미배정"
                }}
              </td>
              <td data-col="처리 기한">
                <span :class="{ 'overdue-text': overdue(row) }">{{
                  row.dueDate || "기한 없음"
                }}</span><small v-if="overdue(row)">기한 초과</small>
              </td>
              <td data-col="상태">
                <span
                  class="ops-badge"
                  :class="{
                    green: row.status === 'done' || row.status === 'progress',
                    amber: row.status === 'waiting',
                  }"
                  >{{ workStatusLabels[row.status] }}</span
                >
              </td>
              <td data-col="상세">
                <button
                  class="ops-button small"
                  :aria-label="`${row.title} 상세 보기`"
                  @click="openTask(row)"
                >
                  상세<ArrowUpRight :size="13" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="ops-panel-footer">
        <span>현재 조건 {{ filtered.length }}건</span
        ><span>읽음·답변·작업 완료는 각각 관리합니다.</span>
      </footer>
    </section>

    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="creating"
      title="작업 등록"
      @close="creating = false"
    >
      <form class="ops-form" @submit.prevent="createTask">
        <OperationBranch
          v-if="!isPreview"
          v-model="preview.branchId.value"
          :branches="preview.branches.value"
        />
        <label
          >작업 제목<input
            v-model="createForm.title"
            required
            maxlength="120"
            placeholder="예: 402호 세면대 배수 점검"
        /></label>
        <div class="ops-form-grid">
          <label
            >발생 계기<select v-model="createForm.origin">
              <option
                v-for="(label, key) in taskOriginLabels"
                :key="key"
                :value="key"
              >
                {{ label }}
              </option>
            </select></label
          ><label
            >작업 유형<select v-model="createForm.category">
              <option>점검</option>
              <option>청소</option>
              <option>수리</option>
              <option>입주 준비</option>
              <option>고객 응대</option>
              <option>기타</option>
            </select></label
          >
        </div>
        <div class="ops-form-grid">
          <label
            >객실·위치<input
              v-model="createForm.room"
              placeholder="객실 또는 공용 공간"
              maxlength="80" /></label
          ><label
            >담당자·업체<input
              v-model="createForm.assignee"
              placeholder="미입력 시 미배정"
              maxlength="80"
          /></label>
        </div>
        <div class="ops-form-grid">
          <label
            >처리 기한<input
              v-model="createForm.dueDate"
              type="date"
              required /></label
          ><label
            >우선순위<select v-model="createForm.priority">
              <option value="normal">일반</option>
              <option value="urgent">긴급</option>
            </select></label
          >
        </div>
        <label
          >요청 내용<textarea
            v-model="createForm.description"
            rows="3"
            maxlength="2000"
            placeholder="확인할 내용과 요청사항을 적어 주세요."
          />
        </label>
        <p v-if="formError" role="alert" class="ops-notice error">
          {{ formError }}
        </p>
        <div class="ops-actions">
          <button type="button" class="ops-button" @click="creating = false">
            취소</button
          ><button class="ops-button primary" type="submit">작업 등록</button>
        </div>
      </form>
    </OperationsDialog>
    <OperationsDialog
      :busy="saving || preview.busy.value"
      :error="preview.error.value"
      :open="Boolean(selected)"
      :title="selected?.title ?? '작업 상세'"
      @close="selectedId = null"
    >
      <form v-if="selected" class="ops-form" @submit.prevent="saveTask">
        <p class="task-description">{{ selected.description }}</p>
        <dl class="ops-detail">
          <div>
            <dt>위치</dt>
            <dd>{{ selected.location }}</dd>
          </div>
          <div>
            <dt>처리 기한</dt>
            <dd>{{ selected.dueDate || "기한 없음" }}</dd>
          </div>
        </dl>
        <template v-if="selected.task">
          <div class="ops-form-grid">
            <label
              >담당자·업체<input
                v-model="editAssignee"
                maxlength="80"
                placeholder="미배정" /></label
            ><label
              >진행 상태<select v-model="editStatus">
                <option
                  v-for="(label, key) in workStatusLabels"
                  :key="key"
                  :value="key"
                >
                  {{ label }}
                </option>
              </select></label
            >
          </div>
          <div v-if="selected.task.notes.length" class="work-notes">
            <strong>처리 이력</strong>
            <p v-for="(item, index) in selected.task.notes" :key="index">
              {{ item.text }}<small>{{ dateInSeoul(new Date(item.at)) }}</small>
            </p>
          </div>
          <NuxtLink
            v-if="selected.task.conversationId"
            class="ops-link"
            :to="`${operatorRoutes.messages(workspaceSlug)}?conversation=${selected.task.conversationId}`"
            >연결된 대화 보기 →</NuxtLink
          >
        </template>
        <template v-else>
          <p class="ops-help">
            확인 완료는 원인 업무를 변경하지 않습니다. 예약
            승인·수납·청소·수리는 관련 업무에서 먼저 처리해 주세요.
          </p>
          <div class="ops-actions">
            <NuxtLink
              v-if="reservationId(selected)"
              class="ops-button"
              :to="
                operatorRoutes.reservation(
                  workspaceSlug,
                  reservationId(selected)!,
                )
              "
              >예약 보기</NuxtLink
            ><NuxtLink
              v-if="roomId(selected)"
              class="ops-button"
              :to="operatorRoutes.room(workspaceSlug, roomId(selected)!)"
              >객실 보기</NuxtLink
            >
          </div>
        </template>
        <label
          >{{ selected.exception ? "확인 결과" : "처리 메모"
          }}<textarea
            v-model="note"
            rows="3"
            maxlength="1000"
            placeholder="확인 내용과 후속 조치를 기록해 주세요."
          />
        </label>
        <p v-if="formError" class="ops-notice error" role="alert">
          {{ formError }}
        </p>
        <div class="ops-actions">
          <button
            type="button"
            class="ops-button"
            :disabled="saving"
            @click="selectedId = null"
          >
            닫기</button
          ><button type="submit" class="ops-button primary" :disabled="saving">
            <Check :size="15" />{{
              saving
                ? "저장 중"
                : selected.exception
                  ? "확인 완료"
                  : "변경사항 저장"
            }}
          </button>
        </div>
      </form>
    </OperationsDialog>
  </div>
</template>

<style src="~/assets/css/operator-workspace/operations.css"></style>
<style scoped>
.overdue-text {
  color: var(--op-danger);
}
.task-description {
  margin: 0;
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.7;
}
.work-notes {
  padding: 16px;
  background: var(--op-paper);
  border-radius: var(--op-radius);
  font-size: 13px;
}
.work-notes p {
  margin-bottom: 0;
  white-space: pre-wrap;
}
.work-notes small {
  display: block;
  margin-top: 4px;
  color: var(--op-muted);
}
</style>
