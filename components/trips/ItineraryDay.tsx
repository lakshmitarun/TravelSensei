"use client";

import React from "react";
import { Square, SquareCheck } from "lucide-react";
import TripPhoto from "./TripPhoto";

export interface ActivityItem {
  time?: string;
  activity?: string;
  description?: string;
  completed?: boolean;
  [key: string]: unknown;
}

export interface ItineraryItem {
  id: string;
  trip_id: string;
  day_number: number;
  schedule_data?: {
    title?: string;
    completed?: boolean;
    activities?: ActivityItem[];
    [key: string]: unknown;
  } | null;
  created_at?: string;
}

interface ItineraryDayProps {
  itinerary: ItineraryItem;
  destinationName?: string;
  formattedDate?: string;
  isToday?: boolean;
  onToggleActivity?: (activityIndex: number) => void;
  onToggleDay?: () => void;
  isUpdating?: boolean;
}

export default function ItineraryDay({
  itinerary,
  destinationName = "",
  formattedDate,
  isToday = false,
  onToggleActivity,
  onToggleDay,
  isUpdating = false,
}: ItineraryDayProps) {
  const schedule = itinerary.schedule_data || {};
  const title = schedule.title || `Day ${itinerary.day_number} Itinerary`;
  const activities: ActivityItem[] = Array.isArray(schedule.activities) ? schedule.activities : [];

  const completedActivitiesCount = activities.filter((a) => Boolean(a.completed)).length;
  const isDayMarkedDone = Boolean(schedule.completed);
  const isAllActivitiesDone = activities.length > 0 && completedActivitiesCount === activities.length;
  const isDayComplete = isDayMarkedDone || isAllActivitiesDone;

  return (
    <div
      className={`bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-md hover:shadow-xl transition-all duration-300 border flex flex-col gap-4 sm:gap-6 ${
        isDayComplete
          ? "border-emerald-200/80 ring-1 ring-emerald-500/20"
          : isToday
          ? "border-[#9ce062] ring-2 ring-[#9ce062]/30"
          : "border-[#071a1c]/10"
      }`}
    >
      {/* Day Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 pb-2.5 sm:pb-4 border-b border-[#071a1c]/10">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="relative shrink-0">
            <span
              className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-sm transition-colors ${
                isDayComplete
                  ? "bg-emerald-700 text-white"
                  : "bg-[#071a1c] text-[#9ce062]"
              }`}
            >
              {isDayComplete ? (
                <span className="material-symbols-outlined text-[20px] sm:text-[26px]">done_all</span>
              ) : (
                `D${itinerary.day_number}`
              )}
            </span>
            {isToday && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9ce062] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#9ce062]"></span>
              </span>
            )}
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-[11px] sm:text-xs font-extrabold text-[#0f4c47] uppercase tracking-wider">
                Day {itinerary.day_number}
              </span>

              {formattedDate && (
                <span className="text-[11px] sm:text-xs text-[#071a1c]/60 font-semibold">
                  • {formattedDate}
                </span>
              )}

              {isToday && (
                <span className="px-2 py-0.5 rounded-full bg-[#9ce062] text-[#071a1c] text-[10px] font-extrabold tracking-wide uppercase shadow-xs">
                  Today
                </span>
              )}

              {isDayComplete && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold tracking-wide uppercase flex items-center gap-1 border border-emerald-300">
                  <span className="material-symbols-outlined text-[12px]">check</span>
                  Day Complete
                </span>
              )}
            </div>

            <h4 className="font-serif text-base sm:text-2xl font-bold text-[#071a1c] leading-snug">
              {title}
            </h4>
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Activity Progress Pill */}
          <span className="text-[11px] sm:text-xs px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-[#f7f9f4] text-[#071a1c] font-bold border border-[#071a1c]/10 flex items-center gap-1 whitespace-nowrap">
            <span className="material-symbols-outlined text-[#0f4c47] text-[14px] sm:text-[15px]">checklist</span>
            <span>
              {completedActivitiesCount} of {activities.length} Completed
            </span>
          </span>

          {/* Toggle Day Completion Button */}
          {onToggleDay && (
            <button
              type="button"
              onClick={onToggleDay}
              disabled={isUpdating}
              className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs whitespace-nowrap ${
                isDayComplete
                  ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300"
                  : "bg-[#071a1c] hover:bg-[#0f4c47] text-white"
              }`}
              title={isDayComplete ? "Mark day as incomplete" : "Mark entire day complete"}
            >
              <span className="material-symbols-outlined text-[15px] sm:text-[16px]">
                {isDayComplete ? "check_circle" : "task_alt"}
              </span>
              <span>{isDayComplete ? "Completed" : "Complete Day"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar within Day */}
      {activities.length > 0 && (
        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-emerald-600 h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.round((completedActivitiesCount / activities.length) * 100)}%`,
            }}
          />
        </div>
      )}

      {/* Activity Cards Grid */}
      {activities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 pt-1">
          {activities.map((act, idx) => {
            const timeSlot = act.time || "Scheduled";
            const actTitle = act.activity || "Explore";
            const actDesc = act.description || "";
            const isCompleted = Boolean(act.completed);

            return (
              <div
                key={idx}
                className={`rounded-2xl overflow-hidden flex flex-col border transition-all duration-300 ${
                  isCompleted
                    ? "bg-emerald-50/50 border-emerald-200/80 shadow-xs"
                    : "bg-[#f7f9f4] border-[#071a1c]/10 hover:border-[#0f4c47]/30 hover:shadow-md"
                }`}
              >
                {/* Activity Top Photo (16:9 responsive aspect ratio, visible on all viewports) */}
                <div className="w-full aspect-video relative overflow-hidden group shrink-0">
                  <div className={`w-full h-full ${isCompleted ? "opacity-75 filter grayscale-[25%]" : ""}`}>
                    <TripPhoto
                      type="activity"
                      activityTitle={actTitle}
                      destination={destinationName}
                    />
                  </div>

                  {/* Completion Overlay Badge on Image */}
                  {isCompleted && (
                    <div className="absolute top-2 right-2 bg-emerald-600 text-white rounded-full p-1 shadow-md flex items-center justify-center">
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 sm:p-5 flex flex-col gap-2.5 sm:gap-3 flex-1 justify-between">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#071a1c]/10 text-[#071a1c] text-[11px] font-extrabold uppercase tracking-wide">
                        {timeSlot}
                      </span>

                      {isCompleted && (
                        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-0.5">
                          <span className="material-symbols-outlined text-[14px]">done</span>
                          Done
                        </span>
                      )}
                    </div>

                    <h5
                      className={`font-bold text-sm sm:text-base transition-colors ${
                        isCompleted
                          ? "line-through text-slate-500"
                          : "text-[#071a1c]"
                      }`}
                    >
                      {actTitle}
                    </h5>

                    {actDesc && (
                      <p
                        className={`text-xs sm:text-sm leading-relaxed ${
                          isCompleted ? "text-slate-400" : "text-[#071a1c]/70"
                        }`}
                      >
                        {actDesc}
                      </p>
                    )}
                  </div>

                  {/* Completion Action Control */}
                  {onToggleActivity && (
                    <div className="pt-2 border-t border-[#071a1c]/5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onToggleActivity(idx)}
                        disabled={isUpdating}
                        aria-pressed={isCompleted}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isCompleted
                            ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                            : "bg-white hover:bg-slate-100 text-[#071a1c] border border-slate-200 hover:border-[#0f4c47]"
                        }`}
                      >
                        {isCompleted ? (
                          <SquareCheck className="w-4 h-4 shrink-0 text-emerald-700" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4 shrink-0 text-slate-400" strokeWidth={2} aria-hidden="true" />
                        )}
                        <span>{isCompleted ? "Completed" : "Mark Complete"}</span>
                      </button>

                      {isUpdating && (
                        <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-6 rounded-2xl bg-[#f7f9f4] border border-[#071a1c]/10 text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[#071a1c]/40 text-[32px]">
            calendar_today
          </span>
          <p className="text-xs sm:text-sm text-[#071a1c]/70 font-medium">
            Flexible exploration time scheduled for this day.
          </p>
        </div>
      )}
    </div>
  );
}
