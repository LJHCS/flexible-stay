import test from "node:test";
import assert from "node:assert/strict";
import {
  monthlyFlow,
  latestBalances,
  matchingCharges,
} from "../app/features/operator/dashboard/cash-flow.ts";

const charge = {
  buildingId: "A",
  customer: "Kim",
  amount: 100,
  kind: "rent",
  deposit: 30,
  dueDate: "2026-07-01",
  payments: [
    { at: "2026-07-31T16:00:00Z", amount: 50 },
    { at: "2026-07-31T14:00:00Z", amount: 50 },
  ],
};
test("cash uses Seoul payment dates and splits deposit from rent", () => {
  assert.deepEqual(
    monthlyFlow(
      [charge],
      [{ status: "paid", amount: 30, paidAt: "2026-08-02T00:00:00Z" }],
      "2026-08",
    ),
    { received: 20, deposit: 30, outgoing: 30, net: 20 },
  );
});
test("bank suggestions require a unique branch, name and outstanding amount", () => {
  const bill = { ...charge, payments: [] };
  const tx = {
    name: " Kim ",
    buildingId: "A",
    amount: 100,
    account: "test",
    balance: 200,
    at: "2026-08-01",
  };
  assert.deepEqual(
    matchingCharges(tx, [bill, charge, { ...bill, buildingId: "B" }]),
    [bill],
  );
  assert.equal(latestBalances([tx, { ...tx, balance: 500 }])[0].balance, null);
});
