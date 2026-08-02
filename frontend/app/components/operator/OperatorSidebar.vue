<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

const route = useRoute();
const identity = useIdentity();
const operatorWorkspace = useOperatorWorkspace();
const slug = computed(() => operatorWorkspace.activeSlug.value ?? "jinsung-stay");
const items = computed(() => [
  { label: "운영 홈", to: operatorRoutes.dashboard(slug.value) },
  { label: "예약 관리", to: operatorRoutes.reservations(slug.value) },
  { label: "객실 운영", to: operatorRoutes.rooms(slug.value) },
  { label: "지점 관리", to: operatorRoutes.buildings(slug.value) },
  { label: "객실 타입", to: operatorRoutes.roomTypes(slug.value) },
  { label: "공개 관리", to: operatorRoutes.listings(slug.value) },
  { label: "구성원", to: operatorRoutes.members(slug.value) },
  { label: "워크스페이스 설정", to: operatorRoutes.settings(slug.value) },
  { label: "요금제", to: operatorRoutes.billing(slug.value) },
]);

const signOut = async () => {
  await identity.signOut();
  await navigateTo(operatorRoutes.login);
};
</script>

<template>
  <aside class="operator-sidebar">
    <NuxtLink to="/" class="operator-brand">Flexible Stay <small>Operator</small></NuxtLink>
    <WorkspaceSwitcher />
    <nav aria-label="운영자 메뉴">
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        :class="{ active: route.path === item.to || route.path.startsWith(`${item.to}/`) }"
      >{{ item.label }}</NuxtLink>
    </nav>
    <button type="button" @click="signOut">로그아웃</button>
  </aside>
</template>

<style scoped>
.operator-sidebar { position: fixed; inset: 0 auto 0 0; z-index: 20; display: flex; width: 224px; box-sizing: border-box; flex-direction: column; gap: 24px; padding: 24px 18px; border-right: 1px solid #dfe7e4; background: #fff; }
.operator-brand { color: #123f37; font-size: 17px; font-weight: 850; text-decoration: none; }
.operator-brand small { display: block; margin-top: 3px; color: #82908c; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; }
nav { display: grid; gap: 5px; }
nav a { padding: 10px 12px; border-radius: 9px; color: #50605b; text-decoration: none; }
nav a.active { background: #e8f3ef; color: #176b5b; font-weight: 750; }
button { margin-top: auto; padding: 10px; border: 1px solid #d8e1de; border-radius: 9px; background: #fff; cursor: pointer; }
@media (max-width: 900px) { .operator-sidebar { position: static; width: 100%; min-height: auto; } }
</style>
