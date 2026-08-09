type IdempotencyStorage = Pick<Storage, "getItem" | "setItem"> &
  Partial<Pick<Storage, "removeItem">>;

const STORAGE_PREFIX = "flexible-stay:booking-request:";
const volatileKeys = new Map<string, string>();

function fallbackHash(value: string) {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

export async function fingerprintBookingRequest<Input extends object>(input: Input) {
  const serialized = JSON.stringify(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(serialized),
    );
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }
  return fallbackHash(serialized);
}

export function getOrCreateBookingIdempotencyKey(
  fingerprint: string,
  storage?: IdempotencyStorage,
  createKey = () =>
    globalThis.crypto?.randomUUID?.() ??
    `booking-${Date.now()}-${Math.random().toString(36).slice(2)}`,
) {
  const storageKey = `${STORAGE_PREFIX}${fingerprint}`;
  const resolvedStorage =
    storage ?? (import.meta.client ? globalThis.sessionStorage : undefined);

  try {
    const stored = resolvedStorage?.getItem(storageKey);
    if (stored) {
      volatileKeys.set(fingerprint, stored);
      return stored;
    }
  } catch {
    // Session storage can be unavailable in restrictive browser contexts.
  }

  const existing = volatileKeys.get(fingerprint);
  if (existing) return existing;

  const created = createKey();
  volatileKeys.set(fingerprint, created);
  try {
    resolvedStorage?.setItem(storageKey, created);
  } catch {
    // The in-memory value still keeps retries stable for this page lifetime.
  }
  return created;
}

export function clearBookingIdempotencyKey(
  fingerprint: string,
  storage?: IdempotencyStorage,
) {
  const storageKey = `${STORAGE_PREFIX}${fingerprint}`;
  const resolvedStorage =
    storage ?? (import.meta.client ? globalThis.sessionStorage : undefined);

  volatileKeys.delete(fingerprint);
  try {
    resolvedStorage?.removeItem?.(storageKey);
  } catch {
    // A successful request is already complete even if storage cleanup is blocked.
  }
}
