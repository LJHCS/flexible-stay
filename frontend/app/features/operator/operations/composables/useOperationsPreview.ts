import type {
  OperationConversation,
  OperationTask,
  OperationsPreview,
} from "../types";
import { dateInSeoul } from "../types";
import { createOperationsPreview } from "../mocks/operations-preview";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";

export function useOperationsPreview() {
  const { workspaceSlug } = useOperatorWorkspaceRoute();
  const { selectedPropertyId, selectedProperty, properties } =
    useOperatorPropertyScope();
  const isPreview = String(useRuntimeConfig().public.dataMode) !== "api";
  const { $operationsApi } = useNuxtApp();
  const error = ref("");
  // The initial API request is pending during SSR and client hydration.
  const busy = ref(!isPreview);
  const loaded = ref(false);
  const branches = computed(() =>
    properties.value.filter((p) => p.id !== "all"),
  );
  const branchId = ref("");
  const ready = computed(() => isPreview || loaded.value);
  const canCreate = computed(
    () =>
      ready.value && !busy.value && (isPreview || branches.value.length > 0),
  );
  function prepareCreation() {
    branchId.value =
      selectedPropertyId.value !== "all"
        ? selectedPropertyId.value
        : branches.value.length === 1
          ? branches.value[0]!.id
          : "";
  }
  function creationScope() {
    const branch = branches.value.find((p) => p.id === branchId.value);
    if (branch) return { buildingId: branch.id, buildingName: branch.name };
    if (isPreview) return scope();
    error.value = "등록할 지점을 선택해 주세요.";
    return null;
  }
  const identity = useIdentity();
  const previewKey = computed(
    () => `${identity.user.value?.id ?? "anonymous"}:${workspaceSlug.value}`,
  );
  const workspaces = useState<Record<string, OperationsPreview>>(
    "operator-operations-preview",
    () => ({}),
  );
  watch(
    previewKey,
    (key) => {
      if (isPreview && workspaces.value[key]) return;
      workspaces.value[key] = {
        sampleLoaded: false,
        tasks: [],
        conversations: [],
        charges: [],
        settlements: [],
      };
    },
    { immediate: true, flush: "sync" },
  );
  const data = computed(() => workspaces.value[previewKey.value]!);
  let sequence = 0;
  async function request<T>(
    path: string,
    method: "GET" | "POST" | "PATCH",
    body?: Record<string, unknown>,
  ) {
    if (!$operationsApi || busy.value) return;
    const current = ++sequence;
    busy.value = true;
    error.value = "";
    try {
      const result = await $operationsApi.operations<T>(
        workspaceSlug.value,
        path,
        { method, body },
      );
      if (current === sequence) return result;
    } catch (cause) {
      if (current !== sequence) return;
      const status = (cause as { status?: number }).status;
      error.value =
        status === 409
          ? "다른 변경이 있습니다. 새로고침 후 확인해 주세요."
          : status === 422
            ? path.endsWith("/payments")
              ? "수납액은 미수금 이내의 정수로 입력해 주세요."
              : "입력값을 확인한 뒤 다시 시도해 주세요."
            : "운영 기록을 처리하지 못했습니다. 지점과 권한을 확인한 뒤 다시 시도해 주세요.";
    } finally {
      if (current === sequence) busy.value = false;
    }
  }
  if (!isPreview && import.meta.client) {
    watch(
      previewKey,
      async (key) => {
        ++sequence;
        busy.value = false;
        loaded.value = false;
        error.value = "";
        if (!identity.user.value) return;
        const result = await request<OperationsPreview>("", "GET");
        if (result && key === previewKey.value) {
          workspaces.value[key] = result;
          loaded.value = true;
        }
      },
      { immediate: true, flush: "sync" },
    );
    onBeforeUnmount(() => {
      ++sequence;
    });
  }
  async function update<T extends { id: string }>(
    item: T,
    path: string,
    body: Record<string, unknown>,
    method: "POST" | "PATCH" = "PATCH",
  ) {
    const result = await request<T>(path, method, body);
    if (!result) return false;
    Object.assign(item, result);
    return true;
  }
  const matchesScope = (record: { buildingId: string }) =>
    selectedPropertyId.value === "all" ||
    record.buildingId === selectedPropertyId.value;
  const scope = () => ({
    buildingId:
      selectedPropertyId.value === "all"
        ? "preview-property"
        : selectedPropertyId.value,
    buildingName:
      selectedPropertyId.value === "all"
        ? "샘플 지점"
        : selectedProperty.value.name,
  });

  function loadSample() {
    if (!isPreview || data.value.sampleLoaded) return;
    const currentScope = scope();
    const sample = createOperationsPreview(
      currentScope.buildingId,
      currentScope.buildingName,
      dateInSeoul(),
    );
    data.value.tasks.push(...sample.tasks);
    data.value.conversations.push(...sample.conversations);
    data.value.charges.push(...sample.charges);
    data.value.settlements.push(...sample.settlements);
    data.value.sampleLoaded = true;
  }

  async function createTask(input: Omit<OperationTask, "id" | "notes">) {
    if (!isPreview) {
      const saved = await request<OperationTask>("/tasks", "POST", input);
      if (saved) data.value.tasks.unshift(saved);
      return saved;
    }
    const task: OperationTask = {
      ...input,
      id: `work-${crypto.randomUUID()}`,
      notes: [],
    };
    data.value.tasks.unshift(task);
    return task;
  }

  async function taskFromConversation(conversation: OperationConversation) {
    const existing = data.value.tasks.find(
      (task) => task.id === conversation.taskId,
    );
    if (existing) return existing;
    const task = await createTask({
      buildingId: conversation.buildingId,
      buildingName: conversation.buildingName,
      title: conversation.subject,
      description: conversation.messages
        .filter((message) => message.direction === "in")
        .map((message) => message.text)
        .join("\n"),
      origin: conversation.kind === "vendor" ? "internal" : "customer",
      category: "고객 응대",
      room: conversation.room,
      assignee: conversation.assignee,
      dueDate: dateInSeoul(),
      priority: "normal",
      status: "open",
      conversationId: conversation.id,
    });
    if (!task) return;
    conversation.taskId = task.id;
    return task;
  }

  return {
    isPreview,
    error,
    busy,
    canCreate,
    ready,
    branches,
    branchId,
    prepareCreation,
    creationScope,
    request,
    update,
    workspaceSlug,
    data,
    matchesScope,
    scope,
    loadSample,
    createTask,
    taskFromConversation,
  };
}
