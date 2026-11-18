import assert from "node:assert/strict";
import test from "node:test";
import {
  chargeBalance,
  chargePaid,
  chargeStatus,
  recordPreviewPayment,
} from "../app/features/operator/operations/types.ts";
import { matchesStayTab } from "../app/features/operator/operations/stay-list.ts";
import { createOperationsPreview } from "../app/features/operator/operations/mocks/operations-preview.ts";

test("partial receipts retain the remaining balance and reject overpayment without mutation", () => {
  const charge = { amount: 120000, dueDate: "2026-11-17", payments: [] };
  recordPreviewPayment(charge, 50000, "  1차 입금  ", "2026-11-18T00:00:00Z");
  assert.equal(chargePaid(charge), 50000);
  assert.equal(chargeBalance(charge), 70000);
  assert.equal(chargeStatus(charge, "2026-11-18"), "overdue");
  assert.equal(charge.payments[0].note, "1차 입금");
  for (const amount of [0, -1, 0.5, NaN, Infinity, 70001]) {
    assert.throws(() =>
      recordPreviewPayment(charge, amount, "", "2026-11-18T00:00:00Z"),
    );
  }
  assert.equal(charge.payments.length, 1);
  recordPreviewPayment(charge, 70000, "잔액", "2026-11-18T01:00:00Z");
  assert.equal(chargeBalance(charge), 0);
  assert.equal(chargeStatus(charge, "2026-11-18"), "paid");
});

test("upcoming, overdue, resident and completed stay views follow actual reservation states", () => {
  const booking = {
    status: "CONFIRMED",
    checkIn: "2026-11-17",
    checkOut: "2026-12-17",
    checkedInAt: null,
    checkedOutAt: null,
  };
  assert.equal(matchesStayTab(booking, "arrivals", "2026-11-18", true), true);
  assert.equal(matchesStayTab(booking, "arrivals", "2026-11-18", false), false);
  assert.equal(
    matchesStayTab({ ...booking, status: "REQUESTED" }, "arrivals", "", true),
    false,
  );
  assert.equal(
    matchesStayTab({ ...booking, status: "CANCELLED" }, "arrivals", "", true),
    false,
  );
  assert.equal(
    matchesStayTab(
      { ...booking, status: "CHECKED_OUT" },
      "departures",
      "",
      true,
    ),
    false,
  );
  assert.equal(
    matchesStayTab(
      { ...booking, status: "CHECKED_IN" },
      "departures",
      "2026-12-17",
      false,
    ),
    true,
  );
  assert.equal(
    matchesStayTab(
      { ...booking, status: "CHECKED_IN" },
      "residents",
      "2026-12-18",
      false,
    ),
    true,
  );
  // Completion uses the actual KST timestamp, not the originally planned date.
  const checkedIn = {
    ...booking,
    status: "CHECKED_IN",
    checkedInAt: "2026-11-17T16:00:00Z",
  };
  assert.equal(
    matchesStayTab(checkedIn, "completed", "2026-11-18", false),
    true,
  );
  assert.equal(
    matchesStayTab(checkedIn, "completed", "2026-11-17", false),
    false,
  );
  assert.equal(
    matchesStayTab({ ...checkedIn, checkedInAt: null }, "completed", "", false),
    false,
  );
});

test("preview datasets are isolated by workspace scope and conversations reference the same task", () => {
  const first = createOperationsPreview("property-a", "A 지점", "2026-11-18");
  const second = createOperationsPreview("property-b", "B 지점", "2026-11-18");
  first.tasks[0].status = "done";
  assert.equal(second.tasks[0].status, "progress");
  for (const rows of [
    first.tasks,
    first.conversations,
    first.charges,
    first.settlements,
  ]) {
    assert.ok(rows.every((row) => row.buildingId === "property-a"));
  }
  for (const conversation of first.conversations.filter((row) => row.taskId)) {
    assert.ok(first.tasks.some((task) => task.id === conversation.taskId));
    assert.equal(conversation.needsReply, true);
  }
});
