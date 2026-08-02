const hasUnsafePathSyntax = (path: string) =>
  !path.startsWith("/") ||
  path.startsWith("//") ||
  path.includes("\\") ||
  /[\u0000-\u001F\u007F]/.test(path);

export const isSafeInternalRedirect = (
  path: string,
  allowedPrefixes: readonly string[] = ["/"],
) => {
  if (hasUnsafePathSyntax(path)) return false;

  try {
    const url = new URL(path, "https://flexiblestay.local");
    if (url.origin !== "https://flexiblestay.local") return false;
    return allowedPrefixes.some(
      (prefix) =>
        prefix === "/" ||
        url.pathname === prefix ||
        url.pathname.startsWith(`${prefix}/`),
    );
  } catch {
    return false;
  }
};

export const resolveSafeRedirect = (
  value: unknown,
  fallback: string,
  allowedPrefixes: readonly string[] = ["/"],
) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" &&
    isSafeInternalRedirect(candidate, allowedPrefixes)
    ? candidate
    : fallback;
};
