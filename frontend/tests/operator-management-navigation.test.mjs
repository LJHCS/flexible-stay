import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as Vue from "vue";
import { compileScript, parse } from "vue/compiler-sfc";
import ts from "typescript";
import { operatorRoutes } from "../app/routes/operator-routes.ts";
import * as navigation from "../app/routes/operator-management-navigation.ts";

test("room and property details select properties; product and review details select products", () => {
  for (const path of [operatorRoutes.buildings("team"), operatorRoutes.building("team", "b1"), operatorRoutes.rooms("team"), operatorRoutes.room("team", "r1")]) {
    assert.equal(navigation.managementSection(path, "team"), "properties");
  }
  for (const path of [operatorRoutes.roomTypes("team"), operatorRoutes.roomType("team", "t1"), operatorRoutes.roomTypeNew("team"), operatorRoutes.listings("team"), operatorRoutes.listingSubmit("team")]) {
    assert.equal(navigation.managementSection(path, "team"), "products");
  }
  assert.equal(navigation.managementTab(operatorRoutes.roomType("team", "t1"), "team"), "roomTypes");
  assert.equal(navigation.managementTab(operatorRoutes.listingSubmit("team"), "team"), "listings");
  assert.equal(navigation.managementSection(operatorRoutes.rateInventory("team"), "team"), "rates");
  assert.equal(navigation.managementSection(operatorRoutes.operationPolicies("team"), "team"), "policies");
});

test("active management groups do not match another workspace or a similar path prefix", () => {
  for (const path of [operatorRoutes.rooms("other"), `${operatorRoutes.rooms("team")}-archive`, operatorRoutes.reservations("team")]) {
    assert.equal(navigation.managementSection(path, "team"), null);
  }
});

test("switching grouped screens translates the property query without losing the selected id", () => {
  const id = navigation.managementBuildingId({ buildingId: "branch/a" }, { building_id: "old" }, "global");
  assert.equal(id, "branch/a");
  assert.deepEqual(navigation.managementDestination("team a", "rooms", id), {
    path: "/app/w/team%20a/rooms", query: { building_id: "branch/a" },
  });
  for (const tab of ["buildings", "roomTypes", "listings"]) {
    const target = navigation.managementDestination("team", tab, id);
    assert.deepEqual(target.query, { buildingId: id });
    assert.equal(navigation.managementBuildingId({}, target.query), id);
  }
  assert.equal(navigation.managementBuildingId({}, { building_id: ["b2", "ignored"] }), "b2");
  assert.equal(navigation.managementBuildingId({}, {}, "b3"), "b3");
  assert.deepEqual(navigation.managementDestination("team", "rooms", "all").query, {});
});

// Execute the real setup code so counts and submission choices cannot silently ignore the branch link.
function setupListing(file, query, listings) {
  const source = readFileSync(new URL(`../app/features/operator/listings/components/${file}.vue`, import.meta.url), "utf8");
  const script = compileScript(parse(source).descriptor, { id: file });
  const code = ts.transpileModule(script.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText.replaceAll("import.meta.client", "true");
  const route = Vue.reactive({ params: { workspaceSlug: "team" }, query });
  const scope = Vue.effectScope();
  const exports = {};
  const useOperatorWorkspaceRoute = () => ({ workspaceSlug: Vue.computed(() => route.params.workspaceSlug) });
  const imports = (name) => {
    if (name === "vue") return Vue;
    if (name.endsWith("useOperatorWorkspaceRoute")) return { useOperatorWorkspaceRoute };
    if (name === "~/routes/operator-routes") return { operatorRoutes };
    if (name === "~/routes/operator-management-navigation") return navigation;
    throw new Error(`Unexpected import: ${name}`);
  };
  new Function("require", "exports", "useRoute", "useNuxtApp", "ref", "computed", "watch", "onMounted", code)(
    imports, exports, () => route, () => ({ $listingAdapter: { listListings: async () => listings } }),
    Vue.ref, Vue.computed, Vue.watch, () => {},
  );
  return { route, state: scope.run(() => exports.default.setup({}, { expose() {} })), cleanup: () => scope.stop() };
}

const listingRows = [
  { id: "a-ready", buildingId: "a", status: "READY", checks: [{ completed: true }] },
  { id: "a-approved", buildingId: "a", status: "APPROVED", checks: [] },
  { id: "b-review", buildingId: "b", status: "IN_REVIEW", checks: [{ completed: true }] },
];

test("publication counts and review entry retain the branch selected on the product screen", async (t) => {
  const view = setupListing("ListingManagementView", { buildingId: "a" }, listingRows);
  t.after(view.cleanup);
  await view.state.loadListings();
  assert.deepEqual(view.state.visibleListings.value.map((row) => row.id), ["a-ready", "a-approved"]);
  assert.equal(view.state.approvedCount.value, 1);
  assert.equal(view.state.reviewingCount.value, 0);
  assert.deepEqual(view.state.submitDestination.value.query, { buildingId: "a" });
  view.route.query = { buildingId: "b" };
  assert.deepEqual(view.state.visibleListings.value.map((row) => row.id), ["b-review"]);
  assert.equal(view.state.approvedCount.value, 0);
  assert.equal(view.state.reviewingCount.value, 1);
});

test("review submission only offers eligible products from the linked branch", async (t) => {
  const view = setupListing("ListingSubmitView", { buildingId: "a" }, listingRows);
  t.after(view.cleanup);
  await view.state.loadListings();
  assert.deepEqual(view.state.eligibleListings.value.map((row) => row.id), ["a-ready"]);
  assert.equal(view.state.listingId.value, "a-ready");
  assert.deepEqual(view.state.listDestination.value.query, { buildingId: "a" });
  view.state.listingId.value = "b-review";
  view.state.acknowledged.value = true;
  assert.equal(view.state.canSubmit.value, false);
});
