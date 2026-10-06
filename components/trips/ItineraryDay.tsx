"use client";

import React from "react";
import TripPhoto from "./TripPhoto";

export interface ActivityItem {
  time?: string;
  activity?: string;
  description?: string;
  [key: string]: unknown;
}

export interface ItineraryItem {
  id: string;
  trip_id: string;
  day_number: number;
  schedule_data?: {
    title?: string;
    activities?: ActivityItem[];
    [key: string]: unknown;
  } | null;
  created_at?: string;
}

interface ItineraryDayProps {
  itinerary: ItineraryItem;
  destinationName?: string;
}

export default function ItineraryDay({ itinerary, destinationName = "" }: ItineraryDayProps) {
  const schedule = itinerary.schedule_data || {};
  const title = schedule.title || `Day ${itinerary.day_number} Itinerary`;
  const activities: ActivityItem[] = Array.isArray(schedule.activities) ? schedule.activities : [];

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-md hover:shadow-xl transition-all duration-300 border border-[#071a1c]/10 flex flex-col gap-5">
      {/* Day Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#071a1c]/10">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-[#071a1c] text-[#9ce062] font-extrabold text-sm flex items-center justify-center shadow-md">
            D{itinerary.day_number}
          </span>
          <div>
            <span className="text-xs font-bold text-[#0f4c47] uppercase tracking-wider block">
              Day {itinerary.day_number}
            </span>
            <h4 className="font-serif text-xl sm:text-2xl font-bold text-[#071a1c]">
              {title}
            </h4>
          </div>
        </div>

        <span className="text-xs px-3.5 py-1.5 rounded-full bg-[#f7f9f4] text-[#071a1c] font-bold border border-[#071a1c]/10 w-fit">
          {activities.length} {activities.length === 1 ? "Activity" : "Activities"}
        </span>
      </div>

      {/* Activity Cards Grid */}
      {activities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {activities.map((act, idx) => {
            const timeSlot = act.time || "Scheduled";
            const actTitle = act.activity || "Explore";
            const actDesc = act.description || "";

            return (
              <div
                key={idx}
                className="bg-[#f7f9f4] rounded-2xl overflow-hidden flex flex-col border border-[#071a1c]/10 hover:border-[#0f4c47]/30 transition-colors"
              >
                {/* Activity Top Photo */}
                <div className="h-32 sm:h-36 w-full relative">
                  <TripPhoto
                    type="activity"
                    activityTitle={actTitle}
                    destination={destinationName}
                  />
                </div>

                <div className="p-4 sm:p-5 flex flex-col gap-2 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#071a1c]/10 text-[#071a1c] text-[11px] font-extrabold uppercase tracking-wide">
                      {timeSlot}
                    </span>
                  </div>
                  <h5 className="font-bold text-sm sm:text-base text-[#071a1c]">
                    {actTitle}
                  </h5>
                  {actDesc && (
                    <p className="text-xs sm:text-sm text-[#071a1c]/70 leading-relaxed">
                      {actDesc}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#f7f9f4] text-xs text-[#071a1c]/60 italic">
          Flexible exploration time scheduled for this day.
        </div>
      )}
    </div>
  );
}
