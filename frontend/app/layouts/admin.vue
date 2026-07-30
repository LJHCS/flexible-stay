<script setup lang="ts">
const route = useRoute();
const auth = useAuth();
const isDashboard = computed(() => route.path === "/admin/dashboard");
const hasMounted = ref(false);
const accountName = computed(() =>
  hasMounted.value ? (auth.user.value?.name ?? "운영 매니저") : "운영 매니저",
);

onMounted(() => {
  hasMounted.value = true;
});

const pageTitle = computed(() => {
  if (route.path.includes("/room-types/")) return "객실 타입 편집";
  if (route.path.includes("/buildings")) return "지점 관리";
  if (route.path.includes("/reservations")) return "예약 관리";
  return "운영 대시보드";
});

const today = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
}).format(new Date());

const handleSignOut = async () => {
  await auth.signOut();
  await navigateTo("/login");
};
</script>

<template>
  <div class="admin-shell">
    <AdminSidebar />
    <div class="admin-workspace">
      <header v-if="!isDashboard" class="admin-topbar">
        <div>
          <span class="topbar-date">{{ today }}</span>
          <strong>{{ pageTitle }}</strong>
        </div>
        <div class="topbar-actions">
          <NuxtLink to="/" class="view-site">고객 화면 보기</NuxtLink>
          <span class="user-chip">{{ accountName }}</span>
          <button type="button" class="mobile-signout" @click="handleSignOut">
            로그아웃
          </button>
        </div>
      </header>
      <main
        class="admin-content"
        :class="{ 'admin-content--dashboard': isDashboard }"
      >
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  background: var(--admin-surface);
  color: var(--admin-ink);
}

.admin-workspace {
  min-width: 0;
  margin-left: 224px;
}

.admin-topbar {
  position: sticky;
  top: 0;
  z-index: 15;
  display: flex;
  min-height: 80px;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  padding: 0 30px;
  border-bottom: 1px solid #dde3e0;
  background: rgb(255 255 255 / 94%);
  backdrop-filter: blur(12px);
}

.admin-topbar > div:first-child {
  display: grid;
  gap: 4px;
}

.admin-topbar strong {
  font-size: 18px;
  letter-spacing: -0.03em;
}

.topbar-date {
  color: #84908c;
  font-size: 10px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.view-site,
.user-chip,
.mobile-signout {
  min-height: 34px;
  box-sizing: border-box;
  padding: 0 12px;
  border: 1px solid #d8dfdc;
  border-radius: 9px;
  background: #fff;
  color: #53605b;
  font-size: 11px;
  font-weight: 700;
}

.view-site {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
}

.view-site:hover {
  border-color: #176b5b;
  color: #176b5b;
}

.user-chip {
  display: inline-flex;
  align-items: center;
  border-color: #e2eee9;
  background: #eef6f3;
  color: #176b5b;
}

.mobile-signout {
  display: none;
  cursor: pointer;
}

.admin-content {
  padding: 30px;
}

.admin-content--dashboard {
  padding: 30px 32px 48px;
}

@media (max-width: 900px) {
  .admin-workspace {
    margin-left: 0;
  }

  .admin-topbar {
    top: 58px;
    min-height: 66px;
    padding: 0 18px;
  }

  .admin-content {
    padding: 24px 18px;
  }

  .admin-content--dashboard {
    padding: 24px 18px 40px;
  }

  .mobile-signout {
    display: inline-flex;
    align-items: center;
  }
}

@media (max-width: 620px) {
  .topbar-date,
  .user-chip,
  .view-site {
    display: none;
  }

  .admin-topbar strong {
    font-size: 15px;
  }
}
</style>
