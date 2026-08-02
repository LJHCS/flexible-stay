import assert from "node:assert/strict";
import test from "node:test";

import { consumerRoutes } from "../app/routes/consumer-routes.ts";
import { operatorRoutes } from "../app/routes/operator-routes.ts";
import { opsRoutes } from "../app/routes/ops-routes.ts";

test("portal route factories keep URLs in separate namespaces", () => {
  assert.equal(consumerRoutes.account, "/account");
  assert.equal(operatorRoutes.dashboard("my home"), "/app/w/my%20home/dashboard");
  assert.equal(operatorRoutes.reservation("demo", "r/1"), "/app/w/demo/reservations/r%2F1");
  assert.equal(operatorRoutes.building("demo", "b/1"), "/app/w/demo/buildings/b%2F1");
  assert.equal(operatorRoutes.room("demo", "room/1"), "/app/w/demo/rooms/room%2F1");
  assert.equal(operatorRoutes.listingSubmit("demo"), "/app/w/demo/listings/submit");
  assert.equal(opsRoutes.workspace("workspace/1"), "/ops/workspaces/workspace%2F1");
});

test("operator workspace switching never falls back to a global role route", () => {
  assert.match(operatorRoutes.dashboard("personal-home"), /^\/app\/w\/personal-home\//);
  assert.match(operatorRoutes.dashboard("company-a"), /^\/app\/w\/company-a\//);
  assert.notEqual(
    operatorRoutes.dashboard("personal-home"),
    operatorRoutes.dashboard("company-a"),
  );
});
