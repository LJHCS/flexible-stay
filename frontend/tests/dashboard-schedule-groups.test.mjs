import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDashboardScheduleGroups,
  getScheduleCountLabel,
} from "../app/features/operator/dashboard/schedule-groups.ts";

const asOf = "2026-10-27";
const workspaceSlug = "jinsung-stay";
const rooms = [
  { id: "room-a1", buildingId: "building-a", roomNumber: "101" },
  { id: "room-a2", buildingId: "building-a", roomNumber: "102호" },
  { id: "room-b1", buildingId: "building-b", roomNumber: "201" },
];
const reservation = (id, patch = {}) => ({
  id,
  workspaceSlug,
  roomId: "room-a1",
  checkIn: asOf,
  checkOut: "2026-11-27",
  status: "CONFIRMED",
  ...patch,
});
const build = (reservations, options = {}) => buildDashboardScheduleGroups({
  workspaceSlug,
  asOf,
  rooms,
  reservations,
  ...options,
});

test("today groups use reservation dates and operational statuses without inventing planned times", () => {
  const [arrival, departure, cleaning] = build([
    reservation("arriving"),
    reservation("arrived", { roomId: "room-a2", status: "CHECKED_IN", checkedInAt: "2026-10-27T05:15:00Z" }),
    reservation("departing", { roomId: "room-b1", checkIn: "2026-09-27", checkOut: asOf, status: "CHECKED_IN" }),
    reservation("departed", { checkIn: "2026-09-27", checkOut: asOf, status: "CHECKED_OUT" }),
    reservation("tomorrow", { checkIn: "2026-10-28" }),
    ...["REQUESTED", "CANCELLED", "REJECTED", "EXPIRED", "NO_SHOW"].map((status) => reservation(status, { status })),
  ]);

  assert.equal(arrival.count, 2);
  assert.equal(departure.count, 2);
  assert.equal(arrival.rows.find((row) => row.id === "arrived").statusLabel, "완료");
  assert.equal(departure.rows.find((row) => row.id === "departed").statusLabel, "완료");
  assert.ok([...arrival.rows, ...departure.rows].every((row) => row.timeLabel === "미정"));
  assert.equal(cleaning.count, null);
  assert.equal(cleaning.unavailable, true);
  assert.deepEqual(cleaning.rows, []);
});

test("room joins enforce building and workspace scope before counting or limiting rows", () => {
  const [arrival] = build([
    reservation("one"),
    reservation("two", { roomId: "room-a2" }),
    reservation("other-building", { roomId: "room-b1" }),
    reservation("other-workspace", { workspaceSlug: "other-workspace" }),
    reservation("unknown-room", { roomId: "unmatched-room" }),
  ], { buildingId: "building-a", previewLimit: 1 });

  assert.equal(arrival.count, 2);
  assert.equal(arrival.rows.length, 1);
  assert.equal(arrival.rows[0].roomLabel, "101호");
  assert.equal(arrival.unresolvedCount, 0);
  assert.equal(arrival.rows[0].to, "/app/w/jinsung-stay/reservations/one");
});

test("unmatched rooms are never guessed from ids or added to known counts", () => {
  const [arrival] = build([
    reservation("known", { roomId: "room-a2" }),
    reservation("orphan", { roomId: "private-internal-id" }),
  ]);
  assert.equal(arrival.count, 1);
  assert.equal(arrival.unresolvedCount, 1);
  assert.equal(arrival.rows[0].roomLabel, "102호");
  assert.ok(!JSON.stringify(arrival.rows).includes("private-internal-id"));
});

test("successful empty, loading, failed and unavailable groups have distinct counts", () => {
  const groups = build([]);
  assert.equal(getScheduleCountLabel(groups[0], "ready"), "0");
  assert.equal(getScheduleCountLabel(groups[0], "loading"), "—");
  assert.equal(getScheduleCountLabel(groups[0], "error"), "—");
  assert.equal(getScheduleCountLabel(groups[2], "ready"), "—");
});

test("invalid calendar dates stay unavailable instead of reporting zero schedules", () => {
  for (const invalidDate of ["", "2026-02-30", "2026-10-27T00:00:00Z", "invalid"]) {
    const [arrival, departure] = build([reservation("one")], { asOf: invalidDate });
    assert.equal(arrival.count, null);
    assert.equal(departure.count, null);
    assert.equal(arrival.unavailable, true);
  }
});

test("completed reservations remain in the relevant day and detail routes are encoded", () => {
  const [arrival, departure] = build([
    reservation("reservation/with space", { status: "CHECKED_OUT", checkOut: asOf }),
  ]);
  assert.equal(arrival.count, 1);
  assert.equal(departure.count, 1);
  assert.equal(arrival.rows[0].to, "/app/w/jinsung-stay/reservations/reservation%2Fwith%20space");
});

test("preview limits and numeric room ordering keep the full count intact", () => {
  const [arrival] = build([
    reservation("ten", { roomId: "room-10" }),
    reservation("two", { roomId: "room-2" }),
    reservation("one", { roomId: "room-1" }),
    reservation("three", { roomId: "room-3" }),
  ], {
    rooms: [1, 2, 3, 10].map((number) => ({ id: `room-${number}`, buildingId: "a", roomNumber: String(number) })),
    previewLimit: Number.NaN,
  });
  assert.equal(arrival.count, 4);
  assert.deepEqual(arrival.rows.map((row) => row.roomLabel), ["1호", "2호", "3호"]);
});

test("server cleaning tasks respect date, branch, task status and detail links", () => {
  const task = { id:"test", category:"청소", dueDate:asOf, room:"101", buildingId:"building-a", status:"done", title:"퇴실 청소" };
  const cleaning = build([], { buildingId:"building-a", tasks:[
    task, {...task, id:"other", buildingId:"building-b"}, {...task, dueDate:"2026-10-26"}, {...task, category:"수리"},
  ] })[2];
  assert.equal(cleaning.count, 1);
  assert.equal(cleaning.rows[0].statusTone, "complete");
  assert.match(cleaning.rows[0].to, /exceptions\?task_id=test/);
  assert.equal(build([], {tasks:[]})[2].count, 0);
  assert.equal(build([], {tasks:null})[2].count, null);
});

test("monthly report uses Seoul dates, excludes deposits from profit and stops at the report day", async () => {
  const {monthlyReport} = await import("../app/features/operator/dashboard/cash-flow.ts");
  const rows = monthlyReport([
    {kind:"rent", amount:120, deposit:20, payments:[{at:"2026-12-31T16:00:00Z", amount:120}]},
    {kind:"rent", amount:90, payments:[{at:"2027-01-08T01:00:00Z", amount:90}]}
  ], [{status:"paid", amount:30, paidAt:"2027-01-02T00:00:00Z"}], "2027-01-04");
  assert.equal(rows.length, 6);
  assert.equal(rows[0].profit, 70);
  assert.equal(rows[0].deposit, 20);
  assert.equal(rows[1].month, "2026-12");
  assert.equal(rows[1].received, 0);
});
