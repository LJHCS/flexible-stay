import type {
  ListOperatorExceptionsOptions,
  OperatorExceptionAction,
  OperatorExceptionAdapter,
  OperatorExceptionTask,
} from "./exception-adapter";
import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";

type ExceptionTaskApiResponse = {
  id: string;
  organization_id: string;
  building_id: string | null;
  reservation_id: string | null;
  target_type: string;
  target_id: string;
  exception_type: string;
  severity: string;
  status: string;
  title: string;
  description: string | null;
  sla_due_at: string | null;
  automated_actions: OperatorExceptionAction[] | null;
  action_payload: OperatorExceptionAction | null;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
};

type RefreshExceptionApiResponse = {
  created_or_updated: number;
};

type ExceptionRequestOptions = {
  method?: "GET" | "POST";
  query?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
};

function responseStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
}

function requiredString(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`운영 예외 응답에 ${field} 값이 없습니다.`);
  }
  return value;
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

export function normalizeExceptionTask(
  task: ExceptionTaskApiResponse,
): OperatorExceptionTask {
  return {
    id: requiredString(task.id, "id"),
    organizationId: requiredString(task.organization_id, "organization_id"),
    buildingId: optionalString(task.building_id),
    reservationId: optionalString(task.reservation_id),
    targetType: requiredString(task.target_type, "target_type"),
    targetId: requiredString(task.target_id, "target_id"),
    exceptionType: requiredString(task.exception_type, "exception_type"),
    severity: requiredString(task.severity, "severity"),
    status: requiredString(task.status, "status"),
    title: requiredString(task.title, "title"),
    description: optionalString(task.description),
    slaDueAt: optionalString(task.sla_due_at),
    automatedActions: Array.isArray(task.automated_actions)
      ? task.automated_actions
      : [],
    actionPayload:
      task.action_payload && typeof task.action_payload === "object"
        ? task.action_payload
        : {},
    resolvedAt: optionalString(task.resolved_at),
    resolvedBy: optionalString(task.resolved_by),
    resolutionNote: optionalString(task.resolution_note),
    createdAt: requiredString(task.created_at, "created_at"),
    updatedAt: requiredString(task.updated_at, "updated_at"),
  };
}

export class ApiExceptionAdapter implements OperatorExceptionAdapter {
  private readonly apiBaseUrl: string;
  private readonly organizationId: string;
  private readonly authTokenProvider?: AuthTokenProvider;
  private readonly organizationIdProvider?: OrganizationIdProvider;

  constructor(
    apiBaseUrl: string,
    organizationId: string,
    authTokenProvider?: AuthTokenProvider,
    organizationIdProvider?: OrganizationIdProvider,
  ) {
    this.apiBaseUrl = apiBaseUrl;
    this.organizationId = organizationId;
    this.authTokenProvider = authTokenProvider;
    this.organizationIdProvider = organizationIdProvider;
  }

  private resolveOrganizationId(workspaceSlug: string) {
    const organizationId = this.organizationIdProvider
      ? this.organizationIdProvider(workspaceSlug)
      : this.organizationId || null;
    if (!organizationId) {
      throw new Error("현재 워크스페이스에 접근할 권한이 없습니다.");
    }
    return encodeURIComponent(organizationId);
  }

  private async request<T>(path: string, options: ExceptionRequestOptions = {}) {
    const fetchOnce = () => {
      const accessToken = this.authTokenProvider?.getAccessToken();
      return $fetch<T>(`${this.apiBaseUrl}${path}`, {
        ...options,
        credentials: "include",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    };

    try {
      return await fetchOnce();
    } catch (error) {
      if (responseStatus(error) !== 401 || !this.authTokenProvider) throw error;
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async listOpen(
    workspaceSlug: string,
    options: ListOperatorExceptionsOptions = {},
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<ExceptionTaskApiResponse[]>(
      `/admin/organizations/${organizationId}/exceptions`,
      { query: { refresh: String(options.refresh ?? false) } },
    );
    if (!Array.isArray(response)) {
      throw new Error("운영 예외 목록 응답 형식이 올바르지 않습니다.");
    }
    return response.map(normalizeExceptionTask);
  }

  async refresh(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RefreshExceptionApiResponse>(
      `/admin/organizations/${organizationId}/exceptions/refresh`,
      { method: "POST" },
    );
    if (!Number.isInteger(response.created_or_updated)) {
      throw new Error("운영 예외 갱신 응답 형식이 올바르지 않습니다.");
    }
    return response.created_or_updated;
  }

  async resolve(
    workspaceSlug: string,
    exceptionId: string,
    resolutionNote?: string,
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<ExceptionTaskApiResponse>(
      `/admin/organizations/${organizationId}/exceptions/${encodeURIComponent(exceptionId)}/resolve`,
      {
        method: "POST",
        body: { resolution_note: resolutionNote?.trim() || null },
      },
    );
    return normalizeExceptionTask(response);
  }
}
