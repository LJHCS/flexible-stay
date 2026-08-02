<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";
import { DEFAULT_OPERATOR_WORKSPACE_SLUG } from "~/types/workspace";

definePageMeta({ layout: false });

const route = useRoute();
const rawPath = route.params.path;
const pathSegments = (Array.isArray(rawPath) ? rawPath : [rawPath])
  .flatMap((value) => (typeof value === "string" ? value.split("/") : []))
  .filter(Boolean)
  .map((value) => encodeURIComponent(value));
const workspaceRoot = operatorRoutes
  .dashboard(DEFAULT_OPERATOR_WORKSPACE_SLUG)
  .replace(/\/dashboard$/, "");
const destination = pathSegments.length
  ? `${workspaceRoot}/${pathSegments.join("/")}`
  : operatorRoutes.base;

await navigateTo(
  { path: destination, query: route.query },
  { replace: true },
);
</script>

<template>
  <main>새 운영자 주소로 이동하고 있습니다.</main>
</template>
