import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("operation policy lives under integrated management instead of the settings panel", async () => {
  const [sidebar, settings, policy, routes] = await Promise.all([
    read("../app/components/operator/OperatorSidebar.vue"),
    read("../app/components/operator/OperatorSettingsPanel.vue"),
    read("../app/features/operator/operations/components/OperationsPolicyView.vue"),
    read("../app/routes/operator-routes.ts"),
  ]);

  assert.match(sidebar, /통합 관리/);
  assert.match(sidebar, /운영 정책·자동화/);
  assert.match(sidebar, /operatorRoutes\.operationPolicies/);
  assert.match(routes, /operationPolicies:[\s\S]*?operations\/policies/);

  assert.doesNotMatch(settings, /id:\s*"operations"/);
  assert.doesNotMatch(settings, /id:\s*"automation"/);
  assert.match(settings, /관리자 계정/);
  assert.match(settings, /알림 설정/);

  assert.match(policy, /예약·입퇴실 기준/);
  assert.match(policy, /운영 자동화/);
  assert.match(policy, /현재는 프런트 UI 단계/);
});
