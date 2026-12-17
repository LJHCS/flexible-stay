import test from "node:test";
import assert from "node:assert/strict";
import {
  nextRoomNumber,
  normalizeRoomNumber,
  parseRoomNumbers,
} from "../app/features/operator/buildings/room-numbers.ts";

test("continuous entry skips existing rooms without changing floor", () => {
  assert.equal(
    nextRoomNumber("A101", new Set([normalizeRoomNumber(" a102 ")])),
    "A103",
  );
  assert.equal(nextRoomNumber("109", new Set()), "110");
  assert.equal(nextRoomNumber("199", new Set()), "");
  assert.equal(nextRoomNumber("Suite", new Set()), "");
});

test("paste preserves leading zeros, letters and duplicates for review", () => {
  assert.deepEqual(parseRoomNumbers("001~003, 003\nA-01\t009"), [
    "001",
    "002",
    "003",
    "003",
    "A-01",
    "009",
  ]);
  assert.deepEqual(parseRoomNumbers("1-101"), ["1-101"]);
  assert.throws(() => parseRoomNumbers("301~101"));
  assert.throws(() => parseRoomNumbers("1~9999999"));
  assert.throws(() => parseRoomNumbers("1~1000 1001"));
});
