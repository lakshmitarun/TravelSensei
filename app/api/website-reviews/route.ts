import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensurePublicUserProfile } from "@/lib/auth/profileSync";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const isMine = searchParams.get("mine") === "true";
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 6, 1), 50) : 6;

    // Optional user session check
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 1. Fetch current user's review if requested with ?mine=true
    if (isMine) {
      if (!user) {
        return NextResponse.json(
          {
            success: false,
            message: "Authentication required to fetch your review.",
          },
          { status: 401 }
        );
      }

      const { data, error } = await supabase
        .from("website_reviews")
        .select("id, user_id, rating, comment, status, created_at, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Supabase query error fetching user review:", error.message);
        return NextResponse.json(
          {
            success: false,
            message: "Failed to fetch your website review.",
          },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          review: data,
        },
        { status: 200 }
      );
    }

    // 2. Fetch public published website reviews
    const { data: reviews, error } = await supabase
      .from("website_reviews")
      .select("id, user_id, rating, comment, status, created_at, updated_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Supabase query error fetching published reviews:", error.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to fetch website reviews.",
        },
        { status: 500 }
      );
    }

    // 3. Enrich reviews with author profiles via narrowly scoped public RPC (never exposes email)
    let enrichedReviews = reviews || [];
    if (enrichedReviews.length > 0) {
      const userIds = Array.from(new Set(enrichedReviews.map((r) => r.user_id)));
      type AuthorProfile = { id: string; full_name: string | null; avatar_url: string | null };
      let profiles: AuthorProfile[] | null = null;

      const { data: rpcProfiles, error: rpcError } = await supabase.rpc(
        "get_public_review_authors",
        { p_user_ids: userIds }
      );

      if (!rpcError && Array.isArray(rpcProfiles)) {
        profiles = rpcProfiles as AuthorProfile[];
      } else {
        const { data: tableProfiles } = await supabase
          .from("users")
          .select("id, full_name, avatar_url")
          .in("id", userIds);
        profiles = (tableProfiles as AuthorProfile[] | null) ?? null;
      }

      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

      enrichedReviews = enrichedReviews.map((r) => {
        const profile = profileMap.get(r.user_id);
        const isCurrentSessionUser = user && r.user_id === user.id;

        // Primary: public.users, Fallback for session user: user_metadata
        const resolvedFullName =
          profile?.full_name?.trim() ||
          (isCurrentSessionUser ? user?.user_metadata?.full_name?.trim() : null) ||
          null;

        const resolvedAvatarUrl =
          profile?.avatar_url ||
          (isCurrentSessionUser ? user?.user_metadata?.avatar_url : null) ||
          null;

        return {
          ...r,
          user: resolvedFullName || resolvedAvatarUrl || profile
            ? {
                id: r.user_id,
                full_name: resolvedFullName,
                avatar_url: resolvedAvatarUrl,
              }
            : null,
        };
      });
    }

    // 4. Also attach authenticated user's own review if logged in
    let userReview = null;
    if (user) {
      const { data: myReview } = await supabase
        .from("website_reviews")
        .select("id, user_id, rating, comment, status, created_at, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      userReview = myReview || null;
    }

    return NextResponse.json(
      {
        success: true,
        reviews: enrichedReviews,
        userReview,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error("Unexpected error in GET /api/website-reviews:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        message: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user strictly from Supabase SSR session
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    // 2. Parse and validate request body
    const body = await request.json().catch(() => ({}));
    const { rating, comment } = body;

    if (
      rating === undefined ||
      typeof rating !== "number" ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Rating must be an integer between 1 and 5.",
        },
        { status: 400 }
      );
    }

    if (
      !comment ||
      typeof comment !== "string" ||
      comment.trim().length < 10 ||
      comment.length > 1000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Comment must be between 10 and 1000 characters.",
        },
        { status: 400 }
      );
    }

    // 3. Insert website review using authenticated user.id
    const { data, error } = await supabase
      .from("website_reviews")
      .insert({
        user_id: user.id,
        rating,
        comment: comment.trim(),
        status: "published",
      })
      .select("id, user_id, rating, comment, status, created_at, updated_at")
      .single();

    if (error) {
      console.error("Supabase insert error in website_reviews:", error.message);

      // Unique constraint violation: user already has a website review
      if (error.code === "23505") {
        return NextResponse.json(
          {
            success: false,
            message: "You have already submitted a website review. You can edit your existing review.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "Failed to submit website review.",
        },
        { status: 500 }
      );
    }

    // Non-blocking profile sync to public.users if missing
    await ensurePublicUserProfile(supabase, user);

    return NextResponse.json(
      {
        success: true,
        message: "Website review submitted successfully.",
        review: data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error("Unexpected error in POST /api/website-reviews:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        message: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user strictly from Supabase SSR session
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    // 2. Parse request body
    const body = await request.json().catch(() => ({}));
    const { rating, comment } = body;

    if (rating === undefined && comment === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "No fields provided to update. Please provide rating or comment.",
        },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};

    if (rating !== undefined) {
      if (
        typeof rating !== "number" ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Rating must be an integer between 1 and 5.",
          },
          { status: 400 }
        );
      }
      updateData.rating = rating;
    }

    if (comment !== undefined) {
      if (
        typeof comment !== "string" ||
        comment.trim().length < 10 ||
        comment.length > 1000
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Comment must be between 10 and 1000 characters.",
          },
          { status: 400 }
        );
      }
      updateData.comment = comment.trim();
    }

    // 3. Verify existence of user's review
    const { data: existingReview, error: fetchErr } = await supabase
      .from("website_reviews")
      .select("id, user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr) {
      console.error("Supabase query error verifying review ownership:", fetchErr.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to verify review ownership.",
        },
        { status: 500 }
      );
    }

    if (!existingReview) {
      return NextResponse.json(
        {
          success: false,
          message: "Website review not found.",
        },
        { status: 404 }
      );
    }

    // 4. Update the review strictly matching user_id
    const { data, error } = await supabase
      .from("website_reviews")
      .update(updateData)
      .eq("user_id", user.id)
      .select("id, user_id, rating, comment, status, created_at, updated_at")
      .single();

    if (error) {
      console.error("Supabase update error on website_reviews:", error.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to update website review.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Website review updated successfully.",
        review: data,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error("Unexpected error in PATCH /api/website-reviews:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        message: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();

    // 1. Authenticate user strictly from Supabase SSR session
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    // 2. Verify existence of user's review
    const { data: existingReview, error: fetchErr } = await supabase
      .from("website_reviews")
      .select("id, user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr) {
      console.error("Supabase query error verifying review ownership:", fetchErr.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to verify review ownership.",
        },
        { status: 500 }
      );
    }

    if (!existingReview) {
      return NextResponse.json(
        {
          success: false,
          message: "Website review not found.",
        },
        { status: 404 }
      );
    }

    // 3. Delete the review strictly matching user_id
    const { data, error } = await supabase
      .from("website_reviews")
      .delete()
      .eq("user_id", user.id)
      .select("id, user_id, rating, comment, status, created_at, updated_at")
      .single();

    if (error) {
      console.error("Supabase delete error on website_reviews:", error.message);
      return NextResponse.json(
        {
          success: false,
          message: "Failed to delete website review.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Website review deleted successfully.",
        review: data,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error("Unexpected error in DELETE /api/website-reviews:", errorMessage);

    return NextResponse.json(
      {
        success: false,
        message: "An internal server error occurred.",
      },
      { status: 500 }
    );
  }
}
