<script setup lang="ts">
import { consumerRoutes } from "~/routes/consumer-routes";
import ChangePasswordDialog from "~/features/identity/components/ChangePasswordDialog.vue";

const route = useRoute();
const identity = useIdentity();
const passwordOpen = ref(false);
const isClientReady = ref(false);
const links = [
  { to: consumerRoutes.account, label: "계정 홈", exact: true },
  { to: consumerRoutes.bookings, label: "내 예약", exact: false },
  { to: consumerRoutes.profile, label: "프로필", exact: false },
];

const displayName = computed(() =>
  isClientReady.value ? identity.user.value?.name ?? "게스트" : "게스트",
);
const displayEmail = computed(() =>
  isClientReady.value ? identity.user.value?.email ?? "" : "",
);

onMounted(() => {
  isClientReady.value = true;
});

function isActive(link: (typeof links)[number]) {
  return link.exact ? route.path === link.to : route.path.startsWith(link.to);
}

async function signOut() {
  await identity.signOut();
  await navigateTo(consumerRoutes.home);
}
</script>

<template>
  <aside class="account-navigation" aria-label="계정 메뉴">
    <div>
      <small>Guest account</small>
      <strong>{{ displayName }}</strong>
      <span>{{ displayEmail }}</span>
    </div>
    <nav>
      <NuxtLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        :aria-current="isActive(link) ? 'page' : undefined"
      >{{ link.label }}</NuxtLink>
    </nav>
    <button v-if="identity.canChangePassword" type="button" aria-haspopup="dialog" @click="passwordOpen = true">비밀번호 변경</button>
    <button type="button" @click="signOut">로그아웃</button>
  </aside>
  <ChangePasswordDialog v-if="passwordOpen" @close="passwordOpen = false" />
</template>

<style scoped>
.account-navigation { position: sticky; top: 96px; display: grid; gap: 20px; align-self: start; padding: 22px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.account-navigation > div { display: grid; gap: 4px; padding-bottom: 17px; border-bottom: 1px solid var(--border-soft); }
.account-navigation small { color: var(--brand); font-size: 9px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
.account-navigation strong { margin-top: 4px; color: var(--ink); font-size: 16px; }
.account-navigation span { min-height: 1.2em; overflow: hidden; color: var(--muted); font-size: 11px; text-overflow: ellipsis; }
nav { display: grid; gap: 5px; }
nav a { padding: 10px 11px; border-radius: var(--radius-sm); color: var(--body); font-size: 13px; font-weight: 680; }
nav a:hover, nav a[aria-current="page"] { color: var(--brand-active); background: var(--brand-pale); }
button { padding: 10px; border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--muted); background: transparent; cursor: pointer; font: inherit; font-size: 12px; font-weight: 700; }
@media (max-width: 760px) { .account-navigation { position: static; } nav { grid-template-columns: repeat(3, 1fr); } nav a { text-align: center; } }
</style>
