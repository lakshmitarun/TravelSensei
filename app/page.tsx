"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import { CuratedRecommendations } from "@/components/recommendations";
import AccountMenu from "@/components/auth/AccountMenu";
import { WorldMap } from "@/components/ui/WorldMap";
import { Star, Sparkles, Edit3 } from "lucide-react";
import { WebsiteReviewModal, type WebsiteReview } from "@/components/reviews";

const HERO_MAP_ROUTES = [
  // 1. Europe ↔ USA
  {
    start: { lat: 51.5074, lng: -0.1278, label: "London" },
    end: { lat: 40.7128, lng: -74.006, label: "New York" },
    lineColor: "#9ce062",
  },
  // 2. USA ↔ Japan
  {
    start: { lat: 37.7749, lng: -122.4194, label: "San Francisco" },
    end: { lat: 35.6762, lng: 139.6503, label: "Tokyo" },
    lineColor: "#9ce062",
  },
  // 3. India ↔ Japan
  {
    start: { lat: 28.6139, lng: 77.209, label: "New Delhi" },
    end: { lat: 35.6762, lng: 139.6503, label: "Tokyo" },
    lineColor: "#9ce062",
  },
  // 4. India ↔ Europe
  {
    start: { lat: 28.6139, lng: 77.209, label: "New Delhi" },
    end: { lat: 51.5074, lng: -0.1278, label: "London" },
    lineColor: "#9ce062",
  },
  // 5. India ↔ Middle East
  {
    start: { lat: 19.076, lng: 72.8777, label: "Mumbai" },
    end: { lat: 25.2048, lng: 55.2708, label: "Dubai" },
    lineColor: "#9ce062",
  },
  // 6. India ↔ Southeast Asia
  {
    start: { lat: 28.6139, lng: 77.209, label: "New Delhi" },
    end: { lat: 1.3521, lng: 103.8198, label: "Singapore" },
    lineColor: "#9ce062",
  },
  // 7. Australia ↔ Southeast Asia
  {
    start: { lat: -33.8688, lng: 151.2093, label: "Sydney" },
    end: { lat: 1.3521, lng: 103.8198, label: "Singapore" },
    lineColor: "#9ce062",
  },
  // 8. Africa ↔ Europe
  {
    start: { lat: -33.9249, lng: 18.4241, label: "Cape Town" },
    end: { lat: 48.8566, lng: 2.3522, label: "Paris" },
    lineColor: "#9ce062",
  },
  // 9. South America ↔ USA
  {
    start: { lat: -22.9068, lng: -43.1729, label: "Rio de Janeiro" },
    end: { lat: 25.7617, lng: -80.1918, label: "Miami" },
    lineColor: "#9ce062",
  },
  // 10. India ↔ USA
  {
    start: { lat: 12.9716, lng: 77.5946, label: "Bengaluru" },
    end: { lat: 37.7749, lng: -122.4194, label: "San Francisco" },
    lineColor: "#9ce062",
  },
  // 11. Southeast Asia ↔ Australia
  {
    start: { lat: -8.3405, lng: 115.092, label: "Bali" },
    end: { lat: -37.8136, lng: 144.9631, label: "Melbourne" },
    lineColor: "#9ce062",
  },
];

