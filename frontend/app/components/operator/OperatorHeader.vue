<script setup lang="ts">
import {
  BarChart3,
  BedDouble,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  ClipboardCheck,
  DoorOpen,
  Eye,
  FileSliders,
  KeyRound,
  LayoutDashboard,
  Layers3,
  LogOut,
  Menu,
  MessagesSquare,
  Plus,
  Plug,
  Settings,
  ReceiptText,
  Wallet,
  X,
} from "@lucide/vue";
import type { OperatorPropertyAdapter } from "~/adapters/operator/property-adapter";
import ChangePasswordDialog from "~/features/identity/components/ChangePasswordDialog.vue";
import type { Component } from "vue";
import { operatorRoutes } from "~/routes/operator-routes";
import {
  managementBuildingId,
  managementDestination,
  managementSection,
  managementTab,
  managementTabs,
  type ManagementSection,
  type ManagementTab,
} from "~/routes/operator-management-navigation";

interface NavigationItem {
  id: "home" | "operations" | "management" | "analytics";
  label: string;
  subtitle: string;
  to: string;
  icon: Component;
  badge?: number;
}

type HeaderMenu = "operations" | "management" | "property" | "account";
type ManagementFlyout = "properties" | "products";

interface ManagementItem {
  label: string;
  to: string;
  icon: Component;
  section?: ManagementSection;
  tab?: ManagementTab;
  disabled?: boolean;
}

const route = useRoute();
const { open: openPropertyRegistration } = usePropertyRegistration();
const identity = useIdentity();
const passwordOpen = ref(false);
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
const flyoutSection = ref<ManagementFlyout | null>(null);
const isCompactNavigation = ref(false);
let flyoutTimer: ReturnType<typeof setTimeout> | undefined;
let compactNavigationMedia: MediaQueryList | undefined;
let previousPointerX = 0;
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
    label: "지점·객실",
    to: operatorRoutes.buildings(slug.value),
    icon: Building2,
    section: "properties",
    tab: "buildings",
  },
  {
    label: "판매 상품·공개",
    to: operatorRoutes.roomTypes(slug.value),
    icon: BedDouble,
    section: "products",
    tab: "roomTypes",
  },
  {
    label: "요금·재고",
    to: operatorRoutes.rateInventory(slug.value),
    icon: CircleDollarSign,
    section: "rates",
  },
  {
    label: "운영 정책·자동화",
    to: operatorRoutes.operationPolicies(slug.value),
    icon: FileSliders,
    section: "policies",
  },
  {
    label: "판매 채널·연동",
    to: "",
    icon: Plug,
    disabled: true,
  },
]);

const flyoutTitle = computed(() =>
  managementItems.value.find((item) => item.section === flyoutSection.value)?.label ?? "",
);
const flyoutLinks = computed(() =>
  managementTabs(slug.value).filter((tab) => tab.section === flyoutSection.value),
);
const managementTabIcons: Record<ManagementTab, Component> = {
  buildings: Building2,
  rooms: DoorOpen,
  roomTypes: BedDouble,
  listings: Eye,
};

function hasFlyout(section?: ManagementSection): section is ManagementFlyout {
  return section === "properties" || section === "products";
}

function cancelFlyoutTimer() {
  if (flyoutTimer) clearTimeout(flyoutTimer);
  flyoutTimer = undefined;
}

async function closeFlyout(restoreFocus = false) {
  cancelFlyoutTimer();
  const section = flyoutSection.value;
  flyoutSection.value = null;
  if (restoreFocus && section) {
    await nextTick();
    headerRoot.value?.querySelector<HTMLButtonElement>(
      `[data-flyout-trigger="${section}"]`,
    )?.focus({ preventScroll: true });
  }
}

async function showFlyout(section?: ManagementSection, focusChild = false) {
  if (!hasFlyout(section)) return;
  cancelFlyoutTimer();
  flyoutSection.value = section;
  if (focusChild) {
    await nextTick();
    headerRoot.value?.querySelector<HTMLAnchorElement>(
      "#management-details a",
    )?.focus({ preventScroll: true });
  }
}

function toggleFlyout(section: ManagementSection | undefined, event: MouseEvent) {
  const keyboardClick = event.detail === 0;
  if (flyoutSection.value === section && (isCompactNavigation.value || keyboardClick)) void closeFlyout(true);
  else void showFlyout(section, isCompactNavigation.value || keyboardClick);
}

