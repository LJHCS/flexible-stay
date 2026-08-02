<script setup lang="ts">
import { ShieldCheck } from "@lucide/vue";

const route = useRoute();
const identity = useIdentity();

const pageTitle = computed(() => {
  if (route.path.startsWith("/ops/workspaces")) return "워크스페이스 관리";
  if (route.path.startsWith("/ops/users")) return "사용자 지원";
  if (route.path.startsWith("/ops/listing-reviews")) return "숙소 공개 심사";
  return "서비스 운영 현황";
});

const roleLabel = computed(() => {
  const labels = {
    SUPER_ADMIN: "최고 관리자",
    OPERATIONS: "운영 담당자",
    SUPPORT: "고객 지원",
    REVIEWER: "심사 담당자",
  } as const;
  const role = identity.opsAccess.value?.role;
  return role ? labels[role] : "권한 확인 중";
});
</script>

<template>
  <header class="ops-header">
    <div>
      <p>Flexible Stay 내부 운영</p>
      <strong>{{ pageTitle }}</strong>
    </div>
    <div class="ops-profile">
      <ShieldCheck :size="18" aria-hidden="true" />
      <span>
        <strong>{{ identity.user.value?.name ?? "운영 담당자" }}</strong>
        <small>{{ roleLabel }}</small>
      </span>
    </div>
  </header>
</template>

<style scoped>
.ops-header {
  display: flex;
  min-height: 72px;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 30px;
  border-bottom: 1px solid #dce5e2;
  background: rgba(255, 255, 255, .94);
}
.ops-header > div:first-child { display: grid; gap: 2px; }
p { margin: 0; color: #7a8b85; font-size: 11px; }
.ops-header > div:first-child > strong { color: #1b2c27; font-size: 17px; }
.ops-profile { display: flex; align-items: center; gap: 9px; color: #277a67; }
.ops-profile span { display: grid; gap: 1px; }
.ops-profile strong { color: #273a34; font-size: 12px; }
.ops-profile small { color: #83918d; font-size: 10px; }
@media (max-width: 600px) { .ops-header { padding: 13px 18px; } }
</style>
