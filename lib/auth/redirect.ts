/**
 * Validates and sanitizes an internal post-authentication redirect path.
 * Prevents open-redirect attacks and authentication redirect loops (/login, /signup).
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/"
): string {
  if (!candidate || typeof candidate !== "string") {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://") ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }

  // Prevent auth redirect loops back to /login or /signup
  const pathOnly = trimmed.split("?")[0]?.split("#")[0] ?? "";
  if (pathOnly === "/login" || pathOnly === "/signup") {
    return fallback;
  }

  return trimmed;
}
