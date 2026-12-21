import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("workspace settings use the workspace adapter for API persistence", () => {
  const settings = source(
    "app/features/operator/workspace/components/WorkspaceSettingsView.vue",
  );
  const adapter = source("app/adapters/operator/api-workspace-adapter.ts");
  const plugin = source("app/plugins/02.data-adapters.client.ts");

  assert.match(plugin, /workspaceAdapter:/);
  assert.match(settings, /\$workspaceAdapter\.getProfile\(/);
  assert.match(settings, /\$workspaceAdapter\.updateProfile\(/);
  assert.match(settings, /businessNumber:\s*form\.businessNumber/);
  assert.match(adapter, /\/workspace\/profile/);
  assert.match(adapter, /business_number:\s*input\.patch\.businessNumber/);
  assert.doesNotMatch(settings, /API · 읽기 전용/);
  assert.doesNotMatch(settings, /워크스페이스 수정과 사업자·연락처 저장 API는 아직 없습니다/);
});

test("notification, member and billing screens use workspace APIs in API mode", () => {
  const notifications = source(
    "app/features/operator/workspace/components/NotificationSettingsView.vue",
  );
  const members = source(
    "app/features/operator/members/components/MembersView.vue",
  );
  const billing = source(
    "app/features/operator/billing/components/BillingView.vue",
  );
  const adapter = source("app/adapters/operator/api-workspace-adapter.ts");

  assert.match(notifications, /\$workspaceAdapter\.getNotificationPreferences\(/);
  assert.match(notifications, /\$workspaceAdapter\.updateNotificationPreferences\(/);
  assert.match(members, /\$workspaceAdapter\.listMembers\(/);
  assert.match(members, /\$workspaceAdapter\.inviteMember\(/);
  assert.match(members, /inviteOpen/);
  assert.match(billing, /\$workspaceAdapter\.getBilling\(/);
  assert.match(adapter, /\/workspace\/notifications/);
  assert.match(adapter, /\/workspace\/members\/invitations/);
  assert.match(adapter, /\/workspace\/billing/);
  assert.doesNotMatch(notifications, /알림 설정 API가 아직 없습니다/);
  assert.doesNotMatch(members, /현재 로그인한 멤버만 표시합니다/);
  assert.doesNotMatch(billing, /서비스 구독 조회 API가 아직 없습니다/);
  assert.match(billing, /숙소 매출·수납과는 별개/);
});

test("API onboarding never pretends to create a workspace", () => {
  const onboarding = source(
    "app/features/operator/workspace/components/OperatorOnboardingView.vue",
  );

  assert.match(onboarding, /config\.public\.authMode/);
  assert.match(onboarding, /await api\.createFirstWorkspace/);
  assert.match(onboarding, /await identity\.refresh/);
  assert.match(onboarding, /selectWorkspace\(created.slug\)/);
  assert.doesNotMatch(onboarding, /워크스페이스 생성 API가 아직 없습니다/);
});

test("operator settings read and persist using the current workspace", () => {
  const panel = source("app/components/operator/OperatorSettingsPanel.vue");
  for (const method of ["getProfile", "updateProfile", "listMembers", "getBilling", "getNotificationPreferences", "updateNotificationPreferences"]) {
    assert.ok(panel.includes("await api." + method));
  }
  assert.doesNotMatch(panel, /admin@flexiblestay.kr|프런트 UI 시안/);
});
