"use client";

import React, { useEffect, useCallback } from "react";
import { format, parseISO } from "date-fns";

interface DeleteTripDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  destinationName?: string;
  destinationLocation?: string | null;
  travelDate?: string;
  isDeleting: boolean;
  errorMessage?: string | null;
}

export default function DeleteTripDialog({
  isOpen,
  onClose,
  onConfirm,
  destinationName = "this trip",
  destinationLocation,
  travelDate,
  isDeleting,
  errorMessage,
}: DeleteTripDialogProps) {
  // Handle escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onClose();
      }
    },
    [isDeleting, onClose]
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

  let formattedDate: string | null = null;
  if (travelDate) {
    try {
      formattedDate = format(parseISO(travelDate), "dd MMM yyyy");
    } catch {
      formattedDate = travelDate;
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-trip-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#071a1c]/15 flex flex-col gap-5 relative animate-in zoom-in-95 duration-200">
        {/* Header Icon & Title */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
            <span className="material-symbols-outlined text-[28px]">delete_forever</span>
          </div>
          <div className="flex flex-col gap-1">
            <h3
              id="delete-trip-dialog-title"
              className="font-serif text-xl sm:text-2xl font-bold text-[#071a1c]"
            >
              Delete this trip?
            </h3>
            <p className="text-xs sm:text-sm text-[#071a1c]/70 leading-relaxed">
              This action cannot be undone. Your trip to{" "}
              <strong className="text-[#071a1c] font-bold">{destinationName}</strong>{" "}
              and its entire daily itinerary will be permanently removed.
            </p>
          </div>
        </div>

        {/* Trip Meta Summary Card */}
        {(destinationLocation || formattedDate) && (
          <div className="p-3.5 rounded-2xl bg-[#f7f9f4] border border-[#071a1c]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            {destinationLocation && (
              <span className="flex items-center gap-1 text-[#071a1c]/70 font-medium">
                <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">location_on</span>
                {destinationLocation}
              </span>
            )}
            {formattedDate && (
              <span className="flex items-center gap-1 text-[#071a1c] font-bold">
                <span className="material-symbols-outlined text-[#0f4c47] text-[15px]">calendar_month</span>
                {formattedDate}
              </span>
            )}
          </div>
        )}

        {/* Error Feedback if any */}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-600 text-base">error</span>
            <span className="flex-1 font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2.5 rounded-xl border border-[#071a1c]/15 bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]">delete</span>
                <span>Delete Trip</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
