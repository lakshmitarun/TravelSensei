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
  } = await supabase.auth.getUser();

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
      return new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const safeTarget = getSafeRedirectPath(`${pathname}${search}`, "");
    if (safeTarget) {
      loginUrl.searchParams.set("redirect", safeTarget);
    }
    const redirectResponse = NextResponse.redirect(loginUrl);
    redirectResponse.headers.set("Cache-Control", "no-store");
    return redirectResponse;
  }

  return supabaseResponse;
}
