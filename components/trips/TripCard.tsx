"use client";

import React from "react";
import Link from "next/link";
import { Destination } from "@/lib/recommendations/types";
import { format, parseISO } from "date-fns";

export interface TripItem {
  id: string;
  user_id: string;
  destination_id: string;
  travel_date: string;
  budget: number;
  travel_style: string;
  status: string;
  created_at: string;
}

interface TripCardProps {
  trip: TripItem;
  destination?: Destination;
  onDeleteClick?: (trip: TripItem) => void;
  isDeleting?: boolean;
}

export default function TripCard({ trip, destination, onDeleteClick, isDeleting }: TripCardProps) {
  const destName = destination?.name || "Travel Destination";
  const destLocation = destination?.state_country || "Confirmed Location";

  // Safe date formatting
  let formattedTravelDate = trip.travel_date;
  try {
    if (trip.travel_date) {
      formattedTravelDate = format(parseISO(trip.travel_date), "dd MMM yyyy");
    }
  } catch {
    formattedTravelDate = trip.travel_date;
  }

  const isPlanned = trip.status?.toLowerCase() === "planned";

  return (
    <div className="group bg-white rounded-3xl p-6 sm:p-7 shadow-md hover:shadow-2xl transition-all duration-300 border border-[#071a1c]/10 flex flex-col justify-between gap-6 relative overflow-hidden">
      {/* Background Accent Highlight */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#9ce062]/10 rounded-full blur-2xl group-hover:bg-[#9ce062]/20 transition-colors pointer-events-none"></div>

      <div className="flex flex-col gap-4 relative z-10">
        {/* Top Status & Style Badge Row */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
              isPlanned
                ? "bg-[#9ce062]/20 text-[#071a1c] border border-[#9ce062]/30"
                : "bg-[#f7f9f4] text-[#071a1c]/70 border border-[#071a1c]/10"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isPlanned ? "bg-[#0f4c47] animate-pulse" : "bg-[#071a1c]/40"}`}></span>
            {trip.status || "Planned"}
          </span>

          <span className="px-3 py-1 rounded-full bg-[#071a1c] text-white text-xs font-bold capitalize">
            {trip.travel_style || "Personalized"}
          </span>
        </div>

        {/* Destination Information */}
        <div className="flex flex-col gap-1">
          <h3 className="font-serif text-2xl font-bold text-[#071a1c] group-hover:text-[#0f4c47] transition-colors">
            {destName}
          </h3>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 flex items-center gap-1">
            <span className="material-symbols-outlined text-[#0f4c47] text-[16px]">location_on</span>
            {destLocation}
          </p>
        </div>

        {/* Quick Details Grid */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#071a1c]/10 text-xs">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-[#071a1c]/60 font-extrabold">
              Travel Date
            </span>
            <span className="font-bold text-[#071a1c] text-sm pt-0.5">
              {formattedTravelDate}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-[#071a1c]/60 font-extrabold">
              Budget
            </span>
            <span className="font-bold text-[#0f4c47] text-sm pt-0.5">
              ₹{trip.budget ? trip.budget.toLocaleString("en-IN") : "0"}
            </span>
          </div>
        </div>
      </div>

      {/* Action CTA */}
      <div className="pt-3 border-t border-[#071a1c]/10 flex items-center justify-between gap-3 relative z-10">
        {onDeleteClick ? (
          <button
            type="button"
            onClick={() => onDeleteClick(trip)}
            disabled={isDeleting}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 transition-all cursor-pointer disabled:opacity-50"
            title="Delete Trip"
          >
            <span className="material-symbols-outlined text-[16px]">delete</span>
            <span>Delete</span>
          </button>
        ) : (
          <span className="text-[11px] text-[#071a1c]/60 font-medium">
            Saved Itinerary
          </span>
        )}

        <Link
          href={`/my-trips/${trip.id}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] text-xs font-extrabold shadow-sm hover:shadow-md transition-all group-hover:translate-x-0.5 cursor-pointer ml-auto"
        >
          <span>View Trip</span>
          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}
