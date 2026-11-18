<script setup lang="ts">
import {
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  ClipboardCheck,
  DoorOpen,
  FileSliders,
  LayoutDashboard,
  Layers3,
  LogOut,
  Menu,
  MessagesSquare,
  Plus,
  Settings,
  ReceiptText,
  Wallet,
  X,
} from "@lucide/vue";
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import type { Component } from "vue";
import { operatorRoutes } from "~/routes/operator-routes";

interface NavigationItem {
  id: "home" | "operations" | "management" | "analytics";
  label: string;
  subtitle: string;
  to: string;
  icon: Component;
  badge?: number;
}

type HeaderMenu = "operations" | "management" | "property" | "account";

interface ManagementItem {
  label: string;
  to: string;
  icon: Component;
}

const route = useRoute();
const { open: openPropertyRegistration } = usePropertyRegistration();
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
const slug = computed(
  () => operatorWorkspace.activeSlug.value ?? "jinsung-stay",
);

const openMenu = ref<HeaderMenu | null>(null);
const mobileMenuOpen = ref(false);
const headerRoot = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => closeMenus(),
);
let propertyRequestSequence = 0;

async function loadPropertyScopes() {
  const sequence = ++propertyRequestSequence;
  if (!$operatorAdapter) return;
  try {
    const loaded = await $operatorAdapter.listProperties(slug.value);
    if (sequence !== propertyRequestSequence) return;
    replaceProperties(loaded);
  } catch {
    // 각 관리 화면이 자체 오류 상태를 제공하므로 헤더는 기존 선택을 유지합니다.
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
    id: "operations",
    label: "운영 업무",
    subtitle: "예약부터 입퇴실·고객 응대까지",
    to: operatorRoutes.reservations(slug.value),
    icon: ClipboardCheck,
  },
  {
    id: "management",
    label: "객실 관리",
    subtitle: "지점·객실·판매 조건 관리",
    to: operatorRoutes.buildings(slug.value),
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
  operatorRoutes.rooms(slug.value),
  operatorRoutes.buildings(slug.value),
  operatorRoutes.roomTypes(slug.value),
  operatorRoutes.rateInventory(slug.value),
  operatorRoutes.listings(slug.value),
  operatorRoutes.operationPolicies(slug.value),
]);

const operationsItems = computed<ManagementItem[]>(() => [
  {
    label: "예약 관리",
    to: operatorRoutes.reservations(slug.value),
    icon: ClipboardList,
  },
  { label: "입주·퇴실", to: operatorRoutes.stays(slug.value), icon: DoorOpen },
  {
    label: "요청·작업",
    to: operatorRoutes.exceptions(slug.value),
    icon: ClipboardCheck,
  },
  {
    label: "메시지·문의",
    to: operatorRoutes.messages(slug.value),
    icon: MessagesSquare,
  },
  {
    label: "청구·수납",
    to: operatorRoutes.receivables(slug.value),
    icon: ReceiptText,
  },
  {
    label: "정산·지출",
    to: operatorRoutes.settlements(slug.value),
    icon: Wallet,
  },
]);

const isOperationsRoute = computed(() =>
  operationsItems.value.some(
    (item) => route.path === item.to || route.path.startsWith(`${item.to}/`),
  ),
);

