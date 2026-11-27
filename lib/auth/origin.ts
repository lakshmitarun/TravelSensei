/**
 * Derives a trusted application origin for auth email redirect URLs.
 * Protects against spoofed X-Forwarded-Host headers by preferring NEXT_PUBLIC_SITE_URL
 * or validating forwarded hosts against the request's actual URL host / allowed hosts.
 */
export function getTrustedAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to validated request origin
    }
  }

  let requestUrlOrigin = "http://localhost:3000";
  let requestHost = "localhost:3000";
  try {
    const parsed = new URL(request.url);
    requestUrlOrigin = parsed.origin;
    requestHost = parsed.host;
  } catch {
    return "http://localhost:3000";
  }

  const vercelHost = process.env.VERCEL_URL?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";

  if (
    forwardedHost &&
    /^[a-zA-Z0-9.-]+(:\d+)?$/.test(forwardedHost) &&
    (forwardedHost === requestHost || (vercelHost && forwardedHost === vercelHost))
  ) {
    const proto = forwardedProto === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }

  return requestUrlOrigin;
}
