import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as Vue from "vue";
import { compileScript, parse } from "vue/compiler-sfc";
import ts from "typescript";
import { operatorRoutes } from "../app/routes/operator-routes.ts";
import { getDashboardMetricValues } from "../app/features/operator/dashboard/metric-values.ts";
import { buildDashboardScheduleGroups } from "../app/features/operator/dashboard/schedule-groups.ts";
import { createDashboardPreview } from "../app/features/operator/dashboard/mocks/dashboard-preview.mock.ts";

const scripts = new Map();

// 실제 SFC의 setup을 실행해 비동기 데이터 전환을 검증합니다. DOM/브라우저 검증과는 별개입니다.
function setupView(file, { props = {}, route, adapters = {} } = {}) {
  if (!scripts.has(file)) {
    const source = readFileSync(
      new URL(`../app/features/operator/dashboard/components/${file}.vue`, import.meta.url),
      "utf8",
    );
    const script = compileScript(parse(source).descriptor, { id: `test-${file}` });
    scripts.set(file, ts.transpileModule(script.content, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText);
  }

  const currentRoute = Vue.reactive(route ?? {
    params: { workspaceSlug: "jinsung-stay" },
    query: {},
  });
  currentRoute.path ??= file === "DashboardView"
    ? operatorRoutes.dashboard(currentRoute.params.workspaceSlug)
    : operatorRoutes.analysis(currentRoute.params.workspaceSlug);
  const cleanups = [];
  const unmounts = [];
  let knownProperties = [];
  const scope = {
    selectedPropertyId: Vue.ref("all"),
    replaceProperties(properties) { knownProperties = properties; },
    selectProperty(id) {
      if (id === "all" || knownProperties.some((property) => property.id === id)) {
        scope.selectedPropertyId.value = id;
      }
    },
  };
  const router = { async replace(location) {
    if (location.path) currentRoute.path = location.path;
    currentRoute.query = location.query;
  } };
  const runtime = {
    ...Vue,
    onMounted() {},
    onBeforeUnmount(callback) { unmounts.push(callback); },
    useId: () => `test-${file}`,
    watch(...args) {
      const stop = Vue.watch(...args);
      cleanups.push(stop);
      return stop;
    },
  };
  const exports = {};
  const imports = (name) => {
    if (name === "vue") return runtime;
    if (name === "~/routes/operator-routes") return { operatorRoutes };
    if (name === "../metric-values") return { getDashboardMetricValues };
    if (name === "../schedule-groups") return { buildDashboardScheduleGroups };
    if (name === "../mocks/dashboard-preview.mock") return { createDashboardPreview };
    if (name.endsWith("useOperatorWorkspaceRoute")) {
      return { useOperatorWorkspaceRoute: () => ({
        workspaceSlug: Vue.computed(() => currentRoute.params.workspaceSlug),
      }) };
    }
    if (name.endsWith(".vue")) return { default: {} };
    if (name === "@lucide/vue") return {};
    throw new Error(`Unexpected test import: ${name}`);
  };
  new Function(
    "require", "exports", "useRoute", "useNuxtApp", "useOperatorPropertyScope", "computed", "useRouter",
    "ref", "watch", "onMounted", "onBeforeUnmount", "useRuntimeConfig", "usePropertyRegistration",
    scripts.get(file),
  )(imports, exports, () => currentRoute, () => adapters, () => scope, Vue.computed, () => router,
    runtime.ref, runtime.watch, runtime.onMounted, runtime.onBeforeUnmount,
    () => ({ public: { dataMode: "api" } }), () => ({ open() {} }));

  const state = exports.default.setup(Vue.reactive(props), { expose() {}, emit() {} });
  return {
    state,
    route: currentRoute,
    scope,
    cleanup() {
      cleanups.forEach((stop) => stop());
      unmounts.forEach((callback) => callback());
    },
  };
}

function overview(date, count = 1) {
  return {
    asOf: date,
    sections: {
      confirmedInventory: { status: "ok", data: [{
        date, saleRestricted: 0, confirmedOccupied: count, activeHolds: 0,
        available: 3 - count, conflictCount: 0, totalInventoryRooms: 3,
      }] },
      activity: { status: "ok", data: [{ date, moveIns: count, moveOuts: 0 }] },
    },
  };
}

async function flush() {
  await Promise.resolve();
  await Vue.nextTick();
  await Promise.resolve();
}

test("analysis loads and returns to the same building and reporting date", async (t) => {
  const calls = [];
  const view = setupView("AnalysisView", {
    route: { params: { workspaceSlug: "my workspace" }, query: {
      building_id: "building-a", as_of: "2026-10-27",
    } },
    adapters: {
      $operatorAdapter: { async listProperties() { return [{ id: "building-a", name: "강남" }]; } },
      $dashboardAdapter: { async getOverview(...args) {
        calls.push(args);
        return overview("2026-10-27");
      } },
    },
  });
  t.after(view.cleanup);
  await view.state.loadProperties();

  assert.deepEqual(calls, [["my workspace", { buildingId: "building-a", asOf: "2026-10-27" }]]);
  assert.equal(view.state.scopeLabel.value, "강남");
  assert.equal(view.state.activity.value.data[0].moveIns, 1);
  assert.deepEqual(view.state.homeLocation.value, {
    path: "/app/w/my%20workspace/dashboard",
    query: { building_id: "building-a", as_of: "2026-10-27" },
  });
  assert.equal(operatorRoutes.analysis("my workspace"), "/app/w/my%20workspace/analysis");
});

test("an old report cannot overwrite a newly selected reporting date", async (t) => {
  const pending = new Map();
  const view = setupView("AnalysisView", {
    route: { params: { workspaceSlug: "jinsung-stay" }, query: { as_of: "2026-10-27" } },
    adapters: {
      $operatorAdapter: { async listProperties() { return [{ id: "building-a", name: "강남" }]; } },
      $dashboardAdapter: { getOverview(_slug, options) {
        return new Promise((resolve) => pending.set(options.asOf, resolve));
      } },
    },
  });
  t.after(view.cleanup);
  const first = view.state.loadProperties();
  await flush();
  view.route.query.as_of = "2026-10-28";
  await flush();
  pending.get("2026-10-27")(overview("2026-10-27", 1));
  await first;
  assert.equal(view.state.inventory.value.status, "loading");
  pending.get("2026-10-28")(overview("2026-10-28", 2));
  await flush();
  assert.equal(view.state.reportAsOf.value, "2026-10-28");
  assert.equal(view.state.activity.value.data[0].moveIns, 2);
});

test("report request errors stay errors instead of becoming empty zero-valued charts", async (t) => {
  const view = setupView("AnalysisView", { adapters: {
    $operatorAdapter: { async listProperties() { return [{ id: "building-a", name: "강남" }]; } },
    $dashboardAdapter: { async getOverview() { throw new Error("조회 실패"); } },
  } });
  t.after(view.cleanup);
  await view.state.loadProperties();
  assert.equal(view.state.inventory.value.status, "error");
  assert.equal(view.state.activity.value.message, "조회 실패");
  assert.equal("data" in view.state.activity.value, false);
});

test("chart summaries distinguish missing data from measured zero", (t) => {
  for (const section of [
    { status: "loading" },
    { status: "error", errorCode: "FAILED", message: "조회 실패" },
    { status: "ok", data: [] },
  ]) {
    const moves = setupView("MoveActivityChart", { props: { section } });
    const inventory = setupView("ConfirmedInventoryChart", { props: { section } });
    t.after(moves.cleanup);
    t.after(inventory.cleanup);
    assert.equal(moves.state.totalMoveIns.value, null);
    assert.equal(moves.state.totalMoveOuts.value, null);
    assert.equal(inventory.state.averageOtb.value, null);
  }
  const emptyDay = overview("2026-10-27", 0);
  const moves = setupView("MoveActivityChart", { props: { section: emptyDay.sections.activity } });
  const inventory = setupView("ConfirmedInventoryChart", { props: { section: emptyDay.sections.confirmedInventory } });
  t.after(moves.cleanup);
  t.after(inventory.cleanup);
  assert.equal(moves.state.totalMoveIns.value, 0);
  assert.equal(inventory.state.averageOtb.value, 0);
});

test("chart drilldowns retain a selected building in a supported destination", (t) => {
  const report = overview("2026-10-27");
  const scoped = setupView("MoveActivityChart", {
    props: { section: report.sections.activity, buildingId: "building-a" },
  });
  const all = setupView("MoveActivityChart", { props: { section: report.sections.activity } });
  const inventory = setupView("ConfirmedInventoryChart", {
    props: { section: report.sections.confirmedInventory, buildingId: "building-a" },
  });
  [scoped, all, inventory].forEach((view) => t.after(view.cleanup));
  assert.deepEqual(scoped.state.activityLocation("2026-10-27", "arrival"), {
    path: "/app/w/jinsung-stay/rooms",
    query: { building_id: "building-a", view: "calendar", date: "2026-10-27" },
  });
  assert.deepEqual(all.state.activityLocation("2026-10-27", "departure"), {
    path: "/app/w/jinsung-stay/reservations", query: { departure_date: "2026-10-27" },
  });
  assert.deepEqual(inventory.state.scopedQuery({ date: "2026-10-27", view: "calendar" }), {
    date: "2026-10-27", view: "calendar", building_id: "building-a",
  });
  const occupied = inventory.state.compositionSegments.value.find((segment) => segment.key === "occupied");
  assert.deepEqual(inventory.state.scopedQuery(occupied.query), {
    date: "2026-10-27", view: "calendar", building_id: "building-a",
  });
});

test("all-properties selection clears an initial building query and can follow another URL selection", async (t) => {
  const calls = [];
  const view = setupView("AnalysisView", {
    route: { params: { workspaceSlug: "jinsung-stay" }, query: {
      building_id: "building-a", as_of: "2026-10-27",
    } },
    adapters: {
      $operatorAdapter: { async listProperties() {
        return [{ id: "building-a", name: "강남" }, { id: "building-b", name: "성수" }];
      } },
      $dashboardAdapter: { async getOverview(_slug, options) {
        calls.push(options);
        return overview("2026-10-27");
      } },
    },
  });
  t.after(view.cleanup);
  await view.state.loadProperties();
  assert.equal(view.scope.selectedPropertyId.value, "building-a");
  assert.equal(calls.length, 1);
  view.scope.selectProperty("all");
  await flush();
  assert.equal(view.state.selectedBuildingId.value, undefined);
  assert.equal(view.route.query.building_id, undefined);
  assert.equal(calls.at(-1).buildingId, undefined);
  assert.equal(view.state.scopeLabel.value, "전체 지점");
  assert.equal(view.state.homeLocation.value.query.building_id, undefined);
  assert.equal(view.route.query.as_of, "2026-10-27");
  view.route.query.building_id = "building-b";
  await flush();
  assert.equal(view.scope.selectedPropertyId.value, "building-b");
  assert.equal(calls.at(-1).buildingId, "building-b");
});

test("home can return from a building URL to all properties without losing its reporting date", async (t) => {
  const calls = [];
  const view = setupView("DashboardView", {
    route: { params: { workspaceSlug: "jinsung-stay" }, query: {
      building_id: "building-a", as_of: "2026-10-27",
    } },
    adapters: {
      $operatorAdapter: {
        async listProperties() { return [{ id: "building-a", name: "강남" }]; },
        async listReservations() { return []; },
        async listRooms() { return []; },
      },
      $dashboardAdapter: { async getOverview(_slug, options) {
        calls.push(options);
        return overview(options.asOf);
      } },
    },
  });
  t.after(view.cleanup);
  await view.state.loadProperties();
  assert.equal(view.scope.selectedPropertyId.value, "building-a");
  assert.equal(calls.length, 1);

  view.scope.selectProperty("all");
  await flush();
  assert.equal(view.state.selectedBuildingId.value, undefined);
  assert.equal(view.route.query.building_id, undefined);
  assert.equal(view.route.query.as_of, "2026-10-27");
  assert.deepEqual(calls.at(-1), { buildingId: undefined, asOf: "2026-10-27" });
  assert.equal(view.state.scopeLabel.value, "전체 지점");
  assert.deepEqual(view.state.reportRoute.value, {
    path: operatorRoutes.analysis("jinsung-stay"), query: { as_of: "2026-10-27" },
  });
  assert.deepEqual(view.state.calendarQuery.value, { view: "calendar", date: "2026-10-27" });
  assert.equal(view.state.dateLabel.value.includes("2026년 10월 27일"), true);
});
