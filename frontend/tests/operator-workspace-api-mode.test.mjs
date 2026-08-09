import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("workspace settings use identity data and do not fake API persistence", () => {
  const settings = source(
    "app/features/operator/workspace/components/WorkspaceSettingsView.vue",
  );

  assert.match(settings, /config\.public\.authMode/);
  assert.match(settings, /identity\.workspaceMemberships/);
  assert.match(settings, /API · 읽기 전용/);
  assert.match(settings, /워크스페이스 수정과 사업자·연락처 저장 API는 아직 없습니다/);
  assert.match(settings, /if \(isApiMode\.value\) return/);
});

test("API mode hides unsupported notification, member and billing mocks", () => {
  const notifications = source(
    "app/features/operator/workspace/components/NotificationSettingsView.vue",
  );
  const members = source(
    "app/features/operator/members/components/MembersView.vue",
  );
  const billing = source(
    "app/features/operator/billing/components/BillingView.vue",
  );

  assert.match(notifications, /v-if="!isApiMode" class="preference-card"/);
  assert.match(notifications, /알림 설정 API가 아직 없습니다/);
  assert.match(members, /const visibleMembers = computed/);
  assert.match(members, /현재 로그인한 멤버만 표시합니다/);
  assert.match(members, /inviteOpen && !isApiMode/);
  assert.match(billing, /v-if="isApiMode" class="unsupported-card"/);
  assert.match(billing, /숙소 매출·수납과는 별개/);
});

test("API onboarding never pretends to create a workspace", () => {
  const onboarding = source(
    "app/features/operator/workspace/components/OperatorOnboardingView.vue",
  );

  assert.match(onboarding, /config\.public\.authMode/);
  assert.match(onboarding, /if \(isApiMode\.value\) return/);
  assert.match(onboarding, /워크스페이스 생성 API가 아직 없습니다/);
  assert.match(onboarding, /v-else-if="submitted"/);
});
