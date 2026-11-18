import { operatorRoutes } from "./operator-routes.ts";

export type ManagementSection = "properties" | "products" | "rates" | "policies";
export type ManagementTab = "buildings" | "rooms" | "roomTypes" | "listings";

export function managementTabs(slug: string) {
  return [
    { id: "buildings", section: "properties", label: "지점 관리", path: operatorRoutes.buildings(slug) },
    { id: "rooms", section: "properties", label: "객실 현황", path: operatorRoutes.rooms(slug) },
    { id: "roomTypes", section: "products", label: "판매 상품", path: operatorRoutes.roomTypes(slug) },
    { id: "listings", section: "products", label: "공개·심사", path: operatorRoutes.listings(slug) },
  ] as const;
}

const matchesPath = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

export function managementSection(path: string, slug: string): ManagementSection | null {
  const tab = managementTabs(slug).find((item) => matchesPath(path, item.path));
  if (tab) return tab.section;
  if (matchesPath(path, operatorRoutes.rateInventory(slug))) return "rates";
  if (matchesPath(path, operatorRoutes.operationPolicies(slug))) return "policies";
  return null;
}

export function managementTab(path: string, slug: string): ManagementTab | null {
  return managementTabs(slug).find((item) => matchesPath(path, item.path))?.id ?? null;
}

function firstValue(value: unknown): string {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.trim() : "";
}

export function managementBuildingId(
  params: Record<string, unknown>,
  query: Record<string, unknown>,
  selectedPropertyId = "all",
): string {
  const value = firstValue(params.buildingId)
    || firstValue(query.buildingId)
    || firstValue(query.building_id)
    || selectedPropertyId;
  return value === "all" ? "" : value;
}

export function managementDestination(slug: string, tab: ManagementTab, buildingId = "") {
  const query: Record<string, string> = {};
  if (buildingId && buildingId !== "all") {
    query[tab === "rooms" ? "building_id" : "buildingId"] = buildingId;
  }
  return { path: operatorRoutes[tab](slug), query };
}
