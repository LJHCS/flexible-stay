export type OperatorPropertySummary = {
  id: string;
  workspaceSlug: string;
  name: string;
  address: string;
  roomCount: number;
  status: "ACTIVE" | "DRAFT" | "PAUSED";
};

export interface OperatorPropertyAdapter {
  listProperties(
    workspaceSlug: string,
  ): Promise<readonly OperatorPropertySummary[]>;
  getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertySummary | null>;
}