function queueFlyout(section: ManagementSection | undefined, event: PointerEvent) {
  if (isCompactNavigation.value || event.pointerType !== "mouse") return;
  cancelFlyoutTimer();
  const target = hasFlyout(section) ? section : null;
  if (target === flyoutSection.value) return;
  // Give diagonal travel toward the open panel time to cross another row.
  const movingTowardPanel = flyoutSection.value && event.clientX > previousPointerX;
  flyoutTimer = setTimeout(() => {
    flyoutSection.value = target;
    flyoutTimer = undefined;
  }, movingTowardPanel || !target ? 280 : 120);
}

function leaveManagementMenu() {
  cancelFlyoutTimer();
  if (isCompactNavigation.value) return;
  // Keyboard focus inside the panel keeps it available even if the pointer leaves.
  if (headerRoot.value?.querySelector("#management-details")?.contains(document.activeElement)) return;
  flyoutTimer = setTimeout(() => {
    flyoutSection.value = null;
    flyoutTimer = undefined;
  }, 280);
}

function onManagementItemFocus(section?: ManagementSection) {
  cancelFlyoutTimer();
  if (flyoutSection.value !== section) closeFlyout();
}

function updateCompactNavigation() {
  isCompactNavigation.value = compactNavigationMedia?.matches ?? false;
  closeFlyout(true);
}

function flyoutDestination(tab: ManagementTab) {
  return managementDestination(
    slug.value,
    tab,
    managementBuildingId(route.params, route.query, selectedPropertyId.value),
  );
}