export default function Home() {
  const [activeNav, setActiveNav] = useState("home");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email: string;
    full_name?: string | null;
  } | null>(null);

  // Real Website Reviews state
  const [reviews, setReviews] = useState<WebsiteReview[]>([]);
  const [userReview, setUserReview] = useState<WebsiteReview | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState<boolean>(true);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);

  const fetchWebsiteReviews = useCallback(async () => {
    setIsLoadingReviews(true);
    try {
      const res = await fetch("/api/website-reviews?limit=6");
      if (res.ok) {
        const data = await res.json();
        if (data?.success) {
          setReviews(data.reviews || []);
          if (data.userReview) {
            setUserReview(data.userReview);
          } else {
            setUserReview(null);
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch website reviews:", err);
    } finally {
      setIsLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.user) {
            setIsAuthenticated(true);
            setCurrentUser(data.user);
            return;
          }
        }
        setIsAuthenticated(false);
        setCurrentUser(null);
      } catch {
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
    }
    checkAuth();
    fetchWebsiteReviews();
  }, [fetchWebsiteReviews]);

  return (
    <div className="bg-[#f8faf6] font-sans text-[#0a1c1d] antialiased min-h-screen flex flex-col">
      {/* ACETERNITY-INSPIRED NAVBAR WITH CLICKABLE TRAVEL SERVICES DROPDOWN */}
      <Navbar
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onLogoutSuccess={() => {
          setIsAuthenticated(false);
          setCurrentUser(null);
        }}
      />

      {/* MAIN CONTENT CONTAINER */}
      <main className="w-full pt-[76px] flex-1">
        <div className="flex flex-col w-full">
          {/* 1. HERO SECTION — Cinematic Forest Dark Aesthetic with Wanderly Typography */}
          <section className="relative w-full overflow-hidden -mt-[76px] pt-32 sm:pt-36 pb-20 lg:pb-32 bg-[#071a1c] flex flex-col justify-center min-h-[680px] lg:min-h-[760px]">
            {/* Cinematic Travel Image Background & Aceternity World Map Overlay */}
            <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden pointer-events-none select-none">
              {/* High-res travel landscape overlay with dark gradient blend */}
              <div 
                className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity scale-105"
                style={{
                  backgroundImage: `url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=80')`
                }}
              />
              
              {/* Dotted Map in the background */}
              <div className="w-full max-w-[1440px] px-2 sm:px-6 aspect-[2/1] relative flex items-center justify-center opacity-40">
                <WorldMap dots={HERO_MAP_ROUTES} lineColor="#9ce062" theme="dark" />
              </div>

              {/* Rich Emerald/Teal Atmospheric Gradient */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#071a1c] via-[#071a1c]/80 to-[#071a1c]/40 pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c] via-transparent to-transparent pointer-events-none" />
            </div>

            {/* Content Wrapper */}
            <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row items-center justify-between gap-12">
              {/* Left Column: Headline & Action Buttons */}
              <div className="flex flex-col items-start text-left gap-4 text-white max-w-xl lg:max-w-2xl">
                {/* Uppercase Category Tracker */}
                <span className="text-[11.5px] sm:text-xs font-bold uppercase tracking-[0.25em] text-[#9ce062]">
                  Explore • Discover • Experience
                </span>

                {/* Main Serif & Script Display Headline */}
                <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold text-white tracking-tight leading-[1.06] font-serif">
                  Your Next
                  <span className="block font-script italic text-5xl sm:text-6xl lg:text-7xl xl:text-8xl text-[#9ce062] font-normal my-0.5 sm:my-1.5 tracking-normal">
                    Adventure
                  </span>
                  Awaits
                </h1>

                <p className="text-base sm:text-lg text-white/80 max-w-lg leading-relaxed pt-1">
                  From breathtaking landscapes to vibrant cultures, we create unforgettable AI-crafted travel experiences just for you.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-4 pt-3">
                  <Link
                    className="px-7 py-3.5 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-[15px] shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] flex items-center gap-2.5"
                    href="/planning"
                  >
                    <span className="material-symbols-outlined text-[18px]">explore</span>
                    <span>Explore Destinations</span>
                    <span className="text-base font-bold">→</span>
                  </Link>
                  <a
                    className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-semibold text-[15px] transition-all duration-200 border border-white/20 flex items-center gap-2"
                    href="#destinations"
                  >
                    <span>View Top Places</span>
                  </a>
                </div>

                {/* Trust Metrics Pill */}
                <div className="pt-6 sm:pt-8 flex items-center gap-6 sm:gap-8 text-white/90 border-t border-white/10 mt-3">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-2">
                      <div className="w-8 h-8 rounded-full bg-[#145e57] flex items-center justify-center text-xs font-bold text-white shadow-md border-2 border-[#071a1c]">
                        AS
                      </div>
                      <div className="w-8 h-8 rounded-full bg-[#0a7ea4] flex items-center justify-center text-xs font-bold text-white shadow-md border-2 border-[#071a1c]">
                        RM
                      </div>
                      <div className="w-8 h-8 rounded-full bg-[#9ce062] flex items-center justify-center text-xs font-bold text-[#071a1c] shadow-md border-2 border-[#071a1c]">
                        PK
                      </div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-white leading-tight">
                        100,000+
                      </span>
                      <span className="text-xs text-white/65">
                        Trips Planned
                      </span>
                    </div>
                  </div>
                  <div className="h-8 w-px bg-white/20"></div>
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 text-lg">★</span>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-white leading-tight">
                        4.9 / 5.0
                      </span>
                      <span className="text-xs text-white/65">
                        Traveler Rating
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Wanderly Stamp / Cinematic Travel Card */}
              <div className="relative hidden lg:flex flex-col items-center justify-center">
                {/* Floating Handwritten Accent Badge */}
                <div className="relative">
                  <div className="w-80 h-96 rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20 relative group">
                    <img
                      src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80"
                      alt="Traveler standing on mountain scenic overlook"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c]/80 via-transparent to-transparent"></div>
                    <div className="absolute bottom-4 left-4 right-4">
                      <span className="text-[10px] uppercase font-bold text-[#9ce062] tracking-wider">
                        Personalized AI Journeys
                      </span>
                      <p className="text-sm font-bold text-white font-serif">
                        Smart routes tailored to your pace.
                      </p>
                    </div>
                  </div>

                  {/* Script Badge Sticker */}
                  <div className="absolute -bottom-6 -right-6 bg-[#092224]/90 backdrop-blur-md p-4 rounded-2xl border border-white/20 shadow-2xl transform rotate-3">
                    <p className="font-script text-2xl sm:text-3xl text-[#9ce062] font-semibold leading-none">
                      Travel More
                    </p>
                    <p className="font-script text-2xl sm:text-3xl text-white font-semibold leading-none">
                      Worry Less
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. TOP DESTINATIONS — "Hidden Gems Around the World" (Pinterest Reference Dark Section) */}
          <section className="w-full py-24 bg-[#071a1c] text-white relative overflow-hidden" id="destinations">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-12 relative z-10">
              {/* Section Header */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="flex flex-col gap-2 max-w-xl">
                  <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#9ce062]">
                    — Top Destinations —
                  </span>
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif text-white tracking-tight leading-tight">
                    Hidden Gems Around the World
                  </h2>
                  <p className="text-sm sm:text-base text-white/75 font-normal">
                    From tropical beaches to historic cities, discover extraordinary places that will leave you inspired.
                  </p>
                </div>
                <Link
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white px-5 py-2.5 rounded-full border border-white/20 hover:bg-white/10 hover:border-white/40 transition-all duration-200 self-start md:self-end"
                  href="/planning"
                >
                  <span>View All Destinations</span>
                  <span className="text-sm font-bold">→</span>
                </Link>
              </div>

              {/* 4-Card Heroic Grid from Pinterest Reference */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* 1. Kerala, India */}
                <div className="group relative h-[380px] sm:h-[420px] rounded-3xl overflow-hidden shadow-xl border border-white/10 flex flex-col justify-between p-5 bg-[#092224]">
                  <img
                    src="https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=800&q=80"
                    alt="Kerala Backwaters, India"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c] via-[#071a1c]/40 to-transparent"></div>
                  
                  {/* Top Heart Badge */}
                  <div className="relative z-10 flex justify-end">
                    <button 
                      type="button"
                      aria-label="Save destination"
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <span className="text-base">♡</span>
                    </button>
                  </div>

                  {/* Bottom Destination Info & Action Button */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5 text-white font-bold text-lg font-serif">
                        <span className="material-symbols-outlined text-[#9ce062] text-[18px]">location_on</span>
                        <span>Kerala, India</span>
                      </div>
                      <span className="text-xs text-white/70 font-medium pl-6">
                        Nature, Backwaters, Relaxation
                      </span>
                    </div>
                    <Link
                      href="/planning"
                      className="w-10 h-10 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] flex items-center justify-center font-bold shadow-md hover:scale-110 transition-transform duration-200 shrink-0"
                      title="Plan a trip to Kerala"
                    >
                      <span>→</span>
                    </Link>
                  </div>
                </div>

                {/* 2. Jaipur, Rajasthan */}
                <div className="group relative h-[380px] sm:h-[420px] rounded-3xl overflow-hidden shadow-xl border border-white/10 flex flex-col justify-between p-5 bg-[#092224]">
                  <img
                    src="https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=800&q=80"
                    alt="Jaipur Heritage, Rajasthan"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c] via-[#071a1c]/40 to-transparent"></div>
                  
                  {/* Top Heart Badge */}
                  <div className="relative z-10 flex justify-end">
                    <button 
                      type="button"
                      aria-label="Save destination"
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <span className="text-base">♡</span>
                    </button>
                  </div>

                  {/* Bottom Destination Info & Action Button */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5 text-white font-bold text-lg font-serif">
                        <span className="material-symbols-outlined text-[#9ce062] text-[18px]">location_on</span>
                        <span>Jaipur, Rajasthan</span>
                      </div>
                      <span className="text-xs text-white/70 font-medium pl-6">
                        Heritage, Culture, History
                      </span>
                    </div>
                    <Link
                      href="/planning"
                      className="w-10 h-10 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] flex items-center justify-center font-bold shadow-md hover:scale-110 transition-transform duration-200 shrink-0"
                      title="Plan a trip to Jaipur"
                    >
                      <span>→</span>
                    </Link>
                  </div>
                </div>

                {/* 3. Manali, Himachal Pradesh */}
                <div className="group relative h-[380px] sm:h-[420px] rounded-3xl overflow-hidden shadow-xl border border-white/10 flex flex-col justify-between p-5 bg-[#092224]">
                  <img
                    src="https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80"
                    alt="Manali Himalayas, Himachal Pradesh"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c] via-[#071a1c]/40 to-transparent"></div>
                  
                  {/* Top Heart Badge */}
                  <div className="relative z-10 flex justify-end">
                    <button 
                      type="button"
                      aria-label="Save destination"
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <span className="text-base">♡</span>
                    </button>
                  </div>

                  {/* Bottom Destination Info & Action Button */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5 text-white font-bold text-lg font-serif">
                        <span className="material-symbols-outlined text-[#9ce062] text-[18px]">location_on</span>
                        <span>Manali, Himachal Pradesh</span>
                      </div>
                      <span className="text-xs text-white/70 font-medium pl-6">
                        Mountains, Adventure, Nature
                      </span>
                    </div>
                    <Link
                      href="/planning"
                      className="w-10 h-10 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] flex items-center justify-center font-bold shadow-md hover:scale-110 transition-transform duration-200 shrink-0"
                      title="Plan a trip to Manali"
                    >
                      <span>→</span>
                    </Link>
                  </div>
                </div>

                {/* 4. Goa, India */}
                <div className="group relative h-[380px] sm:h-[420px] rounded-3xl overflow-hidden shadow-xl border border-white/10 flex flex-col justify-between p-5 bg-[#092224]">
                  <img
                    src="https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80"
                    alt="Goa Beach, India"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c] via-[#071a1c]/40 to-transparent"></div>
                  
                  {/* Top Heart Badge */}
                  <div className="relative z-10 flex justify-end">
                    <button 
                      type="button"
                      aria-label="Save destination"
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <span className="text-base">♡</span>
                    </button>
                  </div>

                  {/* Bottom Destination Info & Action Button */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5 text-white font-bold text-lg font-serif">
                        <span className="material-symbols-outlined text-[#9ce062] text-[18px]">location_on</span>
                        <span>Goa, India</span>
                      </div>
                      <span className="text-xs text-white/70 font-medium pl-6">
                        Beaches, Relaxation, Adventure
                      </span>
                    </div>
                    <Link
                      href="/planning"
                      className="w-10 h-10 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] flex items-center justify-center font-bold shadow-md hover:scale-110 transition-transform duration-200 shrink-0"
                      title="Plan a trip to Goa"
                    >
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. "TAKE THE TRIP YOU'VE ALWAYS DREAMED OF" (Pinterest Reference Light Sand Section) */}
          <section className="w-full py-24 bg-[#f7f9f4] text-[#0a1c1d] relative overflow-hidden" id="experiences">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-14">
              {/* Section Header */}
              <div className="flex flex-col items-center text-center gap-2 max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
                  — Plan Your Trip —
                </span>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif text-[#071a1c] tracking-tight">
                  Take the Trip
                  <span className="block font-script text-5xl sm:text-6xl lg:text-7xl text-[#145e57] italic font-normal my-1">
                    You've Always Dreamed Of
                  </span>
                </h2>
                <p className="text-sm sm:text-base text-[#4a6360] max-w-xl">
                  Whether you're seeking adventure, relaxation, or cultural experiences, we have the perfect journey for you.
                </p>
              </div>

              {/* 3 Experience Cards with Centered Top Badges & Pill Buttons */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4">
                {/* Card 1: ADVENTURE */}
                <div className="group bg-white rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 border border-[#e2e8df] flex flex-col items-center text-center pb-8 relative">
                  {/* Photo Banner with Centered Overlapping Icon */}
                  <div className="relative w-full h-56 overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80"
                      alt="Adventure mountain hiker"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c]/80 via-transparent to-transparent"></div>
                  </div>

                  {/* Overlapping Centered Circle Badge */}
                  <div className="w-14 h-14 rounded-full bg-[#071a1c] text-[#9ce062] border-4 border-white shadow-xl flex items-center justify-center -mt-7 relative z-10">
                    <span className="material-symbols-outlined text-[24px]">landscape</span>
                  </div>

                  {/* Content & Pill CTA */}
                  <div className="px-6 pt-4 flex flex-col items-center gap-2.5 flex-1 justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold uppercase tracking-wider text-[#071a1c]">
                        Adventure
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4a6360] mt-1 max-w-xs">
                        Thrilling journeys, alpine hiking trails, and expeditions for adrenaline seekers.
                      </p>
                    </div>

                    <Link
                      href="/planning"
                      className="mt-6 px-6 py-2.5 rounded-full bg-[#c8f59d] hover:bg-[#9ce062] text-[#071a1c] font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 flex items-center gap-2"
                    >
                      <span>Choose Adventure</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>

                {/* Card 2: RELAXATION */}
                <div className="group bg-white rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 border border-[#e2e8df] flex flex-col items-center text-center pb-8 relative">
                  {/* Photo Banner */}
                  <div className="relative w-full h-56 overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80"
                      alt="Relaxing tropical resort sunset"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c]/80 via-transparent to-transparent"></div>
                  </div>

                  {/* Overlapping Centered Circle Badge */}
                  <div className="w-14 h-14 rounded-full bg-[#071a1c] text-[#9ce062] border-4 border-white shadow-xl flex items-center justify-center -mt-7 relative z-10">
                    <span className="material-symbols-outlined text-[24px]">wb_sunny</span>
                  </div>

                  {/* Content & Pill CTA */}
                  <div className="px-6 pt-4 flex flex-col items-center gap-2.5 flex-1 justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold uppercase tracking-wider text-[#071a1c]">
                        Relaxation
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4a6360] mt-1 max-w-xs">
                        Beach escapes, spa sanctuaries, and peaceful getaways designed to recharge.
                      </p>
                    </div>

                    <Link
                      href="/planning"
                      className="mt-6 px-6 py-2.5 rounded-full bg-[#c8f59d] hover:bg-[#9ce062] text-[#071a1c] font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 flex items-center gap-2"
                    >
                      <span>Choose Relaxation</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>

                {/* Card 3: CULTURE */}
                <div className="group bg-white rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 border border-[#e2e8df] flex flex-col items-center text-center pb-8 relative">
                  {/* Photo Banner */}
                  <div className="relative w-full h-56 overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=800&q=80"
                      alt="Ancient temple and heritage architecture"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071a1c]/80 via-transparent to-transparent"></div>
                  </div>

                  {/* Overlapping Centered Circle Badge */}
                  <div className="w-14 h-14 rounded-full bg-[#071a1c] text-[#9ce062] border-4 border-white shadow-xl flex items-center justify-center -mt-7 relative z-10">
                    <span className="material-symbols-outlined text-[24px]">account_balance</span>
                  </div>

                  {/* Content & Pill CTA */}
                  <div className="px-6 pt-4 flex flex-col items-center gap-2.5 flex-1 justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold uppercase tracking-wider text-[#071a1c]">
                        Culture
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4a6360] mt-1 max-w-xs">
                        Immerse yourself in local traditions, historic palaces, culinary trails, and heritage.
                      </p>
                    </div>

                    <Link
                      href="/planning"
                      className="mt-6 px-6 py-2.5 rounded-full bg-[#c8f59d] hover:bg-[#9ce062] text-[#071a1c] font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 flex items-center gap-2"
                    >
                      <span>Choose Culture</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. PERSONALIZED RECOMMENDATIONS SECTION (LIVE REAL DATA API SIMULATION) */}
          <CuratedRecommendations />

          {/* 5. HOW IT WORKS (EFFORTLESS LOGISTICS) */}
          <section className="w-full py-24 bg-white" id="how-it-works">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-14">
              <div className="flex flex-col items-center text-center gap-2 max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
                  Effortless Logistics
                </span>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif text-[#071a1c]">
                  Your trip. Simplified.
                </h2>
                <p className="text-sm sm:text-base text-[#4a6360]">
                  Four automated steps to transform a loose destination dream into a fully optimized holiday schedule.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
                <div className="bg-[#f7f9f4] p-6 rounded-3xl border border-[#e2e8df] flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center text-xl font-bold font-serif shadow-md">
                    01
                  </div>
                  <h4 className="font-bold text-base text-[#071a1c]">Tell Us About It</h4>
                  <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                    Enter your destination, dates, budget ceiling, and travel companions or general mood.
                  </p>
                </div>

                <div className="bg-[#f7f9f4] p-6 rounded-3xl border border-[#e2e8df] flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#0f4c47] text-[#9ce062] flex items-center justify-center text-xl font-bold font-serif shadow-md">
                    02
                  </div>
                  <h4 className="font-bold text-base text-[#071a1c]">Personalized Picks</h4>
                  <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                    TravelSensei cross-checks local venues, hidden spots, and verified reviews to pick matches.
                  </p>
                </div>

                <div className="bg-[#f7f9f4] p-6 rounded-3xl border border-[#e2e8df] flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#145e57] text-[#9ce062] flex items-center justify-center text-xl font-bold font-serif shadow-md">
                    03
                  </div>
                  <h4 className="font-bold text-base text-[#071a1c]">Generate Schedule</h4>
                  <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                    AI arranges an intelligent, low-fatigue agenda factoring in local transit and opening times.
                  </p>
                </div>

                <div className="bg-[#f7f9f4] p-6 rounded-3xl border border-[#e2e8df] flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#071a1c] text-[#9ce062] flex items-center justify-center text-xl font-bold font-serif shadow-md">
                    04
                  </div>
                  <h4 className="font-bold text-base text-[#071a1c]">Plan With Confidence</h4>
                  <p className="text-xs sm:text-sm text-[#4a6360] leading-relaxed">
                    Access clear interactive maps, weather forecasts, booking links, and transparent cost estimates.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 6. SMART DAY SCHEDULE SPLIT */}
          <section className="w-full py-24 bg-[#f7f9f4]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-7 order-2 lg:order-1">
                  <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col gap-6 border border-[#e2e8df]">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#edf2ea]">
                      <div className="flex items-center gap-2.5">
                        <span className="px-3 py-1 rounded-full bg-[#071a1c] text-[#9ce062] text-xs font-bold uppercase tracking-wider">
                          DAY 01
                        </span>
                        <h3 className="text-lg font-bold text-[#071a1c] font-serif">
                          Old City Heritage & Flavors
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-[#4a6360]">
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px] text-[#0f4c47]">directions_walk</span>
                          4.2 km total
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px] text-[#0f4c47]">battery_charging_full</span>
                          Low Fatigue
                        </span>
                      </div>
                    </div>

                    <div className="relative pl-6 space-y-4 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-[#edf2ea]">
                      <div className="relative flex items-start gap-4">
                        <div className="absolute -left-[30px] w-6 h-6 rounded-full bg-[#0f4c47] text-white flex items-center justify-center text-[12px] shadow-sm">
                          <span className="material-symbols-outlined text-[14px]">restaurant</span>
                        </div>
                        <div className="flex-1 bg-[#f7f9f4] p-3.5 rounded-2xl flex items-center justify-between">
                          <div>
                            <span className="text-[10.5px] font-bold text-[#0f4c47] tracking-wider uppercase">09:00 AM • Breakfast</span>
                            <h5 className="text-sm font-bold text-[#071a1c]">Minerva Coffee House</h5>
                            <p className="text-xs text-[#4a6360]">Crisp ghee dosa & classic South Indian filter coffee</p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-white rounded-lg text-[#071a1c] shadow-xs">₹250 pp</span>
                        </div>
                      </div>

                      <div className="relative flex items-start gap-4">
                        <div className="absolute -left-[30px] w-6 h-6 rounded-full bg-[#0f4c47] text-white flex items-center justify-center text-[12px] shadow-sm">
                          <span className="material-symbols-outlined text-[14px]">photo_camera</span>
                        </div>
                        <div className="flex-1 bg-[#f7f9f4] p-3.5 rounded-2xl flex items-center justify-between">
                          <div>
                            <span className="text-[10.5px] font-bold text-[#0f4c47] tracking-wider uppercase">10:00 AM • Sightseeing</span>
                            <h5 className="text-sm font-bold text-[#071a1c]">Charminar & Laad Bazaar</h5>
                            <p className="text-xs text-[#4a6360]">Heritage exploration and lac bangles craftsmanship</p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-white rounded-lg text-[#071a1c] shadow-xs">₹40 ticket</span>
                        </div>
                      </div>

                      <div className="relative flex items-start gap-4">
                        <div className="absolute -left-[30px] w-6 h-6 rounded-full bg-[#0a7ea4] text-white flex items-center justify-center text-[12px] shadow-sm">
                          <span className="material-symbols-outlined text-[14px]">lunch_dining</span>
                        </div>
                        <div className="flex-1 bg-[#f7f9f4] p-3.5 rounded-2xl flex items-center justify-between">
                          <div>
                            <span className="text-[10.5px] font-bold text-[#0a7ea4] tracking-wider uppercase">12:30 PM • Famous Lunch</span>
                            <h5 className="text-sm font-bold text-[#071a1c]">Hotel Shadab</h5>
                            <p className="text-xs text-[#4a6360]">Authentic Mutton Dum Biryani with mirchi ka salan</p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-white rounded-lg text-[#071a1c] shadow-xs">₹450 pp</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-4 order-1 lg:order-2">
                  <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
                    Smart Schedules
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-bold font-serif text-[#071a1c] leading-tight">
                    An itinerary that actually fits your trip.
                  </h2>
                  <p className="text-sm sm:text-base text-[#4a6360] leading-relaxed">
                    No more rushing across town during peak rush hours or discovering closed gates. TravelSensei groups points of interest sequentially along physical traffic corridors, inserting realistic 30-minute buffers.
                  </p>
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                      <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                      <span>Dynamic opening/closing hours verification</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                      <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                      <span>Predictive pedestrian walking fatigue index</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[#071a1c] font-medium text-sm">
                      <span className="material-symbols-outlined text-[#0f4c47] text-[20px]">check_circle</span>
                      <span>Automatic wet-weather backup suggestions</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 7. ALL-IN-ONE TRAVEL SUITE */}
          <section className="w-full py-20 bg-white" id="suite">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-12">
              <div className="flex flex-col items-center text-center gap-2 max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
                  Full Travel Stack
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold font-serif text-[#071a1c]">
                  Everything you need. One travel assistant.
                </h2>
                <p className="text-sm sm:text-base text-[#4a6360]">
                  Connect every piece of your journey into a cohesive command center without tab jumping.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">flight</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Flights</span>
                  <span className="text-[11px] text-[#4a6360]">Live fares & tracker</span>
                </div>

                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">train</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Trains</span>
                  <span className="text-[11px] text-[#4a6360]">PNR & berth status</span>
                </div>

                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">hotel</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Hotels</span>
                  <span className="text-[11px] text-[#4a6360]">Boutique & luxury</span>
                </div>

                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">map</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Maps & GPS</span>
                  <span className="text-[11px] text-[#4a6360]">Offline route sync</span>
                </div>

                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">sunny</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Weather</span>
                  <span className="text-[11px] text-[#4a6360]">Hourly forecasts</span>
                </div>

                <div className="bg-[#f7f9f4] p-5 rounded-2xl flex flex-col items-center text-center gap-2 hover:bg-[#edf3eb] transition-colors border border-[#e2e8df]">
                  <div className="w-11 h-11 rounded-full bg-[#071a1c] text-[#9ce062] flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">currency_exchange</span>
                  </div>
                  <span className="text-sm font-bold text-[#071a1c]">Currency</span>
                  <span className="text-[11px] text-[#4a6360]">Real-time rates</span>
                </div>
              </div>
            </div>
          </section>

          {/* 8. TRAVELER STORIES & TESTIMONIALS */}
          <section className="w-full py-24 bg-[#f7f9f4]" id="reviews">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-12">
              <div className="flex flex-col items-center text-center gap-3 max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#0f4c47]">
                  Traveler Stories
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold font-serif text-[#071a1c]">
                  Travel experiences from real travelers.
                </h2>
                <p className="text-sm sm:text-base text-[#4a6360]">
                  See how fellow globetrotters eliminated the headache of spreadsheet planning.
                </p>

                {/* Interactive CTA to leave / edit review */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setIsReviewModalOpen(true)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#071a1c] hover:bg-[#0f4c47] text-[#9ce062] font-bold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
                  >
                    {userReview ? (
                      <>
                        <Edit3 className="w-4 h-4" />
                        <span>Edit Your Review</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Share Your Experience</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Dynamic Reviews Container */}
              {isLoadingReviews ? (
                /* Loading Skeleton Grid */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[1, 2, 3].map((skeletonId) => (
                    <div
                      key={skeletonId}
                      className="bg-white p-7 rounded-3xl shadow-sm border border-[#e2e8df] flex flex-col justify-between gap-6 animate-pulse"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <div key={s} className="w-4 h-4 rounded bg-slate-200" />
                          ))}
                        </div>
                        <div className="h-4 bg-slate-200 rounded w-full" />
                        <div className="h-4 bg-slate-200 rounded w-4/5" />
                        <div className="h-4 bg-slate-100 rounded w-2/3" />
                      </div>
                      <div className="flex items-center gap-3 pt-4 border-t border-[#edf2ea]">
                        <div className="w-10 h-10 rounded-full bg-slate-200" />
                        <div className="flex flex-col gap-1.5 flex-1">
                          <div className="h-3.5 bg-slate-200 rounded w-28" />
                          <div className="h-3 bg-slate-100 rounded w-36" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : reviews.length > 0 ? (
                /* Real Reviews Grid */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {reviews.map((rev, idx) => {
                    const isMyReview = currentUser && rev.user_id === currentUser.id;
                    const avatarPalettes = [
                      "bg-[#071a1c] text-[#9ce062]",
                      "bg-[#0f4c47] text-[#9ce062]",
                      "bg-[#145e57] text-[#9ce062]",
                    ];
                    const avatarStyle = avatarPalettes[idx % avatarPalettes.length];

                    // Compute reviewer name with author and session fallback (avoiding emails)
                    const rawName =
                      rev.user?.full_name?.trim() ||
                      (isMyReview ? currentUser?.full_name?.trim() : null) ||
                      "Traveler";
                    const name = rawName.includes("@") ? "Traveler" : rawName;
                    const nameParts = name.split(" ").filter(Boolean);
                    const initials =
                      nameParts.length >= 2
                        ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
                        : name.slice(0, 2).toUpperCase();

                    // Format review date
                    let formattedDate = "";
                    if (rev.created_at) {
                      try {
                        const d = new Date(rev.created_at);
                        if (!isNaN(d.getTime())) {
                          formattedDate = d.toLocaleDateString("en-US", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          });
                        }
                      } catch {
                        formattedDate = "";
                      }
                    }

                    return (
                      <div
                        key={rev.id}
                        className="bg-white p-7 rounded-3xl shadow-md flex flex-col justify-between gap-6 border border-[#e2e8df] relative group hover:border-[#0f4c47]/30 transition-all"
                      >
                        {isMyReview && (
                          <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#edf3eb] text-[#0f4c47] text-[10px] font-bold border border-[#d3e3cd]">
                            <span>Your Review</span>
                          </div>
                        )}

                        <div className="flex flex-col gap-3">
                          <div className="flex text-amber-400 text-sm gap-1">
                            {[1, 2, 3, 4, 5].map((starNum) => (
                              <Star
                                key={starNum}
                                className={`w-4 h-4 ${
                                  starNum <= rev.rating
                                    ? "text-amber-400 fill-amber-400"
                                    : "text-slate-200"
                                }`}
                              />
                            ))}
                          </div>
                          <p className="text-sm text-[#4a6360] italic leading-relaxed">
                            "{rev.comment}"
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-[#edf2ea]">
                          <div className="flex items-center gap-3">
                            {rev.user?.avatar_url ? (
                              <img
                                src={rev.user.avatar_url}
                                alt={name}
                                className="w-10 h-10 rounded-full object-cover border border-[#edf2ea]"
                              />
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-full ${avatarStyle} font-bold flex items-center justify-center text-xs shadow-sm`}
                              >
                                {initials}
                              </div>
                            )}
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-[#071a1c]">
                                {name}
                              </span>
                              {formattedDate && (
                                <span className="text-xs text-[#4a6360]">
                                  {formattedDate}
                                </span>
                              )}
                            </div>
                          </div>

                          {isMyReview && (
                            <button
                              type="button"
                              onClick={() => setIsReviewModalOpen(true)}
                              className="p-2 rounded-xl text-[#0f4c47] hover:bg-[#edf3eb] transition-colors cursor-pointer"
                              title="Edit your review"
                              aria-label="Edit your review"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Empty State when no reviews exist yet */
                <div className="bg-white p-10 rounded-3xl shadow-sm border border-[#e2e8df] flex flex-col items-center text-center gap-4 max-w-lg mx-auto">
                  <div className="w-14 h-14 rounded-2xl bg-[#edf3eb] text-[#0f4c47] flex items-center justify-center">
                    <Sparkles className="w-7 h-7" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-bold text-[#071a1c]">
                      Be the first to share your story!
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4a6360]">
                      Have you planned a trip using TravelSensei? Share your experience with our community of travelers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsReviewModalOpen(true)}
                    className="px-6 py-2.5 rounded-xl bg-[#071a1c] hover:bg-[#0f4c47] text-[#9ce062] font-bold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer mt-1"
                  >
                    Write a Review
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 9. "GET MORE TRAVEL INSPIRATION" NEWSLETTER BANNER (Pinterest Reference Banner) */}
          <section className="w-full py-10 bg-white">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
              <div className="bg-[#071a1c] rounded-3xl p-8 sm:p-12 text-white shadow-2xl border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-8">
                {/* Left: Passport Icon + Script Headline */}
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-[#092224] border border-white/15 flex items-center justify-center text-[#9ce062] shrink-0 shadow-lg">
                    <span className="material-symbols-outlined text-[32px]">menu_book</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-script text-3xl sm:text-4xl text-[#9ce062] font-normal leading-none">
                      Get More Travel
                    </span>
                    <span className="font-serif text-2xl sm:text-3xl text-white font-bold leading-tight">
                      Inspiration
                    </span>
                  </div>
                </div>

                {/* Center: Brief text */}
                <p className="text-xs sm:text-sm text-white/75 max-w-sm text-center lg:text-left">
                  Subscribe to our curated newsletter for exclusive destinations, hidden travel gems, and AI itinerary tips.
                </p>

                {/* Right: Email Input & Lime Pill Button */}
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    alert("Thank you for subscribing to TravelSensei updates!");
                  }} 
                  className="flex flex-col sm:flex-row items-center gap-2.5 w-full lg:w-auto"
                >
                  <input
                    type="email"
                    placeholder="Your email address"
                    required
                    className="h-12 px-5 rounded-full bg-white text-[#071a1c] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#9ce062] w-full sm:w-72 shadow-inner"
                  />
                  <button
                    type="submit"
                    className="h-12 px-7 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-sm shadow-md transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Join Now</span>
                    <span>→</span>
                  </button>
                </form>
              </div>
            </div>
          </section>

          {/* 10. TRUST BADGES STRIP (Pinterest Reference Bottom Strip) */}
          <section className="w-full py-12 bg-[#f7f9f4] border-t border-[#e2e8df]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-6 sm:gap-8 text-center divide-y md:divide-y-0 md:divide-x divide-[#e2e8df]">
                {/* 1. Trusted Trips */}
                <div className="flex flex-col items-center gap-2 pt-4 md:pt-0">
                  <div className="w-10 h-10 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">flight</span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
                    Trusted Trips
                  </h5>
                  <span className="text-xs text-[#4a6360]">Safe, secure & reliable travel.</span>
                </div>

                {/* 2. Best Price */}
                <div className="flex flex-col items-center gap-2 pt-4 md:pt-0 md:pl-6">
                  <div className="w-10 h-10 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">verified</span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
                    Best Price
                  </h5>
                  <span className="text-xs text-[#4a6360]">Great value for your money.</span>
                </div>

                {/* 3. Expert Guides */}
                <div className="flex flex-col items-center gap-2 pt-4 md:pt-0 md:pl-6">
                  <div className="w-10 h-10 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">pin_drop</span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
                    Expert Guides
                  </h5>
                  <span className="text-xs text-[#4a6360]">Local experts, real experiences.</span>
                </div>

                {/* 4. 24/7 Support */}
                <div className="flex flex-col items-center gap-2 pt-4 md:pt-0 md:pl-6">
                  <div className="w-10 h-10 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">support_agent</span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
                    24/7 Support
                  </h5>
                  <span className="text-xs text-[#4a6360]">We're here whenever you need.</span>
                </div>

                {/* 5. Sustainable Travel */}
                <div className="flex flex-col items-center gap-2 pt-4 md:pt-0 md:pl-6 col-span-2 md:col-span-1">
                  <div className="w-10 h-10 rounded-full bg-[#0f4c47]/10 text-[#0f4c47] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">eco</span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#071a1c]">
                    Sustainable Travel
                  </h5>
                  <span className="text-xs text-[#4a6360]">Better for you, better for earth.</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* FOOTER — Pinterest Reference Deep Forest Layout */}
      <footer className="w-full bg-[#051416] text-white/80 border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
            {/* Col 1: Brand & Social */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <Link href="/" className="inline-flex items-center">
                <TravelSenseiLogo className="h-9" theme="dark" />
              </Link>
              <p className="text-xs sm:text-sm text-white/70 max-w-sm leading-relaxed">
                Explore the world with us and create memories that last a lifetime. Intelligent, multi-city AI travel architecture at your fingertips.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <span className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">f</span>
                <span className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">📷</span>
                <span className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">▶</span>
                <span className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">𝕏</span>
                <span className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">📍</span>
              </div>
            </div>

            {/* Col 2: Quick Links */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-white font-serif">Quick Links</span>
              <nav className="flex flex-col gap-2">
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#">Home</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Destinations</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#how-it-works">About Us</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#suite">Services</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#reviews">Community</a>
                <Link className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="/planning">Plan Trip</Link>
              </nav>
            </div>

            {/* Col 3: Popular Destinations */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-white font-serif">Popular Destinations</span>
              <nav className="flex flex-col gap-2">
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Bali, Indonesia</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Costa Rica</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Machu Picchu, Peru</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Bora Bora</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Hyderabad</a>
                <a className="text-xs sm:text-sm text-white/70 hover:text-white transition-colors" href="#destinations">Kerala Backwaters</a>
              </nav>
            </div>

            {/* Col 4: Contact & CTA */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-white font-serif">Contact Us</span>
              <div className="flex flex-col gap-2 text-xs sm:text-sm text-white/70">
                <p>📞 +1 (555) 123-4567</p>
                <p>✉️ support@travelsensei.com</p>
                <p>📍 123 Travel Way, San Francisco, CA</p>
              </div>
              <div className="pt-2">
                <Link
                  href="/planning"
                  className="h-10 px-5 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-xs sm:text-sm shadow-md inline-flex items-center gap-2 transition-all hover:scale-105"
                >
                  <span>Plan Your Trip</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50 border-t border-white/10">
            <p>© 2026 TravelSensei Inc. All rights reserved.</p>
            <p>Designed with Wanderly travel aesthetic for next-gen exploration.</p>
          </div>
        </div>
      </footer>

      {/* Website Review / Feedback Modal */}
      <WebsiteReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        isAuthenticated={isAuthenticated}
        initialReview={userReview}
        onSuccess={() => {
          fetchWebsiteReviews();
        }}
      />
    </div>
  );
}

