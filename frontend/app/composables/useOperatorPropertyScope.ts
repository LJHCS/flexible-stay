export type OperatorPropertyScope = {
  id: string;
  name: string;
  description: string;
};

const propertyScopes: readonly OperatorPropertyScope[] = [
  {
    id: "all",
    name: "전체 지점",
    description: "모든 지점 통합 현황",
  },
  {
    id: "building-jinsung",
    name: "진성빌딩",
    description: "등록 지점 운영 현황",
  },
];

export function useOperatorPropertyScope() {
  const selectedPropertyId = useState<string>(
    "operator-selected-property-id",
    () => "all",
  );

  const selectedProperty = computed(
    () =>
      propertyScopes.find((property) => property.id === selectedPropertyId.value) ??
      propertyScopes[0]!,
  );

  function selectProperty(propertyId: string) {
    if (propertyScopes.some((property) => property.id === propertyId)) {
      selectedPropertyId.value = propertyId;
    }
  }

  return {
    properties: propertyScopes,
    selectedPropertyId,
    selectedProperty,
    selectProperty,
  };
}
