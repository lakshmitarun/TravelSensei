"use client";

import React from "react";
import { DailyForecast, WeatherUnits } from "@/lib/weather/types";
import { getWeatherCondition } from "./WeatherCard";

export interface WeatherForecastProps {
  daily: DailyForecast[];
  units?: WeatherUnits;
  tripStartDate?: string;
  tripEndDate?: string;
  className?: string;
}

function formatForecastDate(dateStr: string, index: number): { dayLabel: string; formattedDate: string } {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const dateObj = new Date(Date.UTC(year, month - 1, day));
    const dayName =
      index === 0
        ? "Today"
        : index === 1
        ? "Tomorrow"
        : dateObj.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const formatted = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    return { dayLabel: dayName, formattedDate: formatted };
  } catch {
    return { dayLabel: `Day ${index + 1}`, formattedDate: dateStr };
  }
}

export default function WeatherForecast({
  daily,
  units,
  tripStartDate,
  tripEndDate,
  className = "",
}: WeatherForecastProps) {
  if (!daily || daily.length === 0) {
    return null;
  }

  const tempUnit = units?.temperature || "°C";
  const matchingTripDays =
    tripStartDate && tripEndDate
      ? daily.filter((d) => d.date >= tripStartDate && d.date <= tripEndDate)
      : [];
  const hasTripForecast = matchingTripDays.length > 0;

  return (
    <div
      id="weather-forecast-container"
      className={`flex flex-col gap-2.5 min-w-0 max-w-full ${className}`}
      aria-label="Multi-day weather forecast"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-primary text-[18px]">
            date_range
          </span>
          <h4 className="font-headline-sm text-xs sm:text-sm font-bold text-on-surface tracking-tight">
            {hasTripForecast ? "7-Day Forecast (Trip Dates Highlighted)" : "7-Day Destination Forecast"}
          </h4>
        </div>
        <span className="text-[11px] font-medium text-on-surface-variant md:hidden">
          Swipe to View More →
        </span>
      </div>

      {/* Horizontal scroll on mobile (~3 cards visible), 7-column single row on desktop */}
      <div className="w-full max-w-full min-w-0 flex md:grid md:grid-cols-7 gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0 scroll-smooth snap-x snap-mandatory no-scrollbar">
        {daily.map((item, index) => {
          const { dayLabel, formattedDate } = formatForecastDate(item.date, index);
          const condition = getWeatherCondition(item.weatherCode);
          const isToday = index === 0;
          const isTripDay = Boolean(
            tripStartDate && tripEndDate && item.date >= tripStartDate && item.date <= tripEndDate
          );

          return (
            <div
              key={item.date || index}
              id={`forecast-day-${index}`}
              className={`shrink-0 w-[106px] sm:w-[116px] md:w-auto snap-start flex flex-col items-center justify-between p-2.5 rounded-2xl border transition-all duration-200 text-center gap-1.5 min-h-[154px] ${
                isTripDay
                  ? "bg-[#9ce062]/15 border-[#0f4c47]/40 shadow-xs ring-1 ring-[#0f4c47]/20"
                  : isToday
                  ? "bg-primary/5 border-primary/30 shadow-xs ring-1 ring-primary/20"
                  : "bg-surface-container-lowest border-surface-container-high/60 hover:border-surface-container-highest hover:shadow-xs"
              }`}
            >
              {/* Day Label & Date */}
              <div className="flex flex-col items-center w-full">
                <span
                  className={`text-[11px] sm:text-xs font-bold leading-tight truncate max-w-full ${
                    isToday ? "text-primary" : "text-on-surface"
                  }`}
                >
                  {dayLabel}
                </span>
                <span className="text-[10px] text-on-surface-variant font-medium">
                  {formattedDate}
                </span>
              </div>

              {/* Weather Condition Icon */}
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-surface-container text-primary shrink-0"
                title={condition.label}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {condition.icon}
                </span>
              </div>

              {/* Condition Label (always visible on mobile & desktop) */}
              <span
                className="text-[10.5px] font-semibold text-on-surface-variant leading-tight text-center min-h-[26px] flex items-center justify-center"
                title={condition.label}
              >
                {condition.label}
              </span>

              {/* Min / Max Temperatures */}
              <div
                className="flex items-baseline justify-center gap-1.5 pt-1 border-t border-surface-container-high/40 w-full"
                aria-label={`High ${Math.round(item.temperatureMax)}${tempUnit}, Low ${Math.round(item.temperatureMin)}${tempUnit}`}
              >
                <span className="text-xs font-extrabold text-on-surface">
                  {Math.round(item.temperatureMax)}{tempUnit}
                </span>
                <span className="text-[10px] font-medium text-on-surface-variant">
                  {Math.round(item.temperatureMin)}{tempUnit}
                </span>
              </div>

              {/* Precipitation Probability */}
              <div
                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary"
                title={`Precipitation probability: ${item.precipitationProbability}%`}
              >
                <span className="material-symbols-outlined text-[13px]">
                  water_drop
                </span>
                <span>{item.precipitationProbability}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
