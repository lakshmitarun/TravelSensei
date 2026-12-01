"use client";

import React, { useRef, useState, useCallback } from "react";
import { DailyForecast, WeatherUnits } from "@/lib/weather/types";
import { getWeatherCondition } from "./WeatherCard";

export interface WeatherForecastProps {
  daily: DailyForecast[];
  units?: WeatherUnits;
  tripStartDate?: string;
  tripEndDate?: string;
  mode?: "destination" | "trip";
  title?: string;
  timezone?: string;
  className?: string;
}

function formatForecastDate(
  dateStr: string,
  index: number,
  mode: "destination" | "trip"
): { dayLabel: string; formattedDate: string } {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const dateObj = new Date(Date.UTC(year, month - 1, day));
    const dayName =
      mode === "destination" && index === 0
        ? "Today"
        : mode === "destination" && index === 1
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
  mode = "destination",
  title,
  timezone,
  className = "",
}: WeatherForecastProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activePage, setActivePage] = useState(0);

  const pages: Array<Array<{ item: DailyForecast; index: number }>> = [];
  if (Array.isArray(daily)) {
    for (let i = 0; i < daily.length; i += 2) {
      const slice = [{ item: daily[i], index: i }];
      if (i + 1 < daily.length) {
        slice.push({ item: daily[i + 1], index: i + 1 });
      }
      pages.push(slice);
    }
  }

  const handleTrackScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextPage = Math.round(el.scrollLeft / el.clientWidth);
    setActivePage(Math.max(0, Math.min(pages.length - 1, nextPage)));
  }, [pages.length]);

  const goToPage = (pageIndex: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: pageIndex * el.clientWidth, behavior: "smooth" });
    setActivePage(pageIndex);
  };

  if (!daily || daily.length === 0) {
    return null;
  }

  const tempUnit = units?.temperature || "°C";
  const matchingTripDays =
    tripStartDate && tripEndDate
      ? daily.filter((d) => d.date >= tripStartDate && d.date <= endDateOrStart(tripEndDate, tripStartDate))
      : [];
  const hasTripForecast = matchingTripDays.length > 0;
  const headingText =
    title ||
    (mode === "trip"
      ? "Trip Date Forecast"
      : hasTripForecast
      ? "7-Day Forecast (Trip Dates Highlighted)"
      : "7-Day Destination Forecast");

  const renderCard = (item: DailyForecast, index: number, keyPrefix: string) => {
    const { dayLabel, formattedDate } = formatForecastDate(item.date, index, mode);
    const condition = getWeatherCondition(item.weatherCode);
    const isToday = mode === "destination" && index === 0;
    const isTripDay =
      mode === "trip" ||
      Boolean(tripStartDate && tripEndDate && item.date >= tripStartDate && item.date <= tripEndDate);

    return (
      <div
        key={`${keyPrefix}-${item.date || index}`}
        id={keyPrefix === "mobile" ? undefined : `${mode === "trip" ? "trip-forecast-day" : "forecast-day"}-${index}`}
        className={`h-full flex flex-col items-center justify-between p-2 sm:p-2.5 rounded-xl sm:rounded-2xl border transition-all duration-200 text-center gap-1 min-h-[146px] min-w-0 ${
          isTripDay
            ? "bg-white/95 border-[#0f4c47]/35 shadow-xs ring-1 ring-[#0f4c47]/15"
            : isToday
            ? "bg-primary/5 border-primary/30 shadow-xs ring-1 ring-primary/20"
            : "bg-surface-container-lowest border-surface-container-high/60 hover:border-surface-container-highest hover:shadow-xs"
        }`}
      >
        {/* Day Label & Date */}
        <div className="flex flex-col items-center w-full min-w-0">
          <span
            className={`text-[11px] sm:text-xs font-bold leading-tight whitespace-nowrap ${
              isToday ? "text-primary" : "text-on-surface"
            }`}
          >
            {dayLabel}
          </span>
          <span className="text-[10px] text-on-surface-variant font-medium whitespace-nowrap">
            {formattedDate}
          </span>
        </div>

        {/* Weather Condition Icon */}
        <div
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center bg-surface-container text-primary shrink-0"
          title={condition.label}
        >
          <span className="material-symbols-outlined text-[19px] sm:text-[20px]">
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
          className="flex items-baseline justify-center gap-1 pt-1 border-t border-surface-container-high/40 w-full whitespace-nowrap"
          aria-label={`High ${Math.round(item.temperatureMax)}${tempUnit}, Low ${Math.round(item.temperatureMin)}${tempUnit}`}
        >
          <span className="text-xs font-extrabold text-on-surface whitespace-nowrap">
            {Math.round(item.temperatureMax)}{tempUnit}
          </span>
          <span className="text-[10px] font-medium text-on-surface-variant whitespace-nowrap">
            {Math.round(item.temperatureMin)}{tempUnit}
          </span>
        </div>

        {/* Precipitation Probability */}
        <div
          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary whitespace-nowrap"
          title={`Precipitation probability: ${item.precipitationProbability}%`}
        >
          <span className="material-symbols-outlined text-[13px]">
            water_drop
          </span>
          <span>{item.precipitationProbability}%</span>
        </div>
      </div>
    );
  };

  return (
    <div
      id={mode === "trip" ? "trip-date-weather-forecast" : "weather-forecast-container"}
      className={`flex flex-col gap-2.5 min-w-0 max-w-full ${className}`}
      aria-label={mode === "trip" ? "Trip date weather forecast" : "Multi-day weather forecast"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
            {mode === "trip" ? "event_available" : "date_range"}
          </span>
          <h4 className="font-headline-sm text-xs sm:text-sm font-bold text-on-surface tracking-tight">
            {headingText}
          </h4>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {timezone && (
            <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wide text-[#0f4c47]">
              {timezone}
            </span>
          )}
          {pages.length > 1 && (
            <span className="text-[11px] font-medium text-on-surface-variant md:hidden whitespace-nowrap">
              Swipe to View More →
            </span>
          )}
        </div>
      </div>

      {/* Mobile Paginated 2-Card Carousel: zero partial edge cards */}
      <div className="md:hidden w-full max-w-full overflow-hidden">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          className="w-full flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
          aria-label="Paginated mobile weather forecast"
        >
          {pages.map((pageItems, pageIdx) => (
            <div
              key={pageIdx}
              className="w-full shrink-0 snap-start snap-always grid grid-cols-2 gap-2"
            >
              {pageItems.map(({ item, index }) => renderCard(item, index, "mobile"))}
            </div>
          ))}
        </div>

        {/* Pagination Dots */}
        {pages.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-2" role="tablist" aria-label="Forecast pages">
            {pages.map((_, pageIdx) => (
              <button
                key={pageIdx}
                type="button"
                onClick={() => goToPage(pageIdx)}
                aria-label={`Forecast page ${pageIdx + 1} of ${pages.length}`}
                aria-selected={activePage === pageIdx}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  activePage === pageIdx
                    ? "w-4 bg-[#0f4c47]"
                    : "w-1.5 bg-[#071a1c]/20 hover:bg-[#071a1c]/40"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop Grid Layout Preserved */}
      <div
        className={`hidden md:grid gap-2.5 ${
          mode === "trip" && daily.length <= 4
            ? "md:grid-cols-4"
            : "md:grid-cols-7"
        }`}
      >
        {daily.map((item, index) => renderCard(item, index, "desktop"))}
      </div>
    </div>
  );
}

function endDateOrStart(endDate: string, startDate: string): string {
  return endDate || startDate;
}
