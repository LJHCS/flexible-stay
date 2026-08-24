import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("account pages load reservations through the account adapter", () => {
  const account = source("app/pages/account/index.vue");
  const bookings = source("app/pages/account/bookings/index.vue");
  const detail = source("app/pages/account/bookings/[bookingId].vue");
  const plugin = source("app/plugins/02.data-adapters.client.ts");
  const adapter = source("app/adapters/consumer/api-account-adapter.ts");

  for (const page of [account, bookings, detail]) {
    assert.match(page, /config\.public\.dataMode/);
    assert.match(page, /isMockMode/);
    assert.match(page, /\$consumerAccountAdapter/);
    assert.doesNotMatch(page, /consumerBookingsMock/);
    assert.doesNotMatch(page, /예약 조회 API 미지원/);
  }

  assert.match(plugin, /consumerAccountAdapter:/);
  assert.match(plugin, /new ApiConsumerAccountAdapter\(apiBaseUrl, authTokenProvider\)/);
  assert.match(adapter, /"\/consumer\/bookings"/);
  assert.match(adapter, /\/consumer\/bookings\/\$\{encodeURIComponent\(bookingId\)\}/);
  assert.match(adapter, /\/consumer\/bookings\/\$\{encodeURIComponent\(bookingId\)\}\/cancel/);
  assert.match(adapter, /Authorization:\s*`Bearer \$\{accessToken\}`/);
  assert.match(detail, /\$consumerAccountAdapter\.cancelBooking\(/);
  assert.match(bookings, /value: "requested"/);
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
