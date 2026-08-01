<script setup lang="ts">
import {
  BedDouble,
  Building2,
  CalendarCheck2,
  DoorOpen,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "@lucide/vue";

const route = useRoute();
const auth = useAuth();
const hasMounted = ref(false);
const isMobileOpen = ref(false);
const mobileMenuButton = ref<HTMLButtonElement | null>(null);
const mobileCloseButton = ref<HTMLButtonElement | null>(null);
const mobileDrawer = ref<HTMLElement | null>(null);
let previousBodyOverflow = "";

const accountName = computed(() =>
  hasMounted.value ? (auth.user.value?.name ?? "운영 매니저") : "운영 매니저",
);

const accountEmail = computed(() =>
  hasMounted.value
    ? (auth.user.value?.email ?? "데모 계정")
    : "데모 계정",
);

const closeMobileNav = async (restoreFocus = false) => {
  if (!isMobileOpen.value) return;
  isMobileOpen.value = false;
  if (restoreFocus) {
    await nextTick();
    mobileMenuButton.value?.focus();
  }
};

const openMobileNav = async () => {
  isMobileOpen.value = true;
  await nextTick();
  mobileCloseButton.value?.focus();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && isMobileOpen.value) {
    void closeMobileNav(true);
    return;
  }

  if (event.key !== "Tab" || !isMobileOpen.value || !mobileDrawer.value) {
    return;
  }

  const focusableElements = Array.from(
    mobileDrawer.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
  const firstElement = focusableElements[0];
  const lastElement = focusableElements.at(-1);
  if (!firstElement || !lastElement) return;

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
};

const handleResize = () => {
  if (window.innerWidth > 900 && isMobileOpen.value) {
    void closeMobileNav();
  }
};

onMounted(() => {
  hasMounted.value = true;
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("resize", handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("resize", handleResize);
  document.body.style.overflow = previousBodyOverflow;
});

watch(
  () => route.fullPath,
  () => {
    void closeMobileNav();
  },
);

watch(isMobileOpen, (isOpen) => {
  if (isOpen) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return;
  }

  document.body.style.overflow = previousBodyOverflow;
});

const navigationGroups = [
  {
    id: "operations",
    label: "운영",
    items: [
      {
        label: "운영 홈",
        to: "/admin/dashboard",
        activePath: "/admin/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "예약 관리",
        to: "/admin/reservations",
        activePath: "/admin/reservations",
        icon: CalendarCheck2,
      },
      {
        label: "객실 운영",
        to: "/admin/rooms?view=status",
        activePath: "/admin/rooms",
        icon: BedDouble,
      },
    ],
  },
  {
    id: "property-settings",
    label: "숙소 설정",
    items: [
      {
        label: "지점 관리",
        to: "/admin/buildings",
        activePath: "/admin/buildings",
        icon: Building2,
      },
      {
        label: "객실 타입",
        to: "/admin/room-types/room-standard-seongsu",
        activePath: "/admin/room-types",
        icon: DoorOpen,
      },
    ],
  },
];

const isActive = (path: string) =>
  route.path === path || route.path.startsWith(`${path}/`);

const handleSignOut = async () => {
  await closeMobileNav();
  await auth.signOut();
  await navigateTo("/login");
};
</script>

<template>
  <header class="admin-mobile-bar">
    <NuxtLink to="/" class="mobile-brand" aria-label="Flexible Stay 홈">
      <span class="brand-symbol" aria-hidden="true">F</span>
      <span>
        <strong>Flexible Stay</strong>
        <small>진성빌딩</small>
      </span>
    </NuxtLink>
    <button
      ref="mobileMenuButton"
      type="button"
      class="mobile-menu-button"
      aria-label="관리자 메뉴 열기"
      aria-controls="admin-navigation-drawer"
      :aria-expanded="isMobileOpen"
      @click="openMobileNav"
    >
      <Menu :size="21" aria-hidden="true" />
    </button>
  </header>

  <button
    v-if="isMobileOpen"
    type="button"
    class="drawer-overlay"
    aria-label="관리자 메뉴 닫기"
    @click="closeMobileNav(true)"
  />

  <aside
    id="admin-navigation-drawer"
    ref="mobileDrawer"
    class="admin-sidebar"
    :class="{ 'mobile-open': isMobileOpen }"
    :role="isMobileOpen ? 'dialog' : undefined"
    :aria-modal="isMobileOpen ? 'true' : undefined"
    :aria-label="isMobileOpen ? '관리자 메뉴' : undefined"
  >
    <div class="brand">
      <NuxtLink to="/" class="brand-link" aria-label="Flexible Stay 홈">
        <span class="brand-symbol" aria-hidden="true">F</span>
        <span>
          <strong>Flexible Stay</strong>
          <small>Operations</small>
        </span>
      </NuxtLink>
      <button
        ref="mobileCloseButton"
        type="button"
        class="mobile-drawer-close"
        aria-label="관리자 메뉴 닫기"
        @click="closeMobileNav(true)"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </div>

    <nav class="admin-nav" aria-label="관리자 메뉴">
      <section
        v-for="group in navigationGroups"
        :key="group.id"
        class="admin-nav-group"
        :aria-labelledby="`admin-nav-${group.id}`"
      >
        <p :id="`admin-nav-${group.id}`" class="admin-nav-label">
          {{ group.label }}
        </p>
        <div class="admin-nav-list">
          <NuxtLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="admin-nav-link"
            :class="{ active: isActive(item.activePath) }"
            :aria-current="isActive(item.activePath) ? 'page' : undefined"
            @click="closeMobileNav()"
          >
            <component
              :is="item.icon"
              class="nav-icon"
              :size="18"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </div>
      </section>
    </nav>

    <NuxtLink to="/" class="sidebar-site-link">
      <ExternalLink :size="15" aria-hidden="true" />
      고객 화면 보기
    </NuxtLink>

    <div class="sidebar-building">
      <span class="sidebar-building__icon" aria-hidden="true">
        <Building2 :size="17" />
      </span>
      <span>
        <small>현재 건물</small>
        <strong>진성빌딩</strong>
      </span>
      <NuxtLink to="/admin/buildings" aria-label="현재 건물 관리">
        <ExternalLink :size="14" aria-hidden="true" />
      </NuxtLink>
    </div>

    <div class="sidebar-account">
      <div class="account-avatar" aria-hidden="true">
        {{ accountName.slice(0, 1) }}
      </div>
      <div class="account-copy">
        <strong>{{ accountName }}</strong>
        <span>{{ accountEmail }}</span>
      </div>
      <button type="button" class="signout-button" @click="handleSignOut">
        <LogOut :size="14" aria-hidden="true" />
        로그아웃
      </button>
    </div>
  </aside>
</template>

<style scoped>
.admin-mobile-bar,
.drawer-overlay,
.mobile-drawer-close {
  display: none;
}

.admin-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  width: 224px;
  flex-direction: column;
  border-right: 1px solid #dce2df;
  background: var(--admin-sidebar);
  color: #fff;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 24px 18px 21px;
  border-bottom: 1px solid rgb(255 255 255 / 12%);
}

