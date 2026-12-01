"use client";

import React from "react";
import Link from "next/link";
import { TravelPlanResponse } from "@/lib/ai/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface TravelPlanResultProps {
  data: TravelPlanResponse;
  onReset: () => void;
}

export default function TravelPlanResult({ data, onReset }: TravelPlanResultProps) {
  const { trip, recommendation, travel_plan } = data;
  const score = recommendation?.score ?? 85;
  const [acceptedExtendedReturn, setAcceptedExtendedReturn] = React.useState(false);

  // Determine score color badge
  const getScoreColor = (val: number) => {
    if (val >= 80) return "bg-emerald-500 text-white";
    if (val >= 60) return "bg-teal-600 text-white";
    return "bg-amber-500 text-white";
  };

  return (
    <div className="w-full flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-6 duration-500" id="trip-result">
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-[#071a1c] text-white rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden border border-[#9ce062]/20">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 rounded-full bg-[#9ce062]/10 blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#9ce062]/20 backdrop-blur-md text-[#9ce062] text-xs font-extrabold tracking-wide uppercase flex items-center gap-1.5 border border-[#9ce062]/30">
                <span className="w-2 h-2 rounded-full bg-[#9ce062] animate-pulse"></span>
                Trip Saved Successfully
              </span>
              {trip?.id && (
                <span className="text-[11px] text-white/60 font-mono">
                  Ref: {trip.id.slice(0, 8)}...
                </span>
              )}
            </div>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-white">
              {travel_plan.destination.name}
            </h2>
            <p className="text-white/80 text-sm sm:text-base flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[#9ce062] text-[18px]">location_on</span>
              {travel_plan.destination.state_country || "Verified Destination"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {trip?.id && (
              <>
                <Link
                  href={`/my-trips/${trip.id}#trip-flights`}
                  className="bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-extrabold text-sm rounded-xl px-5 py-2.5 transition-all flex items-center gap-2 shadow-md hover:-translate-y-0.5 active:translate-y-0"
                >
                  <span className="material-symbols-outlined text-[18px]">flight</span>
                  <span>Find Flights</span>
                </Link>
                <Link
                  href={`/my-trips/${trip.id}#trip-trains`}
                  className="bg-white/10 hover:bg-white/20 text-white font-bold text-sm rounded-xl px-5 py-2.5 transition-all flex items-center gap-2 shadow-md border border-white/15"
                >
                  <span className="material-symbols-outlined text-[18px]">train</span>
                  <span>Find Trains</span>
                </Link>
              </>
            )}
            <Link
              href="/my-trips"
              prefetch={false}
              className="bg-white hover:bg-white/90 text-[#071a1c] font-bold text-sm rounded-xl px-5 py-2.5 transition-all flex items-center gap-2 shadow-md"
            >
              <span className="material-symbols-outlined text-[18px]">luggage</span>
              <span>Go to My Trips</span>
            </Link>
            <Button
              onClick={onReset}
              variant="outline"
              className="bg-white/10 hover:bg-white/20 border-white/20 text-white backdrop-blur-md font-semibold text-sm rounded-xl px-5 py-2.5 transition-all flex items-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Plan Another Trip
            </Button>
          </div>
        </div>

        {/* Quick Details Bar */}
        <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs sm:text-sm text-white/90">
          <div>
            <span className="text-[#9ce062] block text-[10px] uppercase tracking-wider font-extrabold">Dates</span>
            <span className="font-bold text-white text-sm sm:text-base">
              {trip?.travel_date ? `${trip.travel_date}${trip.end_date ? ` → ${trip.end_date}` : ""}` : "Upcoming"}
            </span>
          </div>
          <div>
            <span className="text-[#9ce062] block text-[10px] uppercase tracking-wider font-extrabold">Duration</span>
            <span className="font-bold text-white text-sm sm:text-base">{travel_plan.days.length} Days</span>
          </div>
          <div>
            <span className="text-[#9ce062] block text-[10px] uppercase tracking-wider font-extrabold">Travelers</span>
            <span className="font-bold text-white text-sm sm:text-base">
              {trip?.total_travelers
                ? `${trip.total_travelers} (${trip.adults ?? 1}A${trip.children ? `, ${trip.children}C` : ""})`
                : "1 Adult"}
            </span>
          </div>
          <div>
            <span className="text-[#9ce062] block text-[10px] uppercase tracking-wider font-extrabold">Total Group Budget</span>
            <span className="font-bold text-white text-sm sm:text-base">
              {trip?.budget ? `₹${trip.budget.toLocaleString("en-IN")}` : "Flexible"}
            </span>
          </div>
          <div>
            <span className="text-[#9ce062] block text-[10px] uppercase tracking-wider font-extrabold">Styles</span>
            <span className="font-bold text-white text-sm sm:text-base capitalize">{trip?.travel_style || "Personalized"}</span>
          </div>
        </div>
      </div>

      {/* 2. RECOMMENDATION SCORE & AI SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recommendation Score Card */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#071a1c]/70">
              Match Engine Score
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#071a1c] text-[#9ce062] shadow-xs">
              {score} / 100
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h4 className="text-lg font-bold text-[#071a1c]">Why It Fits Your Travel Style</h4>
            <p className="text-xs text-[#071a1c]/70 leading-relaxed">
              Deterministic compatibility calculated across travel style, budget tier, pace, and season.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            {recommendation?.reasons && recommendation.reasons.length > 0 ? (
              recommendation.reasons.map((reason, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[#071a1c] bg-[#f7f9f4] p-3 rounded-xl border border-[#071a1c]/10">
                  <span className="material-symbols-outlined text-[#0f4c47] text-[16px] shrink-0 mt-0.5">check_circle</span>
                  <span className="leading-snug">{reason}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#071a1c]/60 italic">Strong overall match for your selected criteria.</p>
            )}
          </div>
        </div>

        {/* AI Trip Overview Summary */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">✨</span>
            <h3 className="text-lg font-bold text-[#071a1c]">Trip Overview</h3>
          </div>
          <p className="text-[#071a1c]/80 text-sm sm:text-base leading-relaxed">
            {travel_plan.summary}
          </p>
          <div className="pt-3 flex flex-wrap gap-2 text-xs text-[#071a1c]">
            <span className="px-3.5 py-1.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 flex items-center gap-1.5 font-medium">
              🗓️ {travel_plan.days.length} Day Schedule
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 flex items-center gap-1.5 font-medium">
              💡 {travel_plan.travel_tips.length} Local Tips
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10 flex items-center gap-1.5 font-medium">
              💰 Budget Notes Included
            </span>
          </div>
        </div>
      </div>

      {/* 3. DAY-BY-DAY ITINERARY TIMELINE */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0f4c47] text-[24px]">calendar_today</span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#071a1c]">
              Day-by-Day Itinerary
            </h3>
          </div>
          <span className="text-xs text-[#071a1c]/60 font-medium">
            Sequential day timeline
          </span>
        </div>

        <div className="flex flex-col gap-6">
          {travel_plan.days.map((dayItem) => (
            <div
              key={dayItem.day}
              className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-4 relative overflow-hidden transition-all hover:shadow-lg"
            >
              {/* Day Header Badge */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#071a1c]/10">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-[#071a1c] text-[#9ce062] font-extrabold text-sm flex items-center justify-center shadow-sm">
                    D{dayItem.day}
                  </span>
                  <div>
                    <span className="text-xs font-bold text-[#0f4c47] uppercase tracking-wider block">
                      Day {dayItem.day}
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-[#071a1c]">
                      {dayItem.title}
                    </h4>
                  </div>
                </div>
                <span className="text-xs text-[#071a1c]/60 font-medium">
                  {dayItem.activities?.length || 0} Scheduled Activities
                </span>
              </div>

              {/* Day Activities */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                {dayItem.activities && dayItem.activities.length > 0 ? (
                  dayItem.activities.map((act, actIdx) => (
                    <div
                      key={actIdx}
                      className="bg-[#f7f9f4] rounded-2xl p-4 flex flex-col gap-2 border border-[#071a1c]/10 hover:border-[#0f4c47]/30 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#071a1c]/10 text-[#071a1c] text-[11px] font-extrabold uppercase tracking-wide">
                          {act.time || "Activity"}
                        </span>
                      </div>
                      <h5 className="font-bold text-sm text-[#071a1c]">
                        {act.activity}
                      </h5>
                      <p className="text-xs text-[#071a1c]/70 leading-relaxed">
                        {act.description}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#071a1c]/60 italic">Free exploration time.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. JOURNEY, FEASIBILITY WARNINGS & RECONCILED BUDGET */}
      {travel_plan.journey_summary?.has_departure_city && (
        <div className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-3">
          <h4 className="font-bold text-base text-[#071a1c]">Journey &amp; Transit Timeline</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Departure</span>
              <span className="font-bold text-[#071a1c]">{travel_plan.journey_summary.departure_city} ({travel_plan.journey_summary.departure_date})</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Est. Arrival</span>
              <span className="font-bold text-[#071a1c]">{travel_plan.journey_summary.destination_arrival_date}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Return Arrival</span>
              <span className="font-bold text-[#071a1c]">{travel_plan.journey_summary.expected_return_arrival_date}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Est. Transit Mode</span>
              <span className="font-bold text-[#071a1c]">{travel_plan.journey_summary.recommended_transport_mode}</span>
            </div>
          </div>
        </div>
      )}

      {travel_plan.feasibility_warnings && travel_plan.feasibility_warnings.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col gap-2">
          <strong className="font-bold">Travel Feasibility &amp; Schedule Notes:</strong>
          {travel_plan.feasibility_warnings.map((w, idx) => (
            <div key={idx}>• {w}</div>
          ))}
          {travel_plan.journey_summary?.return_extends_beyond_trip && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onReset}
                className="px-3 py-1.5 rounded-full bg-amber-900 text-white text-xs font-bold hover:bg-amber-950 transition-colors cursor-pointer"
              >
                Adjust Dates or Duration
              </button>
              <button
                type="button"
                onClick={() => setAcceptedExtendedReturn(true)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                  acceptedExtendedReturn
                    ? "bg-emerald-700 text-white border-emerald-700"
                    : "bg-white text-amber-950 border-amber-300 hover:bg-amber-100"
                }`}
              >
                {acceptedExtendedReturn
                  ? `Accepted Return (${travel_plan.journey_summary.expected_return_arrival_date})`
                  : "Accept Extended Return"}
              </button>
            </div>
          )}
        </div>
      )}

      {travel_plan.budget_warning && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col gap-2">
          <div>
            <strong className="font-bold">Budget Guidance: </strong>
            {travel_plan.budget_warning}
          </div>
          {travel_plan.reconciled_budget && !travel_plan.reconciled_budget.is_within_budget && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onReset}
                className="px-3 py-1.5 rounded-full bg-[#071a1c] text-[#9ce062] text-xs font-bold hover:bg-[#0f4c47] transition-colors cursor-pointer"
              >
                Adjust Budget or Travel Style
              </button>
            </div>
          )}
        </div>
      )}

      {travel_plan.reconciled_budget ? (
        <div className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-base text-[#071a1c]">Reconciled Group Budget Breakdown (INR)</h4>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                travel_plan.reconciled_budget.has_missing_prices
                  ? "bg-amber-100 text-amber-900"
                  : travel_plan.reconciled_budget.is_within_budget
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-rose-100 text-rose-900"
              }`}
            >
              {travel_plan.reconciled_budget.has_missing_prices
                ? "Incomplete Estimates"
                : travel_plan.reconciled_budget.is_within_budget
                ? `Remaining: ₹${travel_plan.reconciled_budget.remaining_or_overspend_inr.toLocaleString("en-IN")}`
                : `Est. Overspend: ₹${Math.abs(travel_plan.reconciled_budget.remaining_or_overspend_inr).toLocaleString("en-IN")}`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Group Budget</span>
              <span className="font-extrabold text-[#071a1c]">₹{travel_plan.reconciled_budget.user_total_budget_inr.toLocaleString("en-IN")}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Total Estimated</span>
              <span className="font-extrabold text-[#071a1c]">₹{travel_plan.reconciled_budget.total_estimated_inr.toLocaleString("en-IN")}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Est. / Traveler</span>
              <span className="font-extrabold text-[#071a1c]">₹{travel_plan.reconciled_budget.estimated_per_traveler_inr.toLocaleString("en-IN")}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
              <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">Est. / Person / Day</span>
              <span className="font-extrabold text-[#0f4c47]">₹{travel_plan.reconciled_budget.estimated_per_traveler_per_day_inr.toLocaleString("en-IN")}</span>
            </div>
          </div>

          {travel_plan.reconciled_budget.items.length > 0 && (
            <div className="divide-y divide-[#071a1c]/10 border border-[#071a1c]/10 rounded-2xl overflow-hidden text-xs">
              {travel_plan.reconciled_budget.items.map((item, idx) => (
                <div key={idx} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-[#f7f9f4]/50">
                  <div className="flex flex-col">
                    <span className="font-bold text-[#071a1c]">{item.label}</span>
                    <span className="text-[11px] text-[#071a1c]/60">
                      {item.sharing_mode === "shared" ? "Shared" : "Per person"} • {item.travelers_or_rooms} × {item.nights_or_days} day/night(s)
                      {item.unit_cost_inr !== null ? ` @ Est. ₹${item.unit_cost_inr.toLocaleString("en-IN")}` : ""}
                    </span>
                  </div>
                  <span className="font-extrabold text-[#071a1c]">
                    {item.estimated_total_inr !== null ? `Est. ₹${item.estimated_total_inr.toLocaleString("en-IN")}` : "Estimate needed"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[#071a1c]/60 italic">{travel_plan.reconciled_budget.disclaimer}</p>
        </div>
      ) : null}

      {travel_plan.budget_breakdown && (
        <div className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-3">
          <h4 className="font-bold text-base text-[#071a1c]">Estimated Group Cost Breakdown (INR)</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            {Object.entries(travel_plan.budget_breakdown).map(([k, v]) =>
              v ? (
                <div key={k} className="p-3 rounded-xl bg-[#f7f9f4] border border-[#071a1c]/10">
                  <span className="block text-[10px] uppercase font-bold text-[#071a1c]/60">{k.replace(/_/g, " ")}</span>
                  <span className="font-bold text-[#071a1c] mt-0.5 block">{v}</span>
                </div>
              ) : null
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Budget Notes */}
        <div className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#071a1c] font-bold text-base">
            <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">payments</span>
            <h4>Budget &amp; Cost Insights</h4>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            {travel_plan.budget_notes && travel_plan.budget_notes.length > 0 ? (
              travel_plan.budget_notes.map((note, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[#071a1c]/80 leading-relaxed">
                  <span className="text-[#0f4c47] font-bold">•</span>
                  <span>{note}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#071a1c]/60">Standard regional costs apply.</p>
            )}
          </div>
          <p className="text-[11px] text-[#071a1c]/50 italic pt-2 border-t border-[#071a1c]/10">
            * AI-generated planning estimations. Actual prices may fluctuate by season and booking dates.
          </p>
        </div>

        {/* Travel Tips */}
        <div className="bg-white rounded-3xl p-6 shadow-md border border-[#071a1c]/10 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#071a1c] font-bold text-base">
            <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">lightbulb</span>
            <h4>Local Travel Tips &amp; Etiquette</h4>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            {travel_plan.travel_tips && travel_plan.travel_tips.length > 0 ? (
              travel_plan.travel_tips.map((tip, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[#071a1c]/80 leading-relaxed">
                  <span className="text-[#0f4c47] font-bold">✓</span>
                  <span>{tip}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#071a1c]/60">Follow local guidelines and respectful travel practices.</p>
            )}
          </div>
        </div>
      </div>

      {/* 5. BOTTOM ACTION BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-white rounded-3xl border border-[#071a1c]/10 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-[#071a1c]/80">
          <span className="material-symbols-outlined text-[#0f4c47] text-[18px]">verified</span>
          <span>This plan is stored in your account database under Ref #{trip?.id ? trip.id.slice(0, 8) : "SAVED"}.</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/my-trips"
            prefetch={false}
            className="bg-[#f7f9f4] hover:bg-[#071a1c]/10 text-[#071a1c] font-semibold text-sm px-5 py-2.5 rounded-xl border border-[#071a1c]/15 transition-all flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">luggage</span>
            <span>Go to My Trips</span>
          </Link>
          <Button
            onClick={onReset}
            className="bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-sm px-6 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>Plan Another Trip</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
