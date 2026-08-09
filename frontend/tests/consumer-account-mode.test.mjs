import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("API account pages never fall back to Mock reservations", () => {
  const account = source("app/pages/account/index.vue");
  const bookings = source("app/pages/account/bookings/index.vue");
  const detail = source("app/pages/account/bookings/[bookingId].vue");

  for (const page of [account, bookings, detail]) {
    assert.match(page, /config\.public\.dataMode/);
    assert.match(page, /isMockMode/);
    assert.match(page, /Mock/);
  }

  assert.match(account, /isMockMode \? consumerBookingsMock : \[\]/);
  assert.match(bookings, /!isMockMode[\s\S]*?\? \[\]/);
  assert.match(detail, /isMockMode[\s\S]*?consumerBookingsMock\.find/);
  assert.match(account, /소비자 계정용 예약 목록 조회 API가 없습니다/);
  assert.match(bookings, /API 모드에서는 데모 예약을 대신 표시하지 않습니다/);
  assert.match(detail, /Mock 예약을 대신 표시하지 않습니다/);
});

test("consumer profile only shows identity fields and has no fake persistence", () => {
  const profile = source("app/pages/account/profile.vue");
  const mocks = source("app/features/consumer/account/mocks/account.mock.ts");

  assert.match(profile, /config\.public\.authMode/);
  assert.match(profile, /isMockIdentity/);
  assert.match(profile, /identity\.user\.value\?\.name/);
  assert.match(profile, /identity\.user\.value\?\.email/);
  assert.match(profile, /\/auth\/me 응답/);
  assert.match(profile, /프로필 수정과 마케팅 수신 동의 조회·저장 API가 없습니다/);
  assert.doesNotMatch(profile, /consumerProfileMock/);
  assert.doesNotMatch(profile, /saveProfile/);
  assert.doesNotMatch(profile, /marketingConsent/);
  assert.doesNotMatch(profile, /변경사항 저장/);
  assert.doesNotMatch(mocks, /consumerProfileMock|010-1234-5678|marketingConsent/);
});
