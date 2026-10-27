import assert from "node:assert/strict";
import test from "node:test";
import { getDashboardMetricValues } from "../app/features/operator/dashboard/metric-values.ts";

test("a failed section does not replace other current metrics with sample numbers", () => {
  const values = getDashboardMetricValues({
    sections: {
      todayTasks: { status: "error", errorCode: "FAILED", message: "failed" },
      metrics: { status: "ok", data: [{ key: "current_occupancy", value: 42.3 }] },
      alerts: { status: "ok", data: [] },
    },
  });
  assert.deepEqual(values, { arrivals: "—", departures: "—", occupancy: "42%", alerts: "0" });
});

test("known zero movements remain zero while missing occupancy and alerts remain unknown", () => {
  const values = getDashboardMetricValues({
    sections: {
      todayTasks: { status: "ok", data: [{ kind: "arrival", count: 0 }, { kind: "departure", count: 0 }] },
      metrics: { status: "ok", data: [] },
      alerts: { status: "loading" },
    },
  });
  assert.deepEqual(values, { arrivals: "0", departures: "0", occupancy: "—", alerts: "—" });
});