const managementItems = computed<ManagementItem[]>(() => [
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
    return (
      route.path === operatorRoutes.dashboard(slug.value) &&
      route.hash !== "#analysis"
    );
  }
  if (item.id === "management") {
    return isManagementRoute.value;
  }
  if (item.id === "operations") return isOperationsRoute.value;
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function isManagementItemActive(item: ManagementItem) {
  if (item.to === operatorRoutes.buildings(slug.value)) {
    return [
      operatorRoutes.buildings(slug.value),
      operatorRoutes.roomTypes(slug.value),
    ].some(
      (prefix) => route.path === prefix || route.path.startsWith(`${prefix}/`),
    );
  }
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function chooseProperty(propertyId: string) {
  selectProperty(propertyId);
  closeMenu(true);
}

function openSettings() {
  closeMenu(true);
  mobileMenuOpen.value = false;
  settingsOpen.value = true;
}

function closeMenu(restoreFocus = false) {
  const trigger = openMenu.value
    ? headerRoot.value?.querySelector<HTMLButtonElement>(
        `[data-menu-trigger="${openMenu.value}"]`,
      )
    : null;
  openMenu.value = null;
  if (restoreFocus) trigger?.focus({ preventScroll: true });
}

function closeMenus() {
  closeMenu();
  mobileMenuOpen.value = false;
}

function toggleMenu(menu: HeaderMenu) {
  if (menu === "property" || menu === "account") mobileMenuOpen.value = false;
  openMenu.value = openMenu.value === menu ? null : menu;
}

function toggleMobileMenu() {
  closeMenu();
  mobileMenuOpen.value = !mobileMenuOpen.value;
}

async function openAndFocus(menu: HeaderMenu, last = false) {
  openMenu.value = menu;
  if (menu === "property" || menu === "account") mobileMenuOpen.value = false;
  await nextTick();
  const links = headerRoot.value?.querySelectorAll<HTMLElement>(
    `[data-menu-panel="${menu}"] a, [data-menu-panel="${menu}"] button`,
  );
  links?.[last ? links.length - 1 : 0]?.focus({ preventScroll: true });
}

function onPopoverKeydown(event: KeyboardEvent) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const panel = event.currentTarget as HTMLElement;
  const items = [
    ...panel.querySelectorAll<HTMLElement>("a, button:not(:disabled)"),
  ];
  if (!items.length) return;
  event.preventDefault();
  const current = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
          items.length;
  items[next]?.focus({ preventScroll: true });
}

function onHeaderKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (openMenu.value) closeMenu(true);
  else if (mobileMenuOpen.value) {
    mobileMenuOpen.value = false;
    headerRoot.value
      ?.querySelector<HTMLButtonElement>(".mobile-menu-toggle")
      ?.focus({ preventScroll: true });
  }
}

function onHeaderFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (!next) return;
  if (!headerRoot.value?.contains(next)) closeMenus();
  else if (openMenu.value) {
    const group = headerRoot.value?.querySelector(
      `[data-menu-root="${openMenu.value}"]`,
    );
    if (!group?.contains(next)) closeMenu();
  }
}

function closeMenusOnOutsideClick(event: PointerEvent) {
  if (!headerRoot.value?.contains(event.target as Node)) closeMenus();
}

const signOut = async () => {
  await identity.signOut();
  await navigateTo(operatorRoutes.login);
};

onMounted(() => {
  document.addEventListener("pointerdown", closeMenusOnOutsideClick);
  void loadPropertyScopes();
});
onBeforeUnmount(() => {
  propertyRequestSequence += 1;
  document.removeEventListener("pointerdown", closeMenusOnOutsideClick);
});
watch(slug, () => {
  void loadPropertyScopes();
});
</script>

