import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("one identity boundary exposes three portal demo principals", () => {
  const config = source("app/adapters/identity/mock-auth-config.ts");
  const adapter = source("app/adapters/identity/mock-auth-adapter.client.ts");
  const identityTypes = source("app/types/identity.ts");

  for (const account of ["consumer", "operator", "ops"]) {
    assert.match(config, new RegExp(`${account}:\\s*\\{`));
    assert.match(adapter, new RegExp(`${account}:\\s*\\{`));
  }
  assert.match(identityTypes, /workspaceMemberships:\s*WorkspaceMembership\[\]/);
  assert.match(identityTypes, /opsAccess:\s*OpsAccess\s*\|\s*null/);
  assert.doesNotMatch(identityTypes, /user:\s*\{[^}]*role:/s);
});

test("each login page signs in through useIdentity and stays in its portal", () => {
  const cases = [
    ["app/pages/login.vue", "consumer", "consumerRoutes"],
    ["app/pages/app/login.vue", "operator", "operatorRoutes"],
    ["app/pages/ops/login.vue", "ops", "opsRoutes"],
  ];

  for (const [path, account, routes] of cases) {
    const page = source(path);
    assert.match(page, /useIdentity\(\)/, path);
    assert.match(page, new RegExp(routes), path);
    assert.match(page, new RegExp(`(?:ACCOUNTS\\.${account}|ACCOUNT)`), path);
  }
});

test("identity access token remains adapter memory only", () => {
  const adapter = source("app/adapters/identity/mock-auth-adapter.client.ts");
  assert.match(adapter, /let accessToken:\s*string\s*\|\s*null/);
  assert.match(adapter, /PRINCIPAL_STORAGE_KEY/);
  assert.doesNotMatch(adapter, /setItem\([^\n]*(?:accessToken|token|jwt)/i);
});

test("consumer signup persists a local salted hash, not the raw password", () => {
  const adapter = source("app/adapters/identity/mock-auth-adapter.client.ts");
  const identityTypes = source("app/types/identity.ts");
  const signupForm = source(
    "app/features/identity/composables/useSignupForm.ts",
  );
  const storedAccount = adapter.match(
    /type StoredConsumerAccount = \{(?<body>[\s\S]*?)\n\};/,
  )?.groups?.body;

  assert.match(identityTypes, /signUp:\s*\(input:\s*SignUpInput\)/);
  assert.match(signupForm, /identity\.signUp\(/);
  assert.match(adapter, /REGISTERED_CONSUMERS_STORAGE_KEY/);
  assert.match(adapter, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(storedAccount ?? "", /passwordSalt:\s*string/);
  assert.match(storedAccount ?? "", /passwordHash:\s*string/);
  assert.doesNotMatch(storedAccount ?? "", /\n\s*password:\s*string/);
});

test("FastAPI identity adapter keeps tokens in memory and uses CSRF cookies", () => {
  const adapter = source(
    "app/adapters/identity/fastapi-identity-adapter.client.ts",
  );
  const contract = source("app/adapters/identity/fastapi-auth-contract.ts");
  const plugin = source("app/plugins/01.auth-adapter.client.ts");

  assert.match(adapter, /class FastApiIdentityAdapter/);
  assert.match(adapter, /credentials:\s*["']include["']/);
  assert.match(adapter, /["']X-CSRF-Token["']/);
  assert.match(adapter, /private accessToken:\s*string\s*\|\s*null/);
  assert.match(adapter, /private refreshPromise:/);
  assert.match(adapter, /FASTAPI_AUTH_ENDPOINTS\.refresh/);
  assert.match(adapter, /FASTAPI_AUTH_ENDPOINTS\.me/);
  assert.match(adapter, /FASTAPI_AUTH_ENDPOINTS\.logout/);
  assert.doesNotMatch(adapter, /localStorage/);
  assert.doesNotMatch(contract, /["']\/api\/v1\/auth\//);
  assert.match(plugin, /authMode\s*===\s*["']api["']/);
  assert.match(plugin, /new FastApiIdentityAdapter\(apiBaseUrl\)/);
});

test("login and signup API requests carry portal and policy consent", () => {
  const identityTypes = source("app/types/identity.ts");
  const contract = source("app/adapters/identity/fastapi-auth-contract.ts");
  const adapter = source(
    "app/adapters/identity/fastapi-identity-adapter.client.ts",
  );
  const operatorSignup = source("app/pages/app/signup.vue");

  assert.match(identityTypes, /identifier:\s*string/);
  assert.match(identityTypes, /portal:\s*Portal/);
  assert.match(contract, /identifier:\s*string/);
  assert.match(contract, /termsAccepted:\s*true/);
  assert.match(contract, /privacyAccepted:\s*true/);
  assert.match(adapter, /portal:\s*credentials\.portal/);
  assert.match(operatorSignup, /identity\.signUp\(/);
  assert.match(operatorSignup, /portal:\s*["']operator["']/);
});

test("operator and ops logins accept an email or development alias", () => {
  for (const path of ["app/pages/app/login.vue", "app/pages/ops/login.vue"]) {
    const page = source(path);
    assert.match(page, /credentials\.identifier/, path);
    assert.match(page, /type=["']text["']/, path);
    assert.match(page, /이메일 또는 아이디/, path);
    assert.doesNotMatch(page, /credentials\.email/, path);
  }
});
