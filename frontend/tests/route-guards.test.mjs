import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  isSafeInternalRedirect,
  resolveSafeRedirect,
} from "../app/utils/safe-redirect.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("safe redirect accepts scoped internal URLs only", () => {
  assert.equal(isSafeInternalRedirect("/app/w/demo/dashboard", ["/app"]), true);
  assert.equal(isSafeInternalRedirect("/ops/dashboard", ["/app"]), false);
  assert.equal(isSafeInternalRedirect("//evil.example/path", ["/app"]), false);
  assert.equal(isSafeInternalRedirect("/app\\evil.example", ["/app"]), false);
  assert.equal(
    resolveSafeRedirect("https://evil.example", "/app", ["/app"]),
    "/app",
  );
});

test("each protected portal has its own capability guard", () => {
  const consumer = source("app/middleware/consumer-auth.ts");
  const operator = source("app/middleware/operator-auth.ts");
  const workspace = source("app/middleware/workspace-context.ts");
  const ops = source("app/middleware/ops-auth.ts");

  assert.match(consumer, /signedInFor\("consumer"\)/);
  assert.match(operator, /signedInFor\("operator"\)/);
  assert.match(ops, /signedInFor\("ops"\)/);
  assert.match(consumer, /consumerRoutes\.login/);
  assert.match(operator, /workspaceMemberships\.value\.length/);
  assert.match(operator, /operatorRoutes\.onboarding/);
  assert.match(operator, /to\.path !== operatorRoutes\.onboarding/);
  assert.match(workspace, /selectWorkspace\(slug\)/);
  assert.match(ops, /opsAccess\.value\?\.active/);
  assert.match(ops, /opsRoutes\.login/);
});
