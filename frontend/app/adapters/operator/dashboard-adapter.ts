import type { DashboardOverview } from "../../features/operator/dashboard/types";

export type GetDashboardOverviewOptions = {
  buildingId?: string;
  asOf?: string;
};

export interface OperatorDashboardAdapter {
  getOverview(
    workspaceSlug: string,
    options?: GetDashboardOverviewOptions,
  ): Promise<DashboardOverview>;
}