const isManagementRoute = computed(() =>
  managementSection(route.path, slug.value) !== null,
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
  if (item.disabled) return false;
  if (item.section) return managementSection(route.path, slug.value) === item.section;
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function menuDestination(item: ManagementItem) {
  return item.tab
    ? managementDestination(
        slug.value,
        item.tab,
        managementBuildingId(route.params, route.query, selectedPropertyId.value),
      )
    : item.to;
}

async function chooseProperty(propertyId: string) {
  selectProperty(propertyId);
  closeMenu(true);
  const currentList = managementTabs(slug.value).find((tab) => tab.path === route.path);
  if (currentList) {
    const query = { ...route.query };
    for (const key of ["buildingId", "building_id", "floor", "room_type", "setup"]) delete query[key];
    Object.assign(query, managementDestination(slug.value, currentList.id, propertyId).query);
    await navigateTo({ path: route.path, query }, { replace: true });
  }
}

function openSettings() {
  closeMenu(true);
  mobileMenuOpen.value = false;
  settingsOpen.value = true;
}

function closeMenu(restoreFocus = false) {
  closeFlyout();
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
  closeFlyout();
  if (menu === "property" || menu === "account") mobileMenuOpen.value = false;
  openMenu.value = openMenu.value === menu ? null : menu;
}

function toggleMobileMenu() {
  closeMenu();
  mobileMenuOpen.value = !mobileMenuOpen.value;
}

async function openAndFocus(menu: HeaderMenu, last = false) {
  closeFlyout();
  openMenu.value = menu;
  if (menu === "property" || menu === "account") mobileMenuOpen.value = false;
  await nextTick();
  const links = headerRoot.value?.querySelectorAll<HTMLElement>(
    `[data-menu-panel="${menu}"] a, [data-menu-panel="${menu}"] button:not(:disabled)`,
  );
  links?.[last ? links.length - 1 : 0]?.focus({ preventScroll: true });
}

function onPopoverKeydown(event: KeyboardEvent) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const panel = event.currentTarget as HTMLElement;
  const items = [
    ...panel.querySelectorAll<HTMLElement>("a, button:not(:disabled)"),
  ].filter((item) =>
    item.closest("[data-menu-panel]") === panel &&
    !item.closest("[inert]") && item.getClientRects().length > 0,
  );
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
  if (flyoutSection.value) closeFlyout(true);
  else if (openMenu.value) closeMenu(true);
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
  compactNavigationMedia = window.matchMedia("(max-width: 1000px)");
  updateCompactNavigation();
  compactNavigationMedia.addEventListener("change", updateCompactNavigation);
  document.addEventListener("pointerdown", closeMenusOnOutsideClick);
  void loadPropertyScopes();
});
onBeforeUnmount(() => {
  cancelFlyoutTimer();
  compactNavigationMedia?.removeEventListener("change", updateCompactNavigation);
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
            <Transition name="header-menu">
            <div
              v-if="openMenu === item.id"
              :id="item.id + '-submenu'"
              class="header-popover navigation-submenu"
              :class="{ 'management-popover': item.id === 'management' }"
              :data-menu-panel="item.id"
              :aria-label="item.label + ' 하위 메뉴'"
              @keydown="onPopoverKeydown"
              @pointerenter="cancelFlyoutTimer"
              @pointerleave="item.id === 'management' && leaveManagementMenu()"
              @pointermove="previousPointerX = $event.clientX"
            >
              <div
                :class="{
                  'management-menu-items': item.id === 'management',
                  'is-covered': item.id === 'management' && isCompactNavigation && flyoutSection,
                }"
                :inert="item.id === 'management' && isCompactNavigation && flyoutSection ? true : undefined"
                :aria-hidden="item.id === 'management' && isCompactNavigation && flyoutSection ? true : undefined"
              >
              <template
                v-for="child in item.id === 'operations'
                  ? operationsItems
                  : managementItems"
                :key="child.label"
              >
                <button
                  v-if="child.disabled"
                  type="button"
                  disabled
                  class="menu-unavailable"
                  title="판매 채널 연동 기능을 준비 중입니다."
                >
                  <component :is="child.icon" :size="19" aria-hidden="true" />
                  <span>{{ child.label }}</span>
                  <small>준비 중</small>
                </button>
                <button
                  v-else-if="item.id === 'management' && hasFlyout(child.section)"
                  type="button"
                  class="management-group-trigger"
                  :class="{ active: isManagementItemActive(child), 'is-expanded': flyoutSection === child.section }"
                  :data-flyout-trigger="child.section"
                  :aria-expanded="flyoutSection === child.section"
                  aria-controls="management-details"
                  @pointerenter="queueFlyout(child.section, $event)"
                  @focus="onManagementItemFocus(child.section)"
                  @click="toggleFlyout(child.section, $event)"
                  @keydown.right.prevent="showFlyout(child.section, true)"
                >
                  <component :is="child.icon" :size="19" aria-hidden="true" />
                  <span>{{ child.label }}</span>
                  <ChevronRight class="management-chevron" :size="14" aria-hidden="true" />
                </button>
                <NuxtLink
                  v-else
                  :to="menuDestination(child)"
                  :class="{ active: isManagementItemActive(child) }"
                  :aria-current="
                    isManagementItemActive(child) ? 'page' : undefined
                  "
                  @click="closeMenus"
                  @pointerenter="item.id === 'management' && queueFlyout(undefined, $event)"
                  @focus="item.id === 'management' && onManagementItemFocus()"
                >
                  <component :is="child.icon" :size="19" aria-hidden="true" />
                  <span>{{ child.label }}</span>
                </NuxtLink>
              </template>
              </div>
              <Transition name="management-flyout">
                <nav
                  v-if="item.id === 'management' && flyoutSection"
                  id="management-details"
                  class="header-popover management-flyout"
                  data-menu-panel="management-details"
                  :aria-label="flyoutTitle + ' 바로가기'"
                  @pointerenter="cancelFlyoutTimer"
                  @keydown.stop="onPopoverKeydown"
                  @keydown.left.prevent="closeFlyout(true)"
                  @keydown.esc.prevent="closeFlyout(true)"
                >
                  <div :key="flyoutSection" class="management-flyout-content">
                    <div class="management-flyout-heading">
                      <button type="button" class="management-flyout-back" aria-label="객실 관리 메뉴로 돌아가기" @click="closeFlyout(true)">
                        <ChevronLeft :size="16" aria-hidden="true" />
                        <span>객실 관리</span>
                      </button>
                    </div>
                    <NuxtLink
                      v-for="tab in flyoutLinks"
                      :key="tab.id"
                      :to="flyoutDestination(tab.id)"
                      :class="{ active: managementTab(route.path, slug) === tab.id }"
                      :aria-current="managementTab(route.path, slug) === tab.id ? 'page' : undefined"
                      @click="closeMenus"
                    >
                      <component :is="managementTabIcons[tab.id]" :size="17" aria-hidden="true" />
                      <span>{{ tab.label }}</span>
                    </NuxtLink>
                  </div>
                </nav>
              </Transition>
            </div>
            </Transition>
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
            <button
              v-if="identity.canChangePassword"
              type="button"
              aria-haspopup="dialog"
              @click="closeMenu(true); passwordOpen = true"
            >
              <KeyRound :size="18" aria-hidden="true" />비밀번호 변경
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
  <ChangePasswordDialog v-if="passwordOpen" @close="passwordOpen = false" />
</template>

<style scoped src="../../assets/css/operator-workspace/header.css"></style>
