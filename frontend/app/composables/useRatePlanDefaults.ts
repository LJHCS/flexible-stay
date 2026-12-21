import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";
import { defaultPolicy } from "~/features/operator/workspace/types";

type ClockFields = { defaultCheckInTime: string; defaultCheckOutTime: string };

export function useRatePlanDefaults(slug: Ref<string>, drafts: () => ClockFields[]) {
  const { $workspaceAdapter: api } = useNuxtApp() as unknown as {
    $workspaceAdapter?: OperatorWorkspaceAdapter;
  };
  const defaults = ref({ ...defaultPolicy });
  const warning = ref("");
  watch(slug, async (value, _, onCleanup) => {
    if (!api?.getPolicy) return;
    let stale = false;
    onCleanup(() => { stale = true; });
    warning.value = "";
    try {
      const policy = await api.getPolicy(value);
      if (stale) return;
      for (const draft of drafts()) {
        if (draft.defaultCheckInTime === defaults.value.checkInTime)
          draft.defaultCheckInTime = policy.checkInTime;
        if (draft.defaultCheckOutTime === defaults.value.checkOutTime)
          draft.defaultCheckOutTime = policy.checkOutTime;
      }
      defaults.value = policy;
    } catch {
      if (!stale) warning.value = "기본 시간을 불러오지 못했습니다. 입퇴실 시간을 확인해 주세요.";
    }
  }, { immediate: true });
  return { defaults, warning };
}
