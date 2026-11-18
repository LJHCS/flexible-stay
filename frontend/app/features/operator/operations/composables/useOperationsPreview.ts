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
  const { selectedPropertyId, selectedProperty } = useOperatorPropertyScope();
  const isPreview = String(useRuntimeConfig().public.dataMode) !== "api";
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
      workspaces.value[key] ??= {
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

  function createTask(input: Omit<OperationTask, "id" | "notes">) {
    if (!isPreview) throw new Error("작업 등록을 아직 사용할 수 없습니다.");
    const task: OperationTask = {
      ...input,
      id: `work-${crypto.randomUUID()}`,
      notes: [],
    };
    data.value.tasks.unshift(task);
    return task;
  }

  function taskFromConversation(conversation: OperationConversation) {
    const existing = data.value.tasks.find(
      (task) => task.id === conversation.taskId,
    );
    if (existing) return existing;
    const task = createTask({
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
    conversation.taskId = task.id;
    return task;
  }

  return {
    isPreview,
    workspaceSlug,
    data,
    matchesScope,
    scope,
    loadSample,
    createTask,
    taskFromConversation,
  };
}