.brand-link {
  display: flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  text-decoration: none;
}

.brand-symbol {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 12px;
  background: var(--admin-accent);
  color: var(--admin-sidebar);
  font-size: 18px;
  font-weight: 850;
}

.brand strong,
.brand small {
  display: block;
}

.brand strong {
  letter-spacing: -0.02em;
}

.brand small {
  margin-top: 3px;
  color: rgb(255 255 255 / 58%);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.admin-nav {
  display: grid;
  gap: 20px;
  padding: 18px 12px;
}

.admin-nav-group {
  min-width: 0;
}

.admin-nav-label {
  margin: 0 12px 7px;
  color: rgb(255 255 255 / 42%);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.admin-nav-list {
  display: grid;
  gap: 5px;
}

.admin-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 8px;
  color: rgb(255 255 255 / 68%);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  transition:
    background 160ms ease,
    color 160ms ease;
}

.admin-nav-link:hover {
  background: rgb(255 255 255 / 8%);
  color: #fff;
}

.admin-nav-link.active {
  background: #fff;
  color: var(--admin-sidebar);
}

.nav-icon {
  flex: 0 0 auto;
  opacity: 0.88;
}

.sidebar-site-link {
  display: flex;
  min-height: 38px;
  align-items: center;
  gap: 9px;
  margin: auto 12px 8px;
  padding: 0 12px;
  border-radius: 8px;
  color: rgb(255 255 255 / 62%);
  font-size: 11px;
  font-weight: 700;
  text-decoration: none;
}

.sidebar-site-link:hover {
  background: rgb(255 255 255 / 8%);
  color: #fff;
}

.sidebar-building {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  margin: 0 12px;
  padding: 12px;
  border: 1px solid rgb(255 255 255 / 13%);
  border-radius: 10px;
  background: rgb(255 255 255 / 6%);
}

.sidebar-building__icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 8px;
  color: var(--admin-accent);
  background: rgb(255 255 255 / 8%);
}

