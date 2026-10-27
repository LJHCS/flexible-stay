<script setup lang="ts">
import {
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  DoorOpen,
  FileSliders,
  LayoutDashboard,
  Layers3,
  LogOut,
  Plus,
  Settings,
  TriangleAlert,
} from "@lucide/vue";
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import type { Component } from "vue";
import { operatorRoutes } from "~/routes/operator-routes";

interface NavigationItem {
  id: "home" | "exceptions" | "management" | "analytics";
  label: string;
  subtitle: string;
  to: string;
  icon: Component;
  badge?: number;
}

interface ManagementItem {
  label: string;
  to: string;
  icon: Component;
}

const route = useRoute();
const identity = useIdentity();
const operatorWorkspace = useOperatorWorkspace();
const settingsOpen = useState<boolean>("operator-settings-open", () => false);
const {
  properties,
  selectedPropertyId,
  selectedProperty,
  replaceProperties,
  selectProperty,
} = useOperatorPropertyScope();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};
const slug = computed(() => operatorWorkspace.activeSlug.value ?? "jinsung-stay");

const propertyMenuOpen = ref(false);
const accountMenuOpen = ref(false);
const managementOpen = ref(false);
const propertyMenuRoot = ref<HTMLElement | null>(null);
const accountMenuRoot = ref<HTMLElement | null>(null);
let propertyRequestSequence = 0;

async function loadPropertyScopes() {
  const sequence = ++propertyRequestSequence;
  if (!$operatorAdapter) return;
  try {
    const loaded = await $operatorAdapter.listProperties(slug.value);
    if (sequence !== propertyRequestSequence) return;
    replaceProperties(loaded);
  } catch {
    // 각 관리 화면이 자체 오류 상태를 제공하므로 사이드바는 기존 선택을 유지합니다.
  }
}

const analysisDestination = computed(() => {
  const query = new URLSearchParams();
  for (const key of ["building_id", "as_of"] as const) {
    const candidate = route.query[key];
    const value = Array.isArray(candidate) ? candidate[0] : candidate;
    if (typeof value === "string" && value.trim()) query.set(key, value);
  }
  const search = query.toString();
  return `${operatorRoutes.analysis(slug.value)}${search ? `?${search}` : ""}`;
});

const navigationItems = computed<NavigationItem[]>(() => [
  {
    id: "home",
    label: "운영 홈",
    subtitle: "오늘의 전체 운영 현황",
    to: operatorRoutes.dashboard(slug.value),
    icon: LayoutDashboard,
  },
  {
    id: "exceptions",
    label: "예외·할 일",
    subtitle: "확인·승인이 필요한 업무",
    to: operatorRoutes.exceptions(slug.value),
    icon: TriangleAlert,
    badge: 7,
  },
  {
    id: "management",
    label: "통합 관리",
    subtitle: "예약·객실·고객·작업·정산",
    to: operatorRoutes.reservations(slug.value),
    icon: Layers3,
  },
  {
    id: "analytics",
    label: "분석·보고서",
    subtitle: "매출과 운영 성과",
    to: analysisDestination.value,
    icon: BarChart3,
  },
]);

const managementPrefixes = computed(() => [
  operatorRoutes.reservations(slug.value),
  operatorRoutes.rooms(slug.value),
  operatorRoutes.buildings(slug.value),
  operatorRoutes.roomTypes(slug.value),
  operatorRoutes.rateInventory(slug.value),
  operatorRoutes.listings(slug.value),
  operatorRoutes.operationPolicies(slug.value),
]);

