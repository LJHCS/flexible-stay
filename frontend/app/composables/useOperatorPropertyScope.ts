import type { OperatorPropertySummary } from "~/adapters/operator/property-adapter";

export type OperatorPropertyScope = {
  id: string;
  name: string;
  description: string;
};

const allPropertiesScope: OperatorPropertyScope = {
  id: "all",
  name: "전체 지점",
  description: "모든 지점 통합 현황",
};

const toPropertyScope = (
  property: Pick<OperatorPropertySummary, "id" | "name" | "region" | "address">,
): OperatorPropertyScope => ({
  id: property.id,
  name: property.name,
  description: property.region || property.address || "등록 지점 운영 현황",
});

export function useOperatorPropertyScope() {
  const properties = useState<OperatorPropertyScope[]>(
    "operator-property-scopes",
    () => [allPropertiesScope],
  );
  const selectedPropertyId = useState<string>(
    "operator-selected-property-id",
    () => "all",
  );

  const selectedProperty = computed(
    () =>
      properties.value.find(
        (property) => property.id === selectedPropertyId.value,
      ) ?? properties.value[0] ?? allPropertiesScope,
  );

  function replaceProperties(nextProperties: readonly OperatorPropertySummary[]) {
    properties.value = [
      allPropertiesScope,
      ...nextProperties.map(toPropertyScope),
    ];
    if (
      !properties.value.some(
        (property) => property.id === selectedPropertyId.value,
      )
    ) {
      selectedPropertyId.value = "all";
    }
  }

  function upsertProperty(
    property: Pick<
      OperatorPropertySummary,
      "id" | "name" | "region" | "address"
    >,
  ) {
    const next = toPropertyScope(property);
    const existingIndex = properties.value.findIndex(
      (candidate) => candidate.id === next.id,
    );
    if (existingIndex < 0) {
      properties.value = [
        properties.value[0] ?? allPropertiesScope,
        next,
        ...properties.value.slice(1),
      ];
      return;
    }
    properties.value = properties.value.map((candidate, index) =>
      index === existingIndex ? next : candidate,
    );
  }

  function selectProperty(propertyId: string) {
    if (properties.value.some((property) => property.id === propertyId)) {
      selectedPropertyId.value = propertyId;
    }
  }

  return {
    properties,
    selectedPropertyId,
    selectedProperty,
    replaceProperties,
    upsertProperty,
    selectProperty,
  };
}
