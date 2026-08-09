<script setup lang="ts">
import {
  BedDouble,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  CreditCard,
  Globe2,
  LayoutDashboard,
  LogOut,
  PanelsTopLeft,
  Settings2,
  TriangleAlert,
  Users,
} from "@lucide/vue";
import type { Component } from "vue";
import { operatorRoutes } from "~/routes/operator-routes";
import WorkspaceSwitcher from "./WorkspaceSwitcher.vue";

const route = useRoute();
const identity = useIdentity();
const operatorWorkspace = useOperatorWorkspace();
const slug = computed(() => operatorWorkspace.activeSlug.value ?? "jinsung-stay");

interface NavigationItem {
  label: string;
  to: string;
  icon: Component;
}

const primaryItems = computed<NavigationItem[]>(() => [
  { label: "운영 홈", to: operatorRoutes.dashboard(slug.value), icon: LayoutDashboard },
  { label: "운영 예외", to: operatorRoutes.exceptions(slug.value), icon: TriangleAlert },
  { label: "예약 관리", to: operatorRoutes.reservations(slug.value), icon: CalendarDays },
  { label: "객실 운영", to: operatorRoutes.rooms(slug.value), icon: BedDouble },
]);

const propertyItems = computed<NavigationItem[]>(() => [
  { label: "지점 관리", to: operatorRoutes.buildings(slug.value), icon: Building2 },
  { label: "객실 타입", to: operatorRoutes.roomTypes(slug.value), icon: PanelsTopLeft },
  { label: "요금·재고", to: operatorRoutes.rateInventory(slug.value), icon: CalendarRange },
  { label: "공개 관리", to: operatorRoutes.listings(slug.value), icon: Globe2 },
]);

const accountItems = computed<NavigationItem[]>(() => [
  { label: "구성원", to: operatorRoutes.members(slug.value), icon: Users },
  { label: "워크스페이스 설정", to: operatorRoutes.settings(slug.value), icon: Settings2 },
  { label: "요금제", to: operatorRoutes.billing(slug.value), icon: CreditCard },
]);

