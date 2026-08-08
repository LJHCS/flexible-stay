import assert from "node:assert/strict";
import test from "node:test";

import { normalizeDashboardOverview } from "../app/adapters/operator/api-dashboard-adapter.ts";

const ok = (data) => ({ status: "ok", data });

function apiResponse() {
  return {
    building_id: null,
    as_of: "2026-08-07",
    timezone: "mixed",
    snapshot_at: "2026-08-07T09:30:00+09:00",
    generated_at: "2026-08-07T09:30:01+09:00",
    data_version: "dashboard-v1",
    sections: {
      alerts: ok([
        {
          id: "conflict-1",
          kind: "conflict",
          label: "일정 충돌",
          detail: "확인이 필요합니다.",
          count: 1,
          severity: "critical",
          due_at: null,
          drilldown: {
            path: "",
            query: { view: "calendar", conflict: true },
          },
        },
      ]),
      today_tasks: ok([
        {
          id: "arrival-1",
          kind: "arrival",
          label: "오늘 입주",
          detail: "입주 준비",
          count: 2,
          severity: "info",
          due_at: "2026-08-07",
          drilldown: { path: "", query: { arrival_date: "2026-08-07" } },
        },
      ]),
      metrics: ok([
        {
          key: "today_moves",
          label: "오늘 이동",
          value: 3,
          unit: "count",
          suffix: null,
          numerator: null,
          denominator: null,
          detail: "입주 2건 · 퇴실 1건",
          as_of: "2026-08-07",
          drilldown: { path: "", query: { activity_date: "2026-08-07" } },
        },
      ]),
      confirmed_inventory: ok([
        {
          date: "2026-08-07",
          sale_restricted: 1,
          confirmed_occupied: 2,
          active_holds: 3,
          available: 4,
          conflict_count: 1,
          total_inventory_rooms: 10,
        },
      ]),
      activity: ok([
        { date: "2026-08-07", move_ins: 2, move_outs: 1 },
      ]),
      room_state_summary: ok([
        {
          key: "available",
          label: "판매 가능",
          count: 4,
          tone: "available",
          drilldown: { path: "", query: { status: "available" } },
        },
      ]),
    },
  };
}

test("snake_case dashboard responses are normalized to the view contract", () => {
  const overview = normalizeDashboardOverview(apiResponse(), "my workspace");

  assert.equal(overview.buildingId, null);
  assert.equal(overview.asOf, "2026-08-07");
  assert.equal(overview.snapshotAt, "2026-08-07T09:30:00+09:00");
  assert.deepEqual(overview.sections.confirmedInventory.data[0], {
    date: "2026-08-07",
    saleRestricted: 1,
    confirmedOccupied: 2,
    activeHolds: 3,
    available: 4,
    conflictCount: 1,
    totalInventoryRooms: 10,
  });
  assert.deepEqual(overview.sections.activity.data[0], {
    date: "2026-08-07",
    moveIns: 2,
    moveOuts: 1,
  });
  assert.equal(
    overview.sections.metrics.data[0].drilldown.path,
    "/app/w/my%20workspace/reservations",
  );
  assert.equal(overview.sections.metrics.data[0].suffix, undefined);
  assert.equal(overview.sections.metrics.data[0].numerator, undefined);
  assert.equal(overview.sections.alerts.data[0].dueAt, undefined);
  assert.equal(overview.sections.todayTasks.data[0].dueAt, "2026-08-07");
});

test("API drilldowns are rewritten with the active workspace slug", () => {
  const overview = normalizeDashboardOverview(apiResponse(), "workspace-a");

  assert.equal(
    overview.sections.alerts.data[0].drilldown.path,
    "/app/w/workspace-a/rooms",
  );
  assert.deepEqual(overview.sections.alerts.data[0].drilldown.query, {
    view: "calendar",
    conflict: "true",
  });
  assert.equal(
    overview.sections.todayTasks.data[0].drilldown.path,
    "/app/w/workspace-a/reservations",
  );
  assert.equal(
    overview.sections.roomStateSummary.data[0].drilldown.path,
    "/app/w/workspace-a/rooms",
  );
});

test("section errors retain their server error code and message", () => {
  const response = apiResponse();
  response.sections.alerts = {
    status: "error",
    error_code: "ALERT_QUERY_FAILED",
    message: "긴급 조치를 불러오지 못했습니다.",
  };

  const overview = normalizeDashboardOverview(response, "workspace-a");

  assert.deepEqual(overview.sections.alerts, {
    status: "error",
    errorCode: "ALERT_QUERY_FAILED",
    message: "긴급 조치를 불러오지 못했습니다.",
  });
});
