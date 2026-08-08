import { operatorRoutes } from "../../routes/operator-routes.ts";
import type {
  DashboardActionItem,
  DashboardActionKind,
  DashboardActivityPoint,
  DashboardConfirmedInventoryPoint,
  DashboardMetric,
  DashboardMetricUnit,
  DashboardOverview,
  DashboardRoomState,
  DashboardRoomStateTone,
  DashboardSection,
} from "../../features/operator/dashboard/types";
import type {
  GetDashboardOverviewOptions,
  OperatorDashboardAdapter,
} from "./dashboard-adapter";
import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";

type DashboardApiSection<T> =
  | { status: "loading" }
  | {
      status: "ok";
      data: T;
    }
  | {
      status: "error";
      error_code?: string;
      errorCode?: string;
      message: string;
    };

type DashboardApiDrilldown = {
  path?: string;
  query?: Record<string, unknown>;
};

type DashboardApiMetric = {
  key: DashboardMetric["key"];
  label: string;
  value: number;
  unit: DashboardMetricUnit;
  suffix?: DashboardMetric["suffix"] | null;
  numerator?: number | null;
  denominator?: number | null;
  detail: string;
  as_of?: string;
  asOf?: string;
  drilldown?: DashboardApiDrilldown;
};

type DashboardApiActionItem = {
  id: string;
  kind: DashboardActionKind;
  label: string;
  detail: string;
  count: number;
  severity: DashboardActionItem["severity"];
  due_at?: string | null;
  dueAt?: string | null;
  drilldown?: DashboardApiDrilldown;
};

type DashboardApiInventoryPoint = {
  date: string;
  sale_restricted?: number;
  saleRestricted?: number;
  confirmed_occupied?: number;
  confirmedOccupied?: number;
  active_holds?: number;
  activeHolds?: number;
  available: number;
  conflict_count?: number;
  conflictCount?: number;
  total_inventory_rooms?: number;
  totalInventoryRooms?: number;
};

type DashboardApiActivityPoint = {
  date: string;
  move_ins?: number;
  moveIns?: number;
  move_outs?: number;
  moveOuts?: number;
};

type DashboardApiRoomState = {
  key: string;
  label: string;
  count: number;
  tone: DashboardRoomStateTone;
  drilldown?: DashboardApiDrilldown;
};

type DashboardApiOverview = {
  building_id?: string | null;
  buildingId?: string | null;
  as_of?: string;
  asOf?: string;
  timezone: string;
  snapshot_at?: string;
  snapshotAt?: string;
  generated_at?: string;
  generatedAt?: string;
  data_version?: string;
  dataVersion?: string;
  sections: {
    alerts: DashboardApiSection<DashboardApiActionItem[]>;
    today_tasks?: DashboardApiSection<DashboardApiActionItem[]>;
    todayTasks?: DashboardApiSection<DashboardApiActionItem[]>;
    metrics: DashboardApiSection<DashboardApiMetric[]>;
    confirmed_inventory?: DashboardApiSection<DashboardApiInventoryPoint[]>;
    confirmedInventory?: DashboardApiSection<DashboardApiInventoryPoint[]>;
    activity: DashboardApiSection<DashboardApiActivityPoint[]>;
    room_state_summary?: DashboardApiSection<DashboardApiRoomState[]>;
    roomStateSummary?: DashboardApiSection<DashboardApiRoomState[]>;
  };
};

type DashboardApiRequestOptions = {
  query?: Record<string, string | undefined>;
};

function getResponseStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
}

function requiredString(value: string | undefined, field: string) {
  if (typeof value !== "string" || !value) {
    throw new Error(`Dashboard response is missing ${field}.`);
  }
  return value;
}

