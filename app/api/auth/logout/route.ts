import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

async function clearAuthCookies(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  try {
    const cookieStore = await cookies();
    for (const c of cookieStore.getAll()) {
      if (/^sb-.*-auth-token(\.\d+)?$/.test(c.name)) {
        response.cookies.set(c.name, "", { path: "/", maxAge: 0 });
      }
    }
  } catch {
    // ignore cookie enumeration fallback errors
  }
}

export async function POST() {
  try {
    const supabase = await createClient();

    // Sign out current authenticated session using Supabase SSR server client
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Supabase auth signOut error:", error.message);
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "Logout successful",
      },
      { status: 200 }
    );
    await clearAuthCookies(response);
    return response;
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown error";

    console.error("Unexpected error during logout:", errorMessage);

    const response = NextResponse.json(
      {
        success: true,
        message: "Logout successful",
      },
      { status: 200 }
    );
    await clearAuthCookies(response);
    return response;
  }
}
