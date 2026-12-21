<script setup lang="ts">
import {
  Building2,
  ClipboardCheck,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Users,
} from "@lucide/vue";
import { opsRoutes } from "~/routes/ops-routes";
import ChangePasswordDialog from "~/features/identity/components/ChangePasswordDialog.vue";

const route = useRoute();
const identity = useIdentity();
const passwordOpen = ref(false);
const navigation = [
  { label: "운영 현황", to: opsRoutes.dashboard, icon: LayoutDashboard },
  { label: "워크스페이스", to: opsRoutes.workspaces, icon: Building2 },
  { label: "사용자 지원", to: opsRoutes.users, icon: Users },
  { label: "숙소 공개 심사", to: opsRoutes.listingReviews, icon: ClipboardCheck },
] as const;

const isActive = (path: string) =>
  route.path === path || route.path.startsWith(`${path}/`);

const signOut = async () => {
  await identity.signOut();
  await navigateTo(opsRoutes.login);
};
</script>

<template>
  <aside class="ops-sidebar">
    <NuxtLink :to="opsRoutes.dashboard" class="ops-brand">
      <span class="ops-brand-mark">FS</span>
      <span>Flexible Stay<small>Internal Ops</small></span>
    </NuxtLink>

    <nav aria-label="내부 운영 메뉴">
      <NuxtLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :class="{ active: isActive(item.to) }"
      >
        <component :is="item.icon" :size="18" aria-hidden="true" />
        {{ item.label }}
      </NuxtLink>
    </nav>

    <div class="ops-sidebar-foot">
      <p>내부 직원 전용</p>
      <button v-if="identity.canChangePassword" type="button" aria-haspopup="dialog" @click="passwordOpen = true">
        <KeyRound :size="17" aria-hidden="true" />비밀번호 변경
      </button>
      <button type="button" @click="signOut">
        <LogOut :size="17" aria-hidden="true" />
        로그아웃
      </button>
    </div>
  </aside>
  <ChangePasswordDialog v-if="passwordOpen" @close="passwordOpen = false" />
</template>

<style scoped>
.ops-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  width: 240px;
  box-sizing: border-box;
  flex-direction: column;
  gap: 30px;
  padding: 24px 18px;
  border-right: 1px solid #263934;
  background: #10231e;
  color: #dce8e4;
}
.ops-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  color: #fff;
  font-size: 15px;
  font-weight: 800;
  text-decoration: none;
}
.ops-brand-mark {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 10px;
  background: #39a78e;
  font-size: 12px;
  letter-spacing: .04em;
}
.ops-brand small {
  display: block;
  margin-top: 2px;
  color: #809b93;
  font-size: 9px;
  letter-spacing: .12em;
  text-transform: uppercase;
}
nav { display: grid; gap: 6px; }
nav a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 9px;
  color: #9fb3ad;
  font-size: 14px;
  text-decoration: none;
  transition: background .18s ease, color .18s ease;
}
nav a:hover { background: #1a342d; color: #fff; }
nav a.active { background: #1e493e; color: #fff; font-weight: 750; }
.ops-sidebar-foot { display: grid; gap: 9px; margin-top: auto; }
.ops-sidebar-foot p { margin: 0; color: #6f8c83; font-size: 11px; }
button {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 11px;
  border: 1px solid #315047;
  border-radius: 9px;
  background: transparent;
  color: #b8cbc5;
  cursor: pointer;
}
button:hover { border-color: #57786e; color: #fff; }
@media (max-width: 900px) {
  .ops-sidebar { position: static; width: 100%; min-height: auto; gap: 18px; }
  nav { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ops-sidebar-foot { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ops-sidebar-foot p { display: none; }
}
</style>