function requiredNumber(value: number | undefined, field: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Dashboard response is missing ${field}.`);
  }
  return value;
}

function normalizeQuery(query?: Record<string, unknown>) {
  if (!query) return {};
  return Object.fromEntries(
    Object.entries(query)
      .filter(([, value]) => value !== null && value !== undefined)
      .map(([key, value]) => [key, String(value)]),
  );
}

function metricPath(key: DashboardMetric["key"], workspaceSlug: string) {
  return key === "today_moves"
    ? operatorRoutes.reservations(workspaceSlug)
    : operatorRoutes.rooms(workspaceSlug);
}

function actionPath(kind: DashboardActionKind, workspaceSlug: string) {
  return kind === "arrival" || kind === "departure"
    ? operatorRoutes.reservations(workspaceSlug)
    : operatorRoutes.rooms(workspaceSlug);
}

function normalizeSection<TApi, TView>(
  section: DashboardApiSection<TApi[]> | undefined,
  mapItem: (item: TApi) => TView,
): DashboardSection<TView[]> {
  if (!section) {
    return {
      status: "error",
      errorCode: "INVALID_DASHBOARD_RESPONSE",
      message: "대시보드 응답에 필요한 영역이 없습니다.",
    };
  }
  if (section.status === "loading") return { status: "loading" };
  if (section.status === "error") {
    return {
      status: "error",
      errorCode:
        section.error_code ?? section.errorCode ?? "DASHBOARD_SECTION_ERROR",
      message: section.message,
    };
  }
  if (!Array.isArray(section.data)) {
    return {
      status: "error",
      errorCode: "INVALID_DASHBOARD_RESPONSE",
      message: "대시보드 영역의 데이터 형식이 올바르지 않습니다.",
    };
  }
  try {
    return { status: "ok", data: section.data.map(mapItem) };
  } catch {
    return {
      status: "error",
      errorCode: "INVALID_DASHBOARD_RESPONSE",
      message: "대시보드 영역의 데이터 형식이 올바르지 않습니다.",
    };
  }
}

export function normalizeDashboardOverview(
  response: DashboardApiOverview,
  workspaceSlug: string,
): DashboardOverview {
  const sections = response.sections;
  const asOf = requiredString(response.as_of ?? response.asOf, "as_of");

  return {
    buildingId: response.building_id ?? response.buildingId ?? null,
    asOf,
    timezone: requiredString(response.timezone, "timezone"),
    snapshotAt: requiredString(
      response.snapshot_at ?? response.snapshotAt,
      "snapshot_at",
    ),
    generatedAt: requiredString(
      response.generated_at ?? response.generatedAt,
      "generated_at",
    ),
    dataVersion: requiredString(
      response.data_version ?? response.dataVersion,
      "data_version",
    ),
    sections: {
      alerts: normalizeSection(sections.alerts, (item) => ({
        id: item.id,
        kind: item.kind,
        label: item.label,
        detail: item.detail,
        count: item.count,
        severity: item.severity,
        dueAt: item.due_at ?? item.dueAt ?? undefined,
        drilldown: {
          path: actionPath(item.kind, workspaceSlug),
          query: normalizeQuery(item.drilldown?.query),
        },
      })),
      todayTasks: normalizeSection(
        sections.today_tasks ?? sections.todayTasks,
        (item) => ({
          id: item.id,
          kind: item.kind,
          label: item.label,
          detail: item.detail,
          count: item.count,
          severity: item.severity,
          dueAt: item.due_at ?? item.dueAt ?? undefined,
          drilldown: {
            path: actionPath(item.kind, workspaceSlug),
            query: normalizeQuery(item.drilldown?.query),
          },
        }),
      ),
      metrics: normalizeSection(sections.metrics, (item) => ({
        key: item.key,
        label: item.label,
        value: item.value,
        unit: item.unit,
        suffix: item.suffix ?? undefined,
        numerator: item.numerator ?? undefined,
        denominator: item.denominator ?? undefined,
        detail: item.detail,
        asOf: item.as_of ?? item.asOf ?? asOf,
        drilldown: {
          path: metricPath(item.key, workspaceSlug),
          query: normalizeQuery(item.drilldown?.query),
        },
      })),
      confirmedInventory: normalizeSection(
        sections.confirmed_inventory ?? sections.confirmedInventory,
        (item): DashboardConfirmedInventoryPoint => ({
          date: item.date,
          saleRestricted: requiredNumber(
            item.sale_restricted ?? item.saleRestricted,
            "sale_restricted",
          ),
          confirmedOccupied: requiredNumber(
            item.confirmed_occupied ?? item.confirmedOccupied,
            "confirmed_occupied",
          ),
          activeHolds: requiredNumber(
            item.active_holds ?? item.activeHolds,
            "active_holds",
          ),
          available: requiredNumber(item.available, "available"),
          conflictCount: requiredNumber(
            item.conflict_count ?? item.conflictCount,
            "conflict_count",
          ),
          totalInventoryRooms: requiredNumber(
            item.total_inventory_rooms ?? item.totalInventoryRooms,
            "total_inventory_rooms",
          ),
        }),
      ),
      activity: normalizeSection(
        sections.activity,
        (item): DashboardActivityPoint => ({
          date: item.date,
          moveIns: requiredNumber(item.move_ins ?? item.moveIns, "move_ins"),
          moveOuts: requiredNumber(
            item.move_outs ?? item.moveOuts,
            "move_outs",
          ),
        }),
      ),
      roomStateSummary: normalizeSection(
        sections.room_state_summary ?? sections.roomStateSummary,
        (item): DashboardRoomState => ({
          key: item.key,
          label: item.label,
          count: item.count,
          tone: item.tone,
          drilldown: {
            path: operatorRoutes.rooms(workspaceSlug),
            query: normalizeQuery(item.drilldown?.query),
          },
        }),
      ),
    },
  };
}

export class ApiDashboardAdapter implements OperatorDashboardAdapter {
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

  private async request<T>(
    path: string,
    options: DashboardApiRequestOptions = {},
  ): Promise<T> {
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
      if (getResponseStatus(error) !== 401 || !this.authTokenProvider) {
        throw error;
      }
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async getOverview(
    workspaceSlug: string,
    options: GetDashboardOverviewOptions = {},
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<DashboardApiOverview>(
      `/admin/organizations/${organizationId}/dashboard/overview`,
      {
        query: {
          building_id: options.buildingId,
          as_of: options.asOf,
        },
      },
    );
    return normalizeDashboardOverview(response, workspaceSlug);
  }
}
