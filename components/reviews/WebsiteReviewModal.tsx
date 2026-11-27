"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Star, X, Loader2, Trash2, CheckCircle, AlertCircle, Sparkles } from "lucide-react";

export interface WebsiteReview {
  id: string;
  user_id: string;
  rating: number;
  comment: string;
  status: "published" | "hidden" | "flagged";
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    full_name?: string | null;
    avatar_url?: string | null;
  } | null;
}

export interface WebsiteReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated?: boolean | null;
  initialReview?: WebsiteReview | null;
  onSuccess?: (
    review: WebsiteReview | null,
    action: "created" | "updated" | "deleted"
  ) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor - Needs major improvement",
  2: "Fair - Has potential",
  3: "Good - Enjoyed the experience",
  4: "Very Good - Great trip planning",
  5: "Excellent - Truly exceptional!",
};

export default function WebsiteReviewModal({
  isOpen,
  onClose,
  isAuthenticated = true,
  initialReview = null,
  onSuccess,
}: WebsiteReviewModalProps) {
  const [rating, setRating] = useState<number>(initialReview?.rating || 0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>(initialReview?.comment || "");
  const [existingReview, setExistingReview] = useState<WebsiteReview | null>(
    initialReview
  );

  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync state when initialReview or modal open state changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const syncModalState = async () => {
      setValidationError(null);
      setServerError(null);
      setSuccessMessage(null);
      setShowDeleteConfirm(false);

      if (initialReview) {
        setExistingReview(initialReview);
        setRating(initialReview.rating);
        setComment(initialReview.comment);
        return;
      }

      if (isAuthenticated) {
        setIsLoadingInitial(true);
        try {
          const res = await fetch("/api/website-reviews?mine=true");
          if (res.ok && !cancelled) {
            const data = await res.json();
            if (data?.success && data?.review) {
              setExistingReview(data.review);
              setRating(data.review.rating);
              setComment(data.review.comment);
            }
          }
        } catch {
          // Silent failure on auto-fetch; user can still submit or retry
        } finally {
          if (!cancelled) {
            setIsLoadingInitial(false);
          }
        }
      } else {
        setExistingReview(null);
        setRating(0);
        setComment("");
      }
    };

    void syncModalState();

    return () => {
      cancelled = true;
    };
  }, [isOpen, initialReview, isAuthenticated]);

  // Close with Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting && !isDeleting) {
        onClose();
      }
    },
    [isSubmitting, isDeleting, onClose]
  );

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  // Client-side validation before submission
  const validateForm = (): boolean => {
    setValidationError(null);
    setServerError(null);

    if (!rating || rating < 1 || rating > 5) {
      setValidationError("Please select a star rating (1 to 5 stars).");
      return false;
    }

    const trimmedComment = comment.trim();
    if (!trimmedComment || trimmedComment.length < 10) {
      setValidationError(
        `Please write at least 10 characters (${10 - trimmedComment.length} more needed).`
      );
      textareaRef.current?.focus();
      return false;
    }

    if (comment.length > 1000) {
      setValidationError(
        `Your feedback exceeds the 1000-character limit by ${comment.length - 1000} characters.`
      );
      textareaRef.current?.focus();
      return false;
    }

    return true;
  };

  // Handle Create or Update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);
    setServerError(null);
    setSuccessMessage(null);

    try {
      const isEditing = !!existingReview;
      const endpoint = "/api/website-reviews";
      const method = isEditing ? "PATCH" : "POST";
      const payload = {
        rating,
        comment: comment.trim(),
      };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setServerError(
          data.message || "Failed to submit review. Please try again."
        );
        return;
      }

      const savedReview = data.review;
      setExistingReview(savedReview);
      setSuccessMessage(
        isEditing
          ? "Your review has been updated successfully!"
          : "Thank you! Your review has been submitted."
      );

      if (onSuccess) {
        onSuccess(savedReview, isEditing ? "updated" : "created");
      }

      // Auto close after brief celebration
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error";
      setServerError(`An unexpected error occurred: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete
  const handleDelete = async () => {
    if (!existingReview) return;

    setIsDeleting(true);
    setServerError(null);

    try {
      const res = await fetch("/api/website-reviews", {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setServerError(data.message || "Failed to delete review.");
        return;
      }

      setExistingReview(null);
      setRating(0);
      setComment("");
      setSuccessMessage("Your review has been deleted.");

      if (onSuccess) {
        onSuccess(null, "deleted");
      }

      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error";
      setServerError(`Failed to delete review: ${msg}`);
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const isEditing = !!existingReview;
  const activeRating = hoverRating || rating;
  const charCount = comment.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-review-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#071a1c]/15 flex flex-col gap-6 relative animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting || isDeleting}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#f7f9f4] hover:bg-[#edf3eb] text-[#071a1c]/70 hover:text-[#071a1c] flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f4c47] disabled:opacity-40"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-start gap-4 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1">
            <h3
              id="website-review-modal-title"
              className="font-serif text-xl sm:text-2xl font-bold text-[#071a1c]"
            >
              Share Your TravelSensei Experience
            </h3>
            <p className="text-xs sm:text-sm text-[#4a6360]">
              Tell us what you think about using TravelSensei.
            </p>
          </div>
        </div>

        {/* Unauthenticated Guard */}
        {!isAuthenticated ? (
          <div className="p-6 rounded-2xl bg-[#f7f9f4] border border-[#e2e8df] flex flex-col items-center text-center gap-4 my-2">
            <div className="w-12 h-12 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
              <Star className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-base font-bold text-[#071a1c]">
                Sign in to leave a review
              </h4>
              <p className="text-xs sm:text-sm text-[#4a6360] max-w-sm">
                Only verified travelers with an active account can share reviews
                on TravelSensei.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Link
                href="/login?redirect=/#reviews"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#071a1c] text-[#9ce062] hover:bg-[#0f4c47] font-bold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98]"
              >
                Sign In / Sign Up
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#4a6360] hover:text-[#071a1c] hover:bg-[#edf3eb] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : isLoadingInitial ? (
          /* Initial Loading Spinner */
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#4a6360]">
            <Loader2 className="w-8 h-8 animate-spin text-[#0f4c47]" />
            <span className="text-xs font-medium">Checking your review...</span>
          </div>
        ) : (
          /* Review Form */
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Feedback / Alert Banners */}
            {successMessage && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3 text-xs sm:text-sm font-medium animate-in fade-in"
              >
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-3 text-xs sm:text-sm font-medium animate-in fade-in"
              >
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            {validationError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2.5 text-xs font-medium animate-in fade-in"
              >
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Existing Review Badge */}
            {isEditing && (
              <div className="px-3.5 py-2 rounded-xl bg-[#edf3eb] border border-[#d3e3cd] text-[#0f4c47] text-xs font-semibold flex items-center justify-between">
                <span>You previously submitted a review</span>
                <span className="text-[11px] opacity-75 font-normal">
                  Mode: Editing
                </span>
              </div>
            )}

            {/* Star Rating Section */}
            <div className="flex flex-col gap-2">
              <label
                id="rating-label"
                className="text-xs sm:text-sm font-bold text-[#071a1c] flex items-center justify-between"
              >
                <span>Your Rating <span className="text-rose-500">*</span></span>
                {activeRating > 0 && (
                  <span className="text-xs font-semibold text-[#0f4c47] transition-all">
                    {RATING_LABELS[activeRating]}
                  </span>
                )}
              </label>

              <div
                role="group"
                aria-labelledby="rating-label"
                className="flex items-center gap-1.5 p-2 rounded-2xl bg-[#f7f9f4] border border-[#e2e8df] w-fit"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const isFilled = starValue <= activeRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => {
                        setRating(starValue);
                        setValidationError(null);
                      }}
                      onMouseEnter={() => setHoverRating(starValue)}
                      className="p-2 rounded-xl hover:bg-white text-slate-300 transition-all focus:outline-none focus:ring-2 focus:ring-[#9ce062] group cursor-pointer"
                      aria-label={`Rate ${starValue} star${starValue > 1 ? "s" : ""}`}
                    >
                      <Star
                        className={`w-7 h-7 sm:w-8 sm:h-8 transition-transform group-hover:scale-110 ${
                          isFilled
                            ? "text-amber-400 fill-amber-400 drop-shadow-sm"
                            : "text-slate-300 hover:text-amber-200"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment Section */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="review-comment"
                  className="text-xs sm:text-sm font-bold text-[#071a1c]"
                >
                  Your Feedback <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`text-[11px] font-mono font-medium ${
                    charCount > 1000
                      ? "text-rose-600 font-bold"
                      : charCount >= 10
                      ? "text-[#0f4c47]"
                      : "text-[#4a6360]"
                  }`}
                >
                  {charCount} / 1000
                </span>
              </div>

              <textarea
                id="review-comment"
                ref={textareaRef}
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                disabled={isSubmitting || isDeleting}
                rows={4}
                maxLength={1100}
                placeholder="Tell us about your experience with TravelSensei (e.g. itinerary generation, destination search, ease of use)..."
                className="w-full p-4 rounded-2xl bg-[#f7f9f4] border border-[#e2e8df] text-[#071a1c] placeholder:text-[#4a6360]/60 text-sm leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c47] focus:border-transparent transition-all resize-none disabled:opacity-50"
              />

              <span className="text-[11px] text-[#4a6360]">
                Minimum 10 characters. Please be constructive and helpful to fellow travelers.
              </span>
            </div>

            {/* Delete Confirmation Warning (if toggled) */}
            {showDeleteConfirm && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col gap-3 animate-in fade-in">
                <div className="flex items-start gap-2.5 text-rose-800 text-xs sm:text-sm">
                  <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    Are you sure you want to delete your review? This will permanently remove your testimonial.
                  </span>
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={isDeleting}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-rose-100 transition-colors"
                  >
                    Keep Review
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <span>Confirm Delete</span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Form Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#edf2ea]">
              {/* Delete Trigger Button (only visible when editing an existing review) */}
              {isEditing && !showDeleteConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isSubmitting || isDeleting}
                  className="px-3.5 py-2.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Review</span>
                </button>
              ) : (
                <div />
              )}

              {/* Submit & Cancel Buttons */}
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting || isDeleting}
                  className="px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#4a6360] hover:text-[#071a1c] hover:bg-[#edf3eb] transition-colors disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || isDeleting}
                  className="px-5 sm:px-6 py-2.5 rounded-xl bg-[#071a1c] hover:bg-[#0f4c47] text-[#9ce062] font-bold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98] flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isEditing ? "Updating..." : "Submitting..."}</span>
                    </>
                  ) : (
                    <span>{isEditing ? "Update Review" : "Submit Review"}</span>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