<template>
  <header
    ref="headerRoot"
    class="operator-header"
    @keydown="onHeaderKeydown"
    @focusout="onHeaderFocusOut"
  >
    <div class="operator-header-inner">
      <NuxtLink
        :to="operatorRoutes.dashboard(slug)"
        class="operator-brand"
        @click="closeMenus"
        >Flexible Stay</NuxtLink
      >

      <nav
        id="operator-navigation"
        class="primary-navigation"
        :class="{ 'is-mobile-open': mobileMenuOpen }"
        aria-label="운영자 메뉴"
      >
        <template v-for="item in navigationItems" :key="item.id">
          <div
            v-if="item.id === 'management' || item.id === 'operations'"
            class="navigation-group"
            :data-menu-root="item.id"
          >
            <button
              type="button"
              class="nav-item"
              :class="{
                active: isActive(item),
                'is-open': openMenu === item.id,
              }"
              :aria-expanded="openMenu === item.id"
              :aria-controls="item.id + '-submenu'"
              :data-menu-trigger="item.id"
              @click="toggleMenu(item.id)"
              @keydown.down.prevent="openAndFocus(item.id)"
              @keydown.up.prevent="openAndFocus(item.id, true)"
            >
              <component
                :is="item.icon"
                :size="20"
                class="nav-icon"
                aria-hidden="true"
              />
              <span>{{ item.label }}</span>
              <ChevronDown
                :size="14"
                :class="{ rotated: openMenu === item.id }"
                aria-hidden="true"
              />
            </button>
            <div
              v-if="openMenu === item.id"
              :id="item.id + '-submenu'"
              class="header-popover navigation-submenu"
              :data-menu-panel="item.id"
              :aria-label="item.label + ' 하위 메뉴'"
              @keydown="onPopoverKeydown"
            >
              <NuxtLink
                v-for="child in item.id === 'operations'
                  ? operationsItems
                  : managementItems"
                :key="child.to"
                :to="child.to"
                :class="{ active: isManagementItemActive(child) }"
                :aria-current="
                  isManagementItemActive(child) ? 'page' : undefined
                "
                @click="closeMenus"
              >
                <component :is="child.icon" :size="19" aria-hidden="true" />
                <span>{{ child.label }}</span>
              </NuxtLink>
            </div>
          </div>
          <NuxtLink
            v-else
            :to="item.to"
            class="nav-item"
            :class="{ active: isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="closeMenus"
          >
            <component
              :is="item.icon"
              :size="20"
              class="nav-icon"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </template>
      </nav>

      <div class="header-actions">
        <div class="property-scope" data-menu-root="property">
          <button
            type="button"
            class="property-trigger"
            :aria-expanded="openMenu === 'property'"
            aria-controls="header-property-menu"
            :aria-label="'관리 지점: ' + selectedProperty.name"
            :title="selectedProperty.name"
            data-menu-trigger="property"
            @click="toggleMenu('property')"
            @keydown.down.prevent="openAndFocus('property')"
            @keydown.up.prevent="openAndFocus('property', true)"
          >
            <Building2 :size="17" aria-hidden="true" />
            <strong>{{ selectedProperty.name }}</strong>
            <ChevronDown
              :size="14"
              :class="{ rotated: openMenu === 'property' }"
              aria-hidden="true"
            />
          </button>
          <div
            v-if="openMenu === 'property'"
            id="header-property-menu"
            class="header-popover property-menu"
            data-menu-panel="property"
            aria-label="지점 선택"
            @keydown="onPopoverKeydown"
          >
            <span class="menu-label">지점 선택</span>
            <div class="property-options">
              <button
                v-for="property in properties"
                :key="property.id"
                type="button"
                :class="{ active: selectedPropertyId === property.id }"
                :aria-pressed="selectedPropertyId === property.id"
                @click="chooseProperty(property.id)"
              >
                <span>
                  <strong>{{ property.name }}</strong>
                  <small>{{ property.description }}</small>
                </span>
                <Check
                  v-if="selectedPropertyId === property.id"
                  :size="16"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div class="property-menu-actions">
              <button
                type="button"
                @click="
                  closeMenus();
                  openPropertyRegistration('additional');
                "
              >
                <Plus :size="17" aria-hidden="true" />새 지점 만들기
              </button>
              <NuxtLink
                :to="operatorRoutes.buildings(slug)"
                @click="closeMenus"
              >
                <Settings :size="17" aria-hidden="true" />지점 관리
              </NuxtLink>
            </div>
          </div>
        </div>

        <div class="account-scope" data-menu-root="account">
          <ClientOnly>
            <button
              type="button"
              class="account-trigger"
              :aria-expanded="openMenu === 'account'"
              aria-controls="header-account-menu"
              aria-label="계정 메뉴"
              data-menu-trigger="account"
              @click="toggleMenu('account')"
              @keydown.down.prevent="openAndFocus('account')"
              @keydown.up.prevent="openAndFocus('account', true)"
            >
              <span class="avatar" aria-hidden="true">{{
                identity.user.value?.name?.slice(0, 1) ?? "관"
              }}</span>
              <strong class="account-name">{{
                identity.user.value?.name ?? "운영 관리자"
              }}</strong>
              <ChevronDown
                :size="14"
                :class="{ rotated: openMenu === 'account' }"
                aria-hidden="true"
              />
            </button>
            <template #fallback>
              <div
                class="account-trigger account-trigger--loading"
                aria-hidden="true"
              >
                <span class="avatar">관</span>
                <strong class="account-name">운영 관리자</strong>
                <ChevronDown :size="14" />
              </div>
            </template>
          </ClientOnly>
          <div
            v-if="openMenu === 'account'"
            id="header-account-menu"
            class="header-popover account-menu"
            data-menu-panel="account"
            aria-label="계정"
            @keydown="onPopoverKeydown"
          >
            <div class="account-summary">
              <strong>{{ identity.user.value?.name ?? "운영 관리자" }}</strong>
              <small>관리자</small>
            </div>
            <button type="button" @click="openSettings">
              <Settings :size="18" aria-hidden="true" />설정 열기
            </button>
            <button type="button" class="logout-item" @click="signOut">
              <LogOut :size="18" aria-hidden="true" />로그아웃
            </button>
          </div>
        </div>
        <button
          type="button"
          class="mobile-menu-toggle"
          :aria-expanded="mobileMenuOpen"
          aria-controls="operator-navigation"
          :aria-label="mobileMenuOpen ? '운영 메뉴 닫기' : '운영 메뉴 열기'"
          @click="toggleMobileMenu"
        >
          <component
            :is="mobileMenuOpen ? X : Menu"
            :size="22"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped src="../../assets/css/operator-workspace/header.css"></style>
