import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as contract from "../app/adapters/identity/fastapi-auth-contract.ts";

function adapterWith(fetch) {
  const path = new URL(
    "../app/adapters/identity/fastapi-identity-adapter.client.ts",
    import.meta.url,
  );
  const js = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  new Function("exports", "require", "$fetch", js)(
    exports,
    () => contract,
    fetch,
  );
  return new exports.FastApiIdentityAdapter("https://api.example.test/api/v1");
}

test("password changes use both proofs, omit confirmation and replace tokens only on success", async () => {
  const session = (accessToken) => ({
    accessToken,
    expiresIn: 900,
    identity: {
      id: "1",
      email: "user@example.test",
      name: "User",
      workspaceMemberships: [],
    },
  });
  const input = {
    currentPassword: "existing secret",
    newPassword: " new secret ",
  };
  const requests = [];
  const adapter = adapterWith(async (url, options) => {
    if (url.endsWith("/auth/csrf")) return { csrfToken: "test-csrf" };
    if (url.endsWith("/auth/refresh")) return session("original");
    requests.push({ url, options });
    if (requests.length === 1)
      throw { status: 400, data: { detail: "현재 비밀번호 오류" } };
    return session("replacement");
  });
  await assert.rejects(
    adapter.changePassword(input, "another-user"),
    /다시 로그인/,
  );
  assert.equal(requests.length, 0);
  await assert.rejects(
    adapter.changePassword(input, "1"),
    /현재 비밀번호 오류/,
  );
  assert.equal(adapter.getAccessToken(), "original");
  await adapter.changePassword({ ...input, confirmation: "do not send" }, "1");
  assert.equal(adapter.getAccessToken(), "replacement");
  assert.equal(requests.length, 2);
  for (const { url, options } of requests) {
    assert.equal(url, "https://api.example.test/api/v1/auth/change-password");
    assert.equal(options.method, "POST");
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.Authorization, "Bearer original");
    assert.equal(options.headers["X-CSRF-Token"], "test-csrf");
    assert.deepEqual(options.body, input);
  }
});
