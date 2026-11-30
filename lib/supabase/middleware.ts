import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeRedirectPath } from "@/lib/auth/redirect";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session token if expired by calling getUser()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  const expireStaleAuthCookies = (targetResponse: NextResponse) => {
    // Copy any cookie mutations produced by @supabase/ssr (e.g. token refresh or sign-out cleanup)
    for (const cookie of supabaseResponse.cookies.getAll()) {
      targetResponse.cookies.set(cookie);
    }
    // If auth validation failed or returned no user while Supabase auth cookies exist on the request,
    // explicitly expire all sb-*-auth-token* cookies (including chunked cookies .0, .1, etc.).
    if (!user || authError) {
      for (const reqCookie of request.cookies.getAll()) {
        if (/^sb-.*-auth-token(\.\d+)?$/.test(reqCookie.name)) {
          targetResponse.cookies.set(reqCookie.name, "", {
            path: "/",
            maxAge: 0,
          });
        }
      }
    }
  };

  if (!user) {
    expireStaleAuthCookies(supabaseResponse);
  }

  const { pathname, search } = request.nextUrl;
  const isProtectedPage =
    pathname === "/my-trips" ||
    pathname.startsWith("/my-trips/") ||
    pathname === "/planning" ||
    pathname.startsWith("/planning/");

  if (isProtectedPage) {
    supabaseResponse.headers.set("Cache-Control", "no-store");
  }

  if (!user && isProtectedPage) {
    const isPrefetch =
      request.headers.get("x-middleware-prefetch") === "1" ||
      request.headers.get("next-router-prefetch") === "1" ||
      request.headers.get("purpose") === "prefetch";

    if (isPrefetch) {
      const prefetchResponse = new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
      expireStaleAuthCookies(prefetchResponse);
      return prefetchResponse;
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const safeTarget = getSafeRedirectPath(`${pathname}${search}`, "");
    if (safeTarget) {
      loginUrl.searchParams.set("redirect", safeTarget);
    }
    const redirectResponse = NextResponse.redirect(loginUrl);
    redirectResponse.headers.set("Cache-Control", "no-store");
    expireStaleAuthCookies(redirectResponse);
    return redirectResponse;
  }

  return supabaseResponse;
}
