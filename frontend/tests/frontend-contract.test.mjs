import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function walk(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

test("Nuxt-only frontend boundary is explicit", () => {
  const packageJson = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  );

  assert.equal(packageJson.dependencies.next, undefined);
  assert.match(packageJson.dependencies.nuxt, /^\^4\./);
  assert.equal(existsSync(join(root, "server")), false);
  assert.equal(existsSync(join(root, "app", "pages", "index.vue")), true);
});

test("the mock client never creates or persists a JWT", () => {
  const appSources = walk(join(root, "app"))
    .filter((path) => /\.(?:ts|vue)$/.test(path))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");

  assert.doesNotMatch(appSources, /\bjwt\.sign\s*\(/i);
  assert.doesNotMatch(appSources, /from\s+["'](?:jsonwebtoken|jose)["']/i);
  assert.doesNotMatch(appSources, /localStorage\.setItem\([^)]*(?:token|jwt)/i);
});

test("the MVP exposes the required public and admin routes", () => {
  const nuxtConfig = readFileSync(join(root, "nuxt.config.ts"), "utf8");
  const required = [
    "app/pages/stays/index.vue",
    "app/pages/login.vue",
    "app/pages/admin/dashboard/index.vue",
  ];

  assert.match(
    nuxtConfig,
    /pages:\s*{\s*pattern:\s*["']\*\*\/\*\.vue["']/,
    "the pages directory must only scan Vue route files",
  );

  for (const path of required) {
    assert.equal(existsSync(join(root, path)), true, `${path} is missing`);
  }
});

test("calendar agenda shifts into the remaining space while reusing the existing drawer", () => {
  const calendar = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "dashboard",
      "DashboardCalendar.vue",
    ),
    "utf8",
  );
  const agenda = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "dashboard",
      "DashboardDateAgendaDialog.vue",
    ),
    "utf8",
  );
  const drawer = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "dashboard",
      "DashboardRoomDrawer.vue",
    ),
    "utf8",
  );
  const dashboard = readFileSync(
    join(root, "app", "pages", "admin", "dashboard", "index.vue"),
    "utf8",
  );

  assert.match(calendar, /selectDate:\s*\[value:\s*string\]/);
  assert.match(calendar, /emit\("selectDate", value\)/);
  assert.match(dashboard, /<DashboardDateAgendaDialog/);
  assert.match(agenda, /aria-modal="true"/);
  assert.match(agenda, /emit\("selectItem", entry\.item\)/);
  assert.match(
    dashboard,
    /const openDateAgendaItem = \(item: DashboardCalendarItem\) => \{\s*openCalendarItem\(item\);\s*\}/,
  );
  assert.match(dashboard, /:stacked="isDateAgendaOpen"/);
  assert.match(dashboard, /:detail-open="Boolean\(selectedRoom\)"/);
  assert.match(agenda, /agenda-overlay--detail-open/);
  assert.match(
    agenda,
    /padding-right:\s*calc\(var\(--detail-drawer-width\) \+ 24px\)/,
  );
  assert.match(drawer, /drawer-overlay--stacked/);
  assert.match(drawer, /pointer-events:\s*none/);
  assert.doesNotMatch(agenda, /<DashboardRoomDrawer/);
  assert.doesNotMatch(drawer, /drawer-overlay--embedded/);
});
