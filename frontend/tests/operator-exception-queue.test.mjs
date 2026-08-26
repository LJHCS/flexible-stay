import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { normalizeExceptionTask } from "../app/adapters/operator/api-exception-adapter.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("snake_case exception responses normalize without dropping queue context", () => {
  const normalized = normalizeExceptionTask({
    id: "exception-1",
    organization_id: "organization-1",
    building_id: "building-1",
    reservation_id: "reservation-1",
    target_type: "cleaning_task",
    target_id: "cleaning-1",
    exception_type: "CLEANING_DELAYED",
    severity: "P0",
    status: "OPEN",
    title: "청소 지연",
    description: "체크인 전 청소가 끝나지 않았습니다.",
    sla_due_at: "2026-08-09T02:00:00Z",
    automated_actions: [{ action: "cleaning_task_created" }],
    action_payload: { cleaning_task_id: "cleaning-1", room_id: "room-1" },
    resolved_at: null,
    resolved_by: null,
    resolution_note: null,
    created_at: "2026-08-09T00:00:00Z",
    updated_at: "2026-08-09T01:00:00Z",
  });

  assert.equal(normalized.exceptionType, "CLEANING_DELAYED");
  assert.equal(normalized.slaDueAt, "2026-08-09T02:00:00Z");
  assert.equal(normalized.actionPayload.room_id, "room-1");
  assert.deepEqual(normalized.automatedActions, [
    { action: "cleaning_task_created" },
  ]);
});

test("exception adapter follows the backend list, refresh, and resolve contract", () => {
  const contract = source("app/adapters/operator/exception-adapter.ts");
  const api = source("app/adapters/operator/api-exception-adapter.ts");

  for (const method of ["listOpen", "refresh", "resolve"]) {
    assert.match(contract, new RegExp(`\\b${method}\\(`));
  }
  for (const field of [
    "exceptionType",
    "severity",
    "slaDueAt",
    "automatedActions",
    "actionPayload",
    "resolutionNote",
  ]) {
    assert.match(contract, new RegExp(`\\b${field}\\b`));
  }

  assert.match(api, /\/admin\/organizations\/\$\{organizationId\}\/exceptions`/);
  assert.match(api, /refresh: String\(options\.refresh \?\? false\)/);
  assert.match(api, /\/exceptions\/refresh`[\s\S]*?method: "POST"/);
  assert.match(api, /encodeURIComponent\(exceptionId\)\}\/resolve`/);
  assert.match(api, /body: \{ resolution_note: resolutionNote\?\.trim\(\) \|\| null \}/);
  assert.doesNotMatch(api, /mockException|catch[\s\S]*?mock/i);
});

test("API mode injects only the API exception adapter", () => {
  const plugin = source("app/plugins/02.data-adapters.client.ts");

  assert.match(plugin, /exceptionAdapter:[\s\S]*?dataMode === "api"/);
  assert.match(plugin, /new ApiExceptionAdapter\([\s\S]*?resolveOrganizationId/);
  assert.match(plugin, /: mockExceptionAdapter/);
});

test("operator exception screen exposes queue states, SLA, refresh, and resolution", () => {
  const view = source(
    "app/features/operator/exceptions/components/ExceptionQueueView.vue",
  );

  assert.match(view, /\$exceptionAdapter\.refresh\(workspaceSlug\.value\)/);
  assert.match(view, /\$exceptionAdapter\.listOpen\(workspaceSlug\.value,[\s\S]*?refresh: false/);
  assert.match(view, /\$exceptionAdapter\.resolve\(workspaceSlug\.value, taskId, note\)/);
  assert.match(view, /loadState === 'loading'/);
  assert.match(view, /loadState === 'error'/);
  assert.match(view, /!tasks\.length/);
  assert.match(view, /SLA 지연/);
  assert.match(view, /selectedSeverity/);
  assert.match(view, /selectedType/);
  assert.match(view, /v-model="resolutionNote"/);
  assert.match(view, /원인 업무를 변경하지 않습니다/);
});

test("exception queue links into available reservation and room detail screens", () => {
  const view = source(
    "app/features/operator/exceptions/components/ExceptionQueueView.vue",
  );
  const routes = source("app/routes/operator-routes.ts");
  const sidebar = source("app/components/operator/OperatorSidebar.vue");
  const page = source("app/pages/app/w/[workspaceSlug]/exceptions/index.vue");

  assert.match(view, /operatorRoutes\.reservation\(workspaceSlug\.value, reservationId\)/);
  assert.match(view, /operatorRoutes\.room\(workspaceSlug\.value, roomId\)/);
  assert.match(view, /operatorRoutes\.building\(workspaceSlug\.value, task\.buildingId\)/);
  assert.match(routes, /exceptions: \(slug: string\).*\/exceptions/);
  assert.match(sidebar, /operatorRoutes\.exceptions\(slug\.value\)/);
  assert.match(sidebar, /label: "예외·할 일"/);
  assert.match(page, /ExceptionQueueView/);
});

test("mock queue represents financial and field-operation exception types", () => {
  const mock = source("app/adapters/operator/mock-exception-adapter.ts");

  for (const type of [
    "HOLD_EXPIRING_SOON",
    "PAYMENT_OVERDUE",
    "CLEANING_DELAYED",
    "MAINTENANCE_DELAYED",
  ]) {
    assert.match(mock, new RegExp(`exceptionType: "${type}"`));
  }
  assert.match(mock, /task\.status = "RESOLVED"/);
  assert.match(mock, /task\.resolutionNote = resolutionNote\?\.trim\(\) \|\| null/);
});