.sidebar-building small,
.sidebar-building strong {
  display: block;
}

.sidebar-building small {
  color: rgb(255 255 255 / 52%);
  font-size: 9px;
}

.sidebar-building strong {
  margin-top: 1px;
  font-size: 12px;
  font-weight: 650;
}

.sidebar-building > a {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: rgb(255 255 255 / 58%);
}

.sidebar-account {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 8px 10px;
  padding: 16px;
  border-top: 1px solid rgb(255 255 255 / 12%);
}

.account-avatar {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 50%;
  background: rgb(255 255 255 / 12%);
  font-size: 14px;
  font-weight: 800;
}

.account-copy {
  min-width: 0;
}

.account-copy strong,
.account-copy span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-copy strong {
  font-size: 13px;
}

.account-copy span {
  margin-top: 3px;
  color: rgb(255 255 255 / 56%);
  font-size: 10px;
}

.signout-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  grid-column: 1 / -1;
  width: 100%;
  padding: 8px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 9px;
  background: transparent;
  color: rgb(255 255 255 / 70%);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
}

.signout-button:hover {
  border-color: rgb(255 255 255 / 42%);
  color: #fff;
}

@media (max-width: 900px) {
  .admin-mobile-bar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    min-height: 60px;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 0 14px;
    border-bottom: 1px solid rgb(255 255 255 / 12%);
    background: var(--admin-sidebar);
    color: #fff;
  }

  .mobile-brand {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 10px;
    color: inherit;
    text-decoration: none;
  }

  .mobile-brand .brand-symbol {
    width: 34px;
    height: 34px;
    flex: 0 0 auto;
    border-radius: 10px;
    font-size: 15px;
  }

  .mobile-brand strong,
  .mobile-brand small {
    display: block;
  }

  .mobile-brand strong {
    overflow: hidden;
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mobile-brand small {
    margin-top: 2px;
    color: rgb(255 255 255 / 54%);
    font-size: 9px;
  }

  .mobile-menu-button,
  .mobile-drawer-close {
    display: inline-grid;
    width: 44px;
    height: 44px;
    flex: 0 0 auto;
    place-items: center;
    border: 1px solid rgb(255 255 255 / 18%);
    border-radius: 9px;
    background: transparent;
    color: #fff;
    cursor: pointer;
  }

  .drawer-overlay {
    position: fixed;
    inset: 0;
    z-index: 35;
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: rgb(8 22 19 / 55%);
  }

  .admin-sidebar {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: 40;
    width: min(84vw, 288px);
    height: 100dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    transform: translateX(-100%);
    visibility: hidden;
    transition:
      transform 180ms ease,
      visibility 0s linear 180ms;
  }

  .admin-sidebar.mobile-open {
    transform: translateX(0);
    visibility: visible;
    transition-delay: 0s;
  }

  .brand {
    padding: 18px 16px;
  }

  .admin-nav {
    display: grid;
    gap: 20px;
    padding: 18px 12px;
  }

  .admin-nav-group {
    display: block;
  }

  .admin-nav-list {
    display: grid;
    gap: 5px;
  }

  .admin-nav-label {
    position: static;
    width: auto;
    height: auto;
    overflow: visible;
    clip-path: none;
    white-space: normal;
  }

  .admin-nav-link {
    min-height: 42px;
    white-space: nowrap;
  }

  .sidebar-site-link {
    display: flex;
  }

  .sidebar-building {
    display: grid;
  }

  .sidebar-account {
    display: grid;
  }
}

@media (max-width: 620px) {
  .admin-nav-link {
    padding: 0 12px;
    font-size: 12px;
  }

  .nav-icon {
    width: 16px;
    height: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-sidebar {
    transition: none;
  }
}
</style>