const managementItems = computed<ManagementItem[]>(() => [
  {
    label: "예약 관리",
    to: operatorRoutes.reservations(slug.value),
    icon: ClipboardList,
  },
  {
    label: "객실·작업",
    to: operatorRoutes.rooms(slug.value),
    icon: DoorOpen,
  },
  {
    label: "지점·판매 상품",
    to: operatorRoutes.buildings(slug.value),
    icon: Building2,
  },
  {
    label: "요금·재고",
    to: operatorRoutes.rateInventory(slug.value),
    icon: CircleDollarSign,
  },
  {
    label: "운영 정책·자동화",
    to: operatorRoutes.operationPolicies(slug.value),
    icon: FileSliders,
  },
]);

const isManagementRoute = computed(() =>
  managementPrefixes.value.some(
    (prefix) => route.path === prefix || route.path.startsWith(`${prefix}/`),
  ),
);

function isActive(item: NavigationItem) {
  if (item.id === "analytics") {
    return route.path === operatorRoutes.analysis(slug.value);
  }
  if (item.id === "home") {
    return route.path === operatorRoutes.dashboard(slug.value) && route.hash !== "#analysis";
  }
  if (item.id === "management") {
    return isManagementRoute.value;
  }
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function isManagementItemActive(item: ManagementItem) {
  if (item.to === operatorRoutes.buildings(slug.value)) {
    return [
      operatorRoutes.buildings(slug.value),
      operatorRoutes.roomTypes(slug.value),
    ].some((prefix) => route.path === prefix || route.path.startsWith(`${prefix}/`));
  }
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function chooseProperty(propertyId: string) {
  selectProperty(propertyId);
  propertyMenuOpen.value = false;
}

function openSettings() {
  accountMenuOpen.value = false;
  settingsOpen.value = true;
}

function closeMenusOnOutsideClick(event: MouseEvent) {
  const target = event.target as Node;
  if (!propertyMenuRoot.value?.contains(target)) propertyMenuOpen.value = false;
  if (!accountMenuRoot.value?.contains(target)) accountMenuOpen.value = false;
}

const signOut = async () => {
  await identity.signOut();
  await navigateTo(operatorRoutes.login);
};

onMounted(() => {
  document.addEventListener("click", closeMenusOnOutsideClick);
  void loadPropertyScopes();
});
onBeforeUnmount(() => {
  propertyRequestSequence += 1;
  document.removeEventListener("click", closeMenusOnOutsideClick);
});
watch(slug, () => {
  void loadPropertyScopes();
});

watchEffect(() => {
  if (isManagementRoute.value) managementOpen.value = true;
});
</script>

<template>
  <aside class="operator-sidebar">
    <NuxtLink :to="operatorRoutes.dashboard(slug)" class="operator-brand">
      <span class="brand-mark" aria-hidden="true"><Building2 :size="20" /></span>
      <span>Flexible Stay</span>
    </NuxtLink>

    <div ref="propertyMenuRoot" class="property-scope">
      <button
        type="button"
        class="property-trigger"
        :aria-expanded="propertyMenuOpen"
        aria-haspopup="menu"
        @click.stop="propertyMenuOpen = !propertyMenuOpen"
      >
        <span class="property-icon" aria-hidden="true"><Building2 :size="17" /></span>
        <span class="property-copy">
          <strong>{{ selectedProperty.name }}</strong>
          <small>{{ selectedProperty.description }}</small>
        </span>
        <ChevronDown :size="16" :class="{ rotated: propertyMenuOpen }" aria-hidden="true" />
      </button>

      <Transition name="popover">
        <div v-if="propertyMenuOpen" class="property-menu" role="menu">
          <span class="menu-label">지점 선택</span>
          <button
            v-for="property in properties"
            :key="property.id"
            type="button"
            role="menuitemradio"
            :aria-checked="selectedPropertyId === property.id"
            @click="chooseProperty(property.id)"
          >
            <span>
              <strong>{{ property.name }}</strong>
              <small>{{ property.description }}</small>
            </span>
            <Check v-if="selectedPropertyId === property.id" :size="16" aria-hidden="true" />
          </button>
          <div class="property-menu-actions">
            <NuxtLink
              :to="{ path: operatorRoutes.buildingNew(slug), query: { source: 'additional' } }"
              @click="propertyMenuOpen = false"
            >
              <Plus :size="15" aria-hidden="true" />
              새 지점 만들기
            </NuxtLink>
            <NuxtLink :to="operatorRoutes.buildings(slug)" @click="propertyMenuOpen = false">
              <Settings :size="15" aria-hidden="true" />
              지점 관리
            </NuxtLink>
          </div>
        </div>
      </Transition>
    </div>

    <nav aria-label="운영자 메뉴">
      <template v-for="item in navigationItems" :key="item.id">
        <div v-if="item.id === 'management'" class="management-group">
          <button
            type="button"
            class="nav-item management-trigger"
            :class="{ active: isActive(item) }"
            :aria-expanded="managementOpen"
            @click="managementOpen = !managementOpen"
          >
            <span class="nav-icon" aria-hidden="true">
              <component :is="item.icon" :size="20" />
            </span>
            <span class="nav-copy">
              <strong>{{ item.label }}</strong>
              <small>{{ item.subtitle }}</small>
            </span>
            <ChevronDown :size="16" :class="{ rotated: managementOpen }" aria-hidden="true" />
          </button>

          <Transition name="submenu">
            <div v-if="managementOpen" class="management-submenu">
              <NuxtLink
                v-for="managementItem in managementItems"
                :key="managementItem.to"
                :to="managementItem.to"
                :class="{ active: isManagementItemActive(managementItem) }"
              >
                <component :is="managementItem.icon" :size="15" aria-hidden="true" />
                <span>{{ managementItem.label }}</span>
              </NuxtLink>
            </div>
          </Transition>
        </div>

        <NuxtLink
          v-else
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item) }"
        >
          <span class="nav-icon" aria-hidden="true">
            <component :is="item.icon" :size="20" />
          </span>
          <span class="nav-copy">
            <strong>{{ item.label }}</strong>
            <small>{{ item.subtitle }}</small>
          </span>
          <span v-if="item.badge" class="nav-badge">{{ item.badge }}</span>
        </NuxtLink>
      </template>
    </nav>

    <div ref="accountMenuRoot" class="sidebar-footer">
      <Transition name="popover">
        <div v-if="accountMenuOpen" class="account-menu">
          <button type="button" @click="accountMenuOpen = false">내 프로필</button>
          <button type="button" @click="accountMenuOpen = false">보안 설정</button>
          <button type="button" class="logout-item" @click="signOut">
            <LogOut :size="15" aria-hidden="true" />
            로그아웃
          </button>
        </div>
      </Transition>

      <ClientOnly>
        <button
          type="button"
          class="account-trigger"
          :aria-expanded="accountMenuOpen"
          aria-haspopup="menu"
          @click.stop="accountMenuOpen = !accountMenuOpen"
        >
          <span class="avatar" aria-hidden="true">
            {{ identity.user.value?.name?.slice(0, 1) ?? "관" }}
          </span>
          <span class="account-copy">
            <strong>{{ identity.user.value?.name ?? "운영 관리자" }}</strong>
            <small>관리자</small>
          </span>
        </button>
        <template #fallback>
          <div class="account-trigger account-trigger--loading">
            <span class="avatar">관</span>
            <span class="account-copy"><strong>운영 관리자</strong><small>관리자</small></span>
          </div>
        </template>
      </ClientOnly>

      <button
        type="button"
        class="settings-trigger"
        aria-label="설정 열기"
        title="설정"
        @click="openSettings"
      >
        <Settings :size="20" aria-hidden="true" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
