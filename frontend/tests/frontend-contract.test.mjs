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
    "app/pages/admin/rooms/index.vue",
    "app/pages/admin/reservations.vue",
    "app/pages/admin/reservations/new.vue",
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

test("the admin shell exposes the operating IA through an accessible mobile drawer", () => {
  const sidebar = readFileSync(
    join(root, "app", "components", "AdminSidebar.vue"),
    "utf8",
  );
  const layout = readFileSync(
    join(root, "app", "layouts", "admin.vue"),
    "utf8",
  );

  for (const label of [
    "운영 홈",
    "예약 관리",
    "객실 운영",
    "숙소 설정",
    "지점 관리",
    "객실 타입",
  ]) {
    assert.match(sidebar, new RegExp(label));
  }

  assert.match(sidebar, /to:\s*["']\/admin\/rooms\?view=status["']/);
  assert.match(sidebar, /activePath:\s*["']\/admin\/rooms["']/);
  assert.match(sidebar, /aria-controls="admin-navigation-drawer"/);
  assert.match(sidebar, /:aria-expanded="isMobileOpen"/);
  assert.match(sidebar, /event\.key === ["']Escape["']/);
  assert.match(sidebar, /route\.fullPath/);
  assert.match(sidebar, /class="drawer-overlay"/);
  assert.match(sidebar, /현재 건물/);
  assert.match(sidebar, /handleSignOut/);
  assert.doesNotMatch(layout, /admin-topbar/);
});

test("reservation routes validate dashboard drilldowns and calendar prefills", () => {
  const reservations = readFileSync(
    join(root, "app", "pages", "admin", "reservations.vue"),
    "utf8",
  );
  const createReservation = readFileSync(
    join(root, "app", "pages", "admin", "reservations", "new.vue"),
    "utf8",
  );

  for (const query of [
    "reservation_id",
    "activity_date",
    "arrival_date",
    "departure_date",
  ]) {
    assert.match(reservations, new RegExp(query));
  }
  assert.match(reservations, /isValidIsoDate/);
  assert.match(reservations, /visibleReservations\.length === 0/);
  assert.match(reservations, /\/admin\/reservations\/new/);
  assert.doesNotMatch(reservations, /결제 예정액/);

  for (const query of ["room_id", "check_in", "check_out"]) {
    assert.match(createReservation, new RegExp(query));
  }
  assert.match(createReservation, /form\.checkOut <= form\.checkIn/);
  assert.match(createReservation, /실제 예약은 생성되거나\s*저장되지 않습니다/);
});

test("room operations owns the calendar agenda and reuses its detail drawer", () => {
  const timeline = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "rooms",
      "RoomCalendar.vue",
    ),
    "utf8",
  );
  const monthCalendar = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "rooms",
      "RoomMonthCalendar.vue",
    ),
    "utf8",
  );
  const agenda = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "rooms",
      "RoomDateAgendaDialog.vue",
    ),
    "utf8",
  );
  const drawer = readFileSync(
    join(
      root,
      "app",
      "components",
      "admin",
      "rooms",
      "RoomDetailDrawer.vue",
    ),
    "utf8",
  );
  const rooms = readFileSync(
    join(root, "app", "pages", "admin", "rooms", "index.vue"),
    "utf8",
  );
  const dashboard = readFileSync(
    join(root, "app", "pages", "admin", "dashboard", "index.vue"),
    "utf8",
  );
  const dashboardMapper = readFileSync(
    join(
      root,
      "app",
      "pages",
      "admin",
      "dashboard",
      "dashboard-home.mapper.ts",
    ),
    "utf8",
  );

  assert.match(timeline, /selectDate:\s*\[value:\s*string\]/);
  assert.match(monthCalendar, /selectDate:\s*\[value:\s*string\]/);
  assert.match(monthCalendar, /emit\("selectDate", value\)/);
  assert.match(monthCalendar, /const weekCount = Math\.ceil/);
  assert.match(monthCalendar, /--outside-month-leading-width/);
  assert.match(monthCalendar, /calendar-event-layer::before/);
  assert.match(monthCalendar, /displayType:\s*"move-in"/);
  assert.match(monthCalendar, /displayType:\s*"move-out"/);
  assert.match(rooms, /v-if="calendarRange === 'month'"/);
  assert.match(rooms, /<RoomMonthCalendar/);
  assert.match(rooms, /<RoomDateAgendaDialog/);
  assert.match(agenda, /aria-modal="true"/);
  assert.match(agenda, /emit\("selectItem", entry\.item\)/);
  assert.match(
    rooms,
    /function openDateAgendaItem\([^)]*\)\s*\{\s*openCalendarItem\(item\);\s*\}/,
  );
  assert.match(rooms, /:stacked="isDateAgendaOpen"/);
  assert.match(rooms, /:detail-open="Boolean\(selectedRoom\)"/);
  assert.match(rooms, /query\.sellable/);
  assert.match(rooms, /isRoomSellableAtDate/);
  assert.match(dashboardMapper, /sellable:\s*["']true["']/);
  assert.match(agenda, /agenda-overlay--detail-open/);
  assert.match(
    agenda,
    /padding-right:\s*calc\(var\(--detail-drawer-width\) \+ 24px\)/,
  );
  assert.match(drawer, /drawer-overlay--stacked/);
  assert.match(drawer, /reservation_id/);
  assert.match(drawer, /calendarItem\.id\.replace/);
  assert.match(drawer, /pointer-events:\s*none/);
  assert.doesNotMatch(agenda, /<RoomDetailDrawer/);
  assert.doesNotMatch(drawer, /drawer-overlay--embedded/);
  assert.doesNotMatch(
    dashboard,
    /<(?:Dashboard|Room)(?:RoomBoard|StatusBoard|Calendar)/,
  );
});
