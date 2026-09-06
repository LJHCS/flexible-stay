import { createDashboardOverview } from "../../features/operator/dashboard/mappers/dashboard-home.mapper";
import { dashboardHomeSource } from "../../features/operator/dashboard/mocks/dashboard-home.mock";
import type { DashboardHomeSource } from "../../features/operator/dashboard/types";
import type {
  GetDashboardOverviewOptions,
  OperatorDashboardAdapter,
} from "./dashboard-adapter";

export class MockDashboardAdapter implements OperatorDashboardAdapter {
  async getOverview(
    workspaceSlug: string,
    options: GetDashboardOverviewOptions = {},
  ) {
    const asOf = options.asOf ?? dashboardHomeSource.asOf;
    const usesCatalogFixture = options.buildingId === dashboardHomeSource.buildingId;
    const source: DashboardHomeSource = {
      ...dashboardHomeSource,
      buildingId: options.buildingId ?? "",
      asOf,
      rooms: usesCatalogFixture ? dashboardHomeSource.rooms : [],
      scheduleItems: usesCatalogFixture ? dashboardHomeSource.scheduleItems : [],
      snapshotAt:
        asOf === dashboardHomeSource.asOf
          ? dashboardHomeSource.snapshotAt
          : `${asOf}T09:30:00+09:00`,
      generatedAt:
        asOf === dashboardHomeSource.asOf
          ? dashboardHomeSource.generatedAt
          : `${asOf}T09:30:01+09:00`,
    };

    return createDashboardOverview(source, workspaceSlug);
  }
}

export const mockDashboardAdapter = new MockDashboardAdapter();