function isActive(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`);
}

const signOut = async () => {
  await identity.signOut();
  await navigateTo(operatorRoutes.login);
};
</script>

<template>
  <aside class="operator-sidebar">
    <NuxtLink to="/" class="operator-brand">
      <span class="brand-mark" aria-hidden="true">F</span>
      <span>Flexible Stay <small>Operator</small></span>
    </NuxtLink>

    <nav aria-label="운영자 메뉴">
      <div class="nav-group">
        <NuxtLink
          v-for="item in primaryItems"
          :key="item.to"
          :to="item.to"
          :class="{ active: isActive(item.to) }"
        >
          <component :is="item.icon" :size="17" aria-hidden="true" />
          <span>{{ item.label }}</span>
          <ChevronRight :size="14" class="nav-chevron" aria-hidden="true" />
        </NuxtLink>
      </div>

      <div class="nav-group">
        <p>숙소 설정</p>
        <NuxtLink
          v-for="item in propertyItems"
          :key="item.to"
          :to="item.to"
          :class="{ active: isActive(item.to) }"
        >
          <component :is="item.icon" :size="17" aria-hidden="true" />
          <span>{{ item.label }}</span>
          <ChevronRight :size="14" class="nav-chevron" aria-hidden="true" />
        </NuxtLink>
      </div>

      <div class="nav-group">
        <p>워크스페이스</p>
        <NuxtLink
          v-for="item in accountItems"
          :key="item.to"
          :to="item.to"
          :class="{ active: isActive(item.to) }"
        >
          <component :is="item.icon" :size="17" aria-hidden="true" />
          <span>{{ item.label }}</span>
          <ChevronRight :size="14" class="nav-chevron" aria-hidden="true" />
        </NuxtLink>
      </div>
    </nav>

    <div class="sidebar-footer">
      <ClientOnly>
        <WorkspaceSwitcher />
        <template #fallback>
          <div class="workspace-fallback">
            <span>현재 워크스페이스</span>
            <strong>워크스페이스 불러오는 중</strong>
          </div>
        </template>
      </ClientOnly>
      <ClientOnly>
        <div class="account-row">
          <span class="avatar" aria-hidden="true">
            {{ identity.user.value?.name?.slice(0, 1) ?? "운" }}
          </span>
          <span class="account-copy">
            <strong>{{ identity.user.value?.name ?? "운영 담당자" }}</strong>
            <small>{{ identity.user.value?.email ?? "operator" }}</small>
          </span>
          <button type="button" aria-label="로그아웃" title="로그아웃" @click="signOut">
            <LogOut :size="16" aria-hidden="true" />
          </button>
        </div>
        <template #fallback>
          <div class="account-row account-row--loading" aria-hidden="true">
            <span class="avatar">운</span>
            <span class="account-copy"><strong>운영 담당자</strong><small>확인 중</small></span>
          </div>
        </template>
      </ClientOnly>
    </div>
  </aside>
</template>

<style scoped>
.operator-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  width: 224px;
  box-sizing: border-box;
  flex-direction: column;
  padding: 21px 14px 16px;
  border-right: 1px solid #dfe7e4;
  background: #fff;
}

.operator-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px 21px;
  color: var(--admin-sidebar);
  font-size: 16px;
  font-weight: 850;
  line-height: 1.05;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 31px;
  height: 31px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 9px;
  color: #fff;
  background: var(--admin-sidebar);
  font-size: 15px;
}

.operator-brand small {
  display: block;
  margin-top: 4px;
  color: #8a9692;
  font-size: 8px;
  letter-spacing: .1em;
  text-transform: uppercase;
}

nav {
  display: grid;
  gap: 20px;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 1px 16px;
}

.nav-group {
  display: grid;
  gap: 3px;
}

.nav-group p {
  margin: 0 0 5px;
  padding: 0 11px;
  color: #9aa39f;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: .08em;
  text-transform: uppercase;
}

nav a {
  display: grid;
  min-height: 38px;
  grid-template-columns: 20px minmax(0, 1fr) 14px;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-radius: 9px;
  color: #586661;
  font-size: 12px;
  font-weight: 620;
  text-decoration: none;
}

nav a:hover {
  color: var(--admin-primary);
  background: #f5f8f7;
}

nav a.active {
  color: var(--admin-sidebar);
  background: #e8f3ef;
  font-weight: 760;
}

.nav-chevron {
  opacity: 0;
}

nav a:hover .nav-chevron,
nav a.active .nav-chevron {
  opacity: 1;
}

.sidebar-footer {
  display: grid;
  gap: 13px;
  margin-top: auto;
  padding: 15px 4px 0;
  border-top: 1px solid #e8edeb;
}

.account-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 30px;
  align-items: center;
  gap: 8px;
}

.workspace-fallback {
  display: grid;
  gap: 6px;
}

.workspace-fallback span {
  color: #70807b;
  font-size: 11px;
}

.workspace-fallback strong {
  padding: 9px 10px;
  border: 1px solid #d8e1de;
  border-radius: 9px;
  color: var(--admin-muted);
  font-size: 10px;
  font-weight: 550;
}

.avatar {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: var(--admin-primary);
  font-size: 11px;
  font-weight: 800;
}

.account-copy {
  min-width: 0;
}

.account-copy strong,
.account-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-copy strong {
  color: var(--admin-charcoal);
  font-size: 10px;
}

.account-copy small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 8px;
}

.account-row button {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  color: var(--admin-muted);
  background: transparent;
}

.account-row button:hover {
  color: var(--admin-primary);
  background: var(--admin-surface);
}

@media (max-width: 900px) {
  .operator-sidebar {
    position: static;
    width: 100%;
    min-height: auto;
    padding: 13px 16px;
  }

  .operator-brand {
    padding: 0 0 12px;
  }

  nav {
    display: flex;
    gap: 5px;
    overflow-x: auto;
    padding: 0 0 8px;
  }

  .nav-group {
    display: flex;
    gap: 4px;
  }

  .nav-group p,
  .nav-chevron,
  .sidebar-footer {
    display: none;
  }

  nav a {
    display: inline-flex;
    min-width: max-content;
    padding: 0 11px;
  }
}
</style>
