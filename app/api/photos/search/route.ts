import { NextResponse } from "next/server";
import { searchPexelsPhotos, PexelsPhotoError } from "@/lib/photos";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rateLimit";

export async function GET(request: Request) {
  try {
    // 1. Rate-limit public photo search per IP to protect upstream Pexels quota
    const ip = getClientIp(request);
    const limit = checkRateLimit(`photos:search:${ip}`, 60, 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many photo search requests. Please wait a moment and try again."
      );
    }

    // 2. Parse query parameters
    const { searchParams } = new URL(request.url);
    const qParam = searchParams.get("q") ?? "";
    const perPageParam = searchParams.get("per_page");
    const pageParam = searchParams.get("page");

    // 3. Call photo search service (validation handled within)
    const result = await searchPexelsPhotos({
      q: qParam,
      per_page: perPageParam !== null ? Number(perPageParam) : undefined,
      page: pageParam !== null ? Number(pageParam) : undefined,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    if (error instanceof PexelsPhotoError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: error.code,
            message: error.message,
          },
          message: error.message,
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Internal server error while searching photos.",
        },
        message: "Internal server error while searching photos.",
      },
      { status: 500 }
    );
  }
}
