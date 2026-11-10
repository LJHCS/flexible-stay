export type PropertyRegistrationSource = "first" | "additional";

export function usePropertyRegistration() {
  const route = useRoute();
  const router = useRouter();
  const source = computed<PropertyRegistrationSource | null>(() => {
    const value = route.query.create_property;
    return value === "first" || value === "additional" ? value : null;
  });

  function open(source: PropertyRegistrationSource) {
    return router.push({ query: { ...route.query, create_property: source }, hash: route.hash });
  }

  function close() {
    const query = { ...route.query };
    delete query.create_property;
    return router.replace({ query, hash: route.hash });
  }

  return { source, open, close };
}