.operator-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  width: 272px;
  box-sizing: border-box;
  flex-direction: column;
  padding: 22px 16px 16px;
  border-right: 1px solid #e3e8ef;
  background: #fff;
}

.operator-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 9px 20px;
  color: #0f1f3d;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.025em;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 11px;
  color: #1769e0;
  background: #edf4ff;
}

.property-scope {
  position: relative;
  margin-bottom: 22px;
}

.property-trigger {
  display: grid;
  width: 100%;
  min-height: 66px;
  grid-template-columns: 34px minmax(0, 1fr) 18px;
  align-items: center;
  gap: 9px;
  padding: 10px 11px;
  border: 1px solid #dfe5ed;
  border-radius: 12px;
  color: #17223b;
  background: #fff;
  text-align: left;
  box-shadow: 0 5px 16px rgb(18 43 79 / 5%);
}

.property-trigger:hover,
.property-trigger:focus-visible {
  border-color: #b7c8e4;
  background: #fbfdff;
}

.property-icon {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 9px;
  color: #1b5fc4;
  background: #edf4ff;
}

.property-copy,
.nav-copy,
.account-copy {
  min-width: 0;
}

.property-copy strong,
.property-copy small,
.nav-copy strong,
.nav-copy small,
.account-copy strong,
.account-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.property-copy strong { font-size: 13px; font-weight: 750; }
.property-copy small { margin-top: 3px; color: #8792a5; font-size: 10px; }
.property-trigger > svg { color: #718096; transition: transform 160ms ease; }
.property-trigger > svg.rotated { transform: rotate(180deg); }

.property-menu,
.account-menu {
  position: absolute;
  z-index: 5;
  border: 1px solid #dfe5ed;
  border-radius: 13px;
  background: #fff;
  box-shadow: 0 18px 48px rgb(15 31 61 / 16%);
}

.property-menu { inset: calc(100% + 8px) 0 auto; padding: 8px; }
.menu-label { display: block; padding: 6px 8px 7px; color: #8b96a7; font-size: 10px; font-weight: 700; }

.property-menu > button {
  display: flex;
  width: 100%;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px;
  border: 0;
  border-radius: 9px;
  color: #27344d;
  background: transparent;
  text-align: left;
}

.property-menu > button:hover { background: #f3f7fd; }
.property-menu > button strong,
.property-menu > button small { display: block; }
.property-menu > button strong { font-size: 12px; }
.property-menu > button small { margin-top: 2px; color: #8b96a7; font-size: 9px; }
.property-menu > button svg { color: #1769e0; }

.property-menu-actions {
  display: grid;
  gap: 2px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid #ebeff4;
}

.property-menu-actions a {
  display: flex;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  border-radius: 8px;
  color: #45536a;
  font-size: 11px;
  font-weight: 650;
  text-decoration: none;
}

.property-menu-actions a:hover { color: #155bbc; background: #f3f7fd; }

nav {
  display: grid;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
  padding: 0 1px 18px;
}

.nav-item {
  position: relative;
  display: grid;
  min-height: 70px;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 12px;
  color: #58657a;
  text-decoration: none;
  transition: color 150ms ease, background 150ms ease;
}

.management-group { display: grid; gap: 5px; }
.management-trigger {
  width: 100%;
  border: 0;
  background: transparent;
  font: inherit;
  text-align: left;
}
.management-trigger > svg { color: #758196; transition: transform 160ms ease; }
.management-trigger > svg.rotated { transform: rotate(180deg); }

.management-submenu {
  display: grid;
  gap: 2px;
  margin: 0 8px 2px 28px;
  padding-left: 18px;
  border-left: 1px solid #dce4ef;
}

.management-submenu a {
  display: flex;
  min-height: 34px;
  align-items: center;
  gap: 8px;
  padding: 0 9px;
  border-radius: 8px;
  color: #6b778b;
  font-size: 10px;
  font-weight: 690;
  text-decoration: none;
}

.management-submenu a:hover { color: #155bbc; background: #f4f7fc; }
.management-submenu a.active { color: #155bbc; background: #edf4ff; }

.nav-item::before {
  position: absolute;
  inset: 12px auto 12px 0;
  width: 3px;
  border-radius: 99px;
  background: transparent;
  content: "";
}

.nav-item:hover { color: #174f9f; background: #f5f8fd; }
.nav-item.active { color: #155bbc; background: #edf4ff; }
.nav-item.active::before { background: #1769e0; }

.nav-icon {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 10px;
  color: #65738a;
}

.nav-item.active .nav-icon {
  color: #1769e0;
  background: #fff;
  box-shadow: 0 3px 10px rgb(23 105 224 / 9%);
}

.nav-copy strong { color: currentColor; font-size: 13px; font-weight: 760; }
.nav-copy small { margin-top: 4px; color: #8b96a7; font-size: 10px; }

.nav-badge {
  display: grid;
  min-width: 26px;
  height: 26px;
  place-items: center;
  padding: 0 4px;
  border-radius: 999px;
  color: #fff;
  background: #e53935;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.sidebar-footer {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 42px;
  gap: 8px;
  margin-top: auto;
  padding-top: 15px;
  border-top: 1px solid #e7ebf1;
}

.account-trigger {
  display: grid;
  min-width: 0;
  min-height: 48px;
  grid-template-columns: 36px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  padding: 5px 7px;
  border: 0;
  border-radius: 10px;
  color: #1a2943;
  background: transparent;
  text-align: left;
}

.account-trigger:hover { background: #f4f7fb; }
.account-trigger--loading { opacity: .7; }

.avatar {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 50%;
  color: #275da8;
  background: #dce9fb;
  font-size: 12px;
  font-weight: 800;
}

.account-copy strong { font-size: 11px; font-weight: 750; }
.account-copy small { margin-top: 3px; color: #8a95a7; font-size: 9px; }

.settings-trigger {
  display: grid;
  width: 42px;
  height: 42px;
  align-self: center;
  place-items: center;
  padding: 0;
  border: 1px solid #e0e6ed;
  border-radius: 11px;
  color: #5e6d83;
  background: #fff;
}

.settings-trigger:hover,
.settings-trigger:focus-visible { border-color: #b9cbea; color: #1769e0; background: #f2f7ff; }

.account-menu {
  inset: auto 0 calc(100% + 9px) 0;
  display: grid;
  gap: 2px;
  padding: 7px;
}

.account-menu button {
  display: flex;
  width: 100%;
  min-height: 36px;
  align-items: center;
  gap: 7px;
  padding: 0 9px;
  border: 0;
  border-radius: 8px;
  color: #45536a;
  background: transparent;
  font-size: 11px;
  text-align: left;
}

.account-menu button:hover { background: #f4f7fb; }
.account-menu .logout-item { color: #b33e37; }

.popover-enter-active,
.popover-leave-active { transition: opacity 130ms ease, transform 130ms ease; }
.popover-enter-from,
.popover-leave-to { opacity: 0; transform: translateY(4px); }

.submenu-enter-active,
.submenu-leave-active { transition: opacity 140ms ease, transform 140ms ease; }
.submenu-enter-from,
.submenu-leave-to { opacity: 0; transform: translateY(-4px); }

@media (max-width: 900px) {
  .operator-sidebar { position: static; width: 100%; min-height: auto; padding: 13px 16px; }
  .operator-brand { padding: 0 4px 12px; }
  .property-scope { margin-bottom: 10px; }
  .property-trigger { min-height: 54px; }
  nav { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
  .management-group { display: flex; gap: 5px; }
  .management-submenu { display: flex; gap: 4px; margin: 0; padding: 0; border-left: 0; }
  .management-submenu a { min-width: max-content; min-height: 48px; padding: 0 10px; }
  .nav-item { min-width: max-content; min-height: 48px; grid-template-columns: 30px auto auto; padding: 5px 10px; }
  .nav-item::before,
  .nav-copy small,
  .sidebar-footer { display: none; }
  .nav-icon { width: 30px; height: 30px; }
}
</style>
