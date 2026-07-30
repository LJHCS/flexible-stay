<script setup lang="ts">
import {
  BedDouble,
  Building2,
  CalendarCheck2,
  ExternalLink,
  LayoutDashboard,
  LogOut,
} from "@lucide/vue";

const route = useRoute();
const auth = useAuth();
const hasMounted = ref(false);

const accountName = computed(() =>
  hasMounted.value ? (auth.user.value?.name ?? "운영 매니저") : "운영 매니저",
);

const accountEmail = computed(() =>
  hasMounted.value
    ? (auth.user.value?.email ?? "데모 계정")
    : "데모 계정",
);

onMounted(() => {
  hasMounted.value = true;
});

const navigation = [
  { label: "대시보드", to: "/admin/dashboard", icon: LayoutDashboard },
  { label: "지점 관리", to: "/admin/buildings", icon: Building2 },
  {
    label: "객실 타입",
    to: "/admin/room-types/room-standard-seongsu",
    icon: BedDouble,
  },
  { label: "예약 관리", to: "/admin/reservations", icon: CalendarCheck2 },
];

const isActive = (path: string) =>
  route.path === path ||
  (path !== "/admin/dashboard" && route.path.startsWith(path));

const handleSignOut = async () => {
  await auth.signOut();
  await navigateTo("/login");
};
</script>

<template>
  <aside class="admin-sidebar">
    <div class="brand">
      <NuxtLink to="/" class="brand-link" aria-label="Flexible Stay 홈">
        <span class="brand-symbol" aria-hidden="true">F</span>
        <span>
          <strong>Flexible Stay</strong>
          <small>Operations</small>
        </span>
      </NuxtLink>
    </div>

    <nav class="admin-nav" aria-label="관리자 메뉴">
      <NuxtLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        class="admin-nav-link"
        :class="{ active: isActive(item.to) }"
      >
        <component :is="item.icon" class="nav-icon" :size="18" aria-hidden="true" />
        <span>{{ item.label }}</span>
      </NuxtLink>
    </nav>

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
  gap: 5px;
  padding: 18px 12px;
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

.sidebar-building {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  margin: auto 12px 0;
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
  .admin-sidebar {
    position: sticky;
    top: 0;
    width: 100%;
    height: auto;
    flex-direction: row;
    align-items: center;
    overflow-x: auto;
  }

  .brand {
    flex: 0 0 auto;
    padding: 12px 16px;
    border: 0;
  }

  .brand small {
    display: none;
  }

  .admin-nav {
    display: flex;
    flex: 1 0 auto;
    padding: 8px;
  }

  .admin-nav-link {
    min-height: 42px;
    white-space: nowrap;
  }

  .sidebar-account {
    display: none;
  }

  .sidebar-building {
    display: none;
  }
}

@media (max-width: 620px) {
  .brand strong {
    display: none;
  }

  .brand-symbol {
    width: 34px;
    height: 34px;
  }

  .admin-nav-link {
    padding: 0 10px;
    font-size: 12px;
  }

  .nav-icon {
    width: 16px;
    height: 16px;
  }
}
</style>
