<script setup lang="ts">
import { ChevronRight } from "@lucide/vue";
import {
  managementBuildingId,
  managementDestination,
  managementTab,
  managementTabs,
} from "~/routes/operator-management-navigation";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedPropertyId } = useOperatorPropertyScope();
const activeTab = computed(() => managementTab(route.path, workspaceSlug.value));
const current = computed(() => managementTabs(workspaceSlug.value).find((tab) => tab.id === activeTab.value));
const isDetail = computed(() => current.value && route.path !== current.value.path);
const detailLabel = computed(() => route.path.endsWith("/new") ? "등록" : route.path.endsWith("/submit") ? "검수 요청" : "상세");

const destination = computed(() => current.value ? managementDestination(
    workspaceSlug.value,
    current.value.id,
    managementBuildingId(route.params, route.query, selectedPropertyId.value),
  ) : "");
</script>

<template>
  <nav v-if="current" class="management-breadcrumb" aria-label="현재 위치">
    <span>객실 관리</span>
    <ChevronRight :size="12" aria-hidden="true" />
    <template v-if="isDetail">
      <NuxtLink :to="destination">{{ current.label }}</NuxtLink>
      <ChevronRight :size="12" aria-hidden="true" />
      <span aria-current="page">{{ detailLabel }}</span>
    </template>
    <span v-else aria-current="page">{{ current.label }}</span>
  </nav>
</template>

<style scoped>
.management-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--op-space-2);
  margin-bottom: var(--op-space-5);
  color: var(--op-muted);
  font-size: 12px;
  line-height: 1.5;
}
.management-breadcrumb a { color: inherit; text-decoration: none; }
.management-breadcrumb a:hover { color: var(--op-primary); text-decoration: underline; }
.management-breadcrumb [aria-current] { color: var(--op-body); font-weight: 600; }
</style>
