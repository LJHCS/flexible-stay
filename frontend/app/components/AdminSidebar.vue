<script setup lang="ts">
const route = useRoute();
const auth = useAuth();

const navigation = [
  { label: "대시보드", to: "/admin/dashboard", mark: "01" },
  { label: "지점 관리", to: "/admin/buildings", mark: "02" },
  {
    label: "객실 타입",
    to: "/admin/room-types/room-standard-seongsu",
    mark: "03",
  },
  { label: "예약 관리", to: "/admin/reservations", mark: "04" },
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
        <span class="nav-mark" aria-hidden="true">{{ item.mark }}</span>
        <span>{{ item.label }}</span>
      </NuxtLink>
    </nav>

    <div class="sidebar-account">
      <div class="account-avatar" aria-hidden="true">
        {{ auth.user.value?.name.slice(0, 1) ?? "관" }}
      </div>
      <div class="account-copy">
        <strong>{{ auth.user.value?.name ?? "운영 매니저" }}</strong>
        <span>{{ auth.user.value?.email ?? "데모 계정" }}</span>
      </div>
      <button type="button" class="signout-button" @click="handleSignOut">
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
  width: 248px;
  flex-direction: column;
  border-right: 1px solid #dce2df;
  background: #123f37;
  color: #fff;
}

.brand {
  padding: 28px 24px 24px;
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
  background: #f2c96d;
  color: #123f37;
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
  gap: 7px;
  padding: 22px 14px;
}

.admin-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 46px;
  padding: 0 14px;
  border-radius: 12px;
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
  color: #123f37;
}

.nav-mark {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border: 1px solid currentColor;
  border-radius: 8px;
  font-size: 9px;
  letter-spacing: 0.05em;
  opacity: 0.85;
}

.sidebar-account {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 8px 10px;
  margin-top: auto;
  padding: 20px;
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

  .nav-mark {
    display: none;
  }
}
</style>
