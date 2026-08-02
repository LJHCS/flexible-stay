import { computed } from "vue";

function toSingleRouteParam(value: unknown) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim()
    ? candidate
    : "default";
}

/**
 * 현재 운영자 URL에서 워크스페이스 식별자를 읽습니다.
 * 접근 권한 검사는 middleware가 담당하고 Feature는 링크 생성에만 사용합니다.
 */
export function useOperatorWorkspaceRoute() {
  const route = useRoute();
  const workspaceSlug = computed(() =>
    toSingleRouteParam(route.params.workspaceSlug),
  );

  return { workspaceSlug };
}
