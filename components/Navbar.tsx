"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { fetchJsonCached } from "@/lib/client/fetchCache";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu as MenuIcon,
  X as CloseIcon,
  Compass,
} from "lucide-react";
import TravelSenseiLogo from "@/components/TravelSenseiLogo";
import AccountMenu from "@/components/auth/AccountMenu";

export interface NavbarProps {
  activeNav?: string;
  setActiveNav?: (id: string) => void;
  isAuthenticated?: boolean | null;
  currentUser?: {
    id: string;
    email: string;
    full_name?: string | null;
  } | null;
  onLogoutSuccess?: () => void;
}

export default function Navbar({
  activeNav = "home",
  setActiveNav,
  isAuthenticated: propIsAuthenticated,
  currentUser: propCurrentUser,
  onLogoutSuccess,
}: NavbarProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Fallback internal auth checking if not supplied via props
  const [internalAuth, setInternalAuth] = useState<boolean | null>(null);
  const [internalUser, setInternalUser] = useState<{
    id: string;
    email: string;
    full_name?: string | null;
  } | null>(null);

  const isAuth = propIsAuthenticated !== undefined ? propIsAuthenticated : internalAuth;
  const user = propCurrentUser !== undefined ? propCurrentUser : internalUser;

  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (propIsAuthenticated === undefined) {
      let isMounted = true;
      async function checkAuth() {
        try {
          const res = await fetchJsonCached<{ success?: boolean; user?: { id: string; email: string; full_name?: string | null } }>(
            "/api/auth/me",
            30000
          );
          if (!isMounted) return;
          if (res.ok && res.data?.success && res.data?.user) {
            setInternalAuth(true);
            setInternalUser(res.data.user);
            return;
          }
          setInternalAuth(false);
          setInternalUser(null);
        } catch {
          if (!isMounted) return;
          setInternalAuth(false);
          setInternalUser(null);
        }
      }
      checkAuth();
      return () => {
        isMounted = false;
      };
    }
  }, [propIsAuthenticated]);

  // Click outside and Escape key handling to close mobile drawer
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(target) &&
        !(event.target as HTMLElement).closest("#mobile-menu-toggle")
      ) {
        setIsMobileMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleNavClick = (id: string, href: string) => {
    if (setActiveNav) {
      setActiveNav(id);
    }
    setIsMobileMenuOpen(false);
  };

  const navLinks = [
    { id: "home", label: "Home", href: pathname === "/" ? "#" : "/" },
    { id: "destinations", label: "Explore", href: pathname === "/" ? "#destinations" : "/#destinations" },
    { id: "planning", label: "Plan Trip", href: "/planning" },
    { id: "services", label: "Travel Service", href: "/services" },
    { id: "how-it-works", label: "How It Works", href: pathname === "/" ? "#how-it-works" : "/#how-it-works" },
    { id: "experiences", label: "Features", href: pathname === "/" ? "#experiences" : "/#experiences" },
    ...(isAuth ? [{ id: "my-trips", label: "My Trips", href: "/my-trips" }] : []),
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#071a1c]/95 backdrop-blur-xl border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.5)] transition-all">
      <div className="h-[76px] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex items-center justify-between">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={() => {
            setIsMobileMenuOpen(false);
          }}
          className="inline-flex items-center hover:opacity-95 transition-opacity"
        >
          <TravelSenseiLogo className="h-9 sm:h-10" theme="dark" />
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7 relative">
          {navLinks.map((item) => {
            const isActive =
              activeNav === item.id ||
              (item.id === "services" && pathname.startsWith("/services"));
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={item.href === "/planning" || item.href === "/my-trips" ? false : undefined}
                onClick={() => handleNavClick(item.id, item.href)}
                className={`text-[14.5px] font-medium transition-colors duration-200 relative py-1 ${
                  isActive
                    ? "text-white font-semibold"
                    : "text-white/75 hover:text-white"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-[-4px] left-0 right-0 h-[2px] bg-[#9ce062] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Side Actions & Authentication */}
        <div className="flex items-center gap-3">
          {isAuth ? (
            <>
              <Link
                className="hidden sm:inline-flex h-[42px] px-5 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-[14px] shadow-md hover:shadow-lg transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] items-center gap-2"
                href="/planning"
                prefetch={false}
              >
                <span>Plan Trip</span>
                <span className="text-sm font-extrabold">→</span>
              </Link>
              <AccountMenu
                user={user}
                onLogoutSuccess={() => {
                  if (onLogoutSuccess) {
                    onLogoutSuccess();
                  } else {
                    setInternalAuth(false);
                    setInternalUser(null);
                  }
                }}
                className="text-white"
              />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-white/80 hover:text-white px-3.5 py-2 rounded-full text-[14px] font-semibold transition-colors"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="hidden sm:inline-flex text-white/90 hover:text-white px-4 py-2 rounded-full border border-white/20 hover:border-white/40 text-[13.5px] font-semibold transition-colors"
              >
                Sign Up
              </Link>
              <Link
                href="/planning"
                prefetch={false}
                className="h-[42px] px-5 rounded-full bg-[#9ce062] hover:bg-[#8eed5e] text-[#071a1c] font-bold text-[14px] shadow-md hover:shadow-lg transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] flex items-center gap-2"
              >
                <span>Plan Trip</span>
                <span className="text-sm font-extrabold">→</span>
              </Link>
            </>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            id="mobile-menu-toggle"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="lg:hidden w-[40px] h-[40px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors ml-1 border border-white/15 cursor-pointer"
            aria-label="Toggle Navigation Menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <CloseIcon className="w-5 h-5 text-white" />
            ) : (
              <MenuIcon className="w-5 h-5 text-white" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer Navigation */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            ref={mobileMenuRef}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="lg:hidden border-t border-white/10 bg-[#071a1c]/98 backdrop-blur-2xl px-5 py-5 flex flex-col gap-2.5 shadow-2xl text-white max-h-[calc(100vh-80px)] overflow-y-auto"
          >
            {/* Mobile Nav Links */}
            {navLinks.map((item) => {
              const isActive =
                activeNav === item.id ||
                (item.id === "services" && pathname.startsWith("/services"));
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => handleNavClick(item.id, item.href)}
                  className={`py-2 px-3.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#9ce062]/15 text-[#9ce062] font-semibold"
                      : "text-white/80 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            {/* Mobile User & Action Area */}
            <div className="pt-3 mt-1 border-t border-white/10 flex flex-col gap-2.5">
              {isAuth ? (
                <>
                  <div className="px-3.5 py-2.5 bg-white/5 rounded-xl flex flex-col gap-0.5 text-left border border-white/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                      Signed in as
                    </span>
                    {user?.full_name && (
                      <span className="text-xs font-bold text-white truncate">
                        {user.full_name}
                      </span>
                    )}
                    <span className="text-[11px] text-white/70 truncate">
                      {user?.email}
                    </span>
                  </div>
                  <Link
                    href="/planning"
                    prefetch={false}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="h-11 px-4 rounded-full bg-[#9ce062] text-[#071a1c] font-bold text-sm shadow-md flex items-center justify-center gap-2"
                  >
                    <span>Plan Your Trip</span>
                    <span>→</span>
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/my-trips"
                      prefetch={false}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="py-2.5 px-3 rounded-xl bg-white/10 text-white font-semibold text-xs text-center border border-white/15 flex items-center justify-center gap-1.5"
                    >
                      <Compass className="w-4 h-4 text-[#9ce062]" />
                      <span>My Trips</span>
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await fetch("/api/auth/logout", { method: "POST" });
                          if (onLogoutSuccess) {
                            onLogoutSuccess();
                          } else {
                            setInternalAuth(false);
                            setInternalUser(null);
                          }
                          setIsMobileMenuOpen(false);
                          window.location.href = "/";
                        } catch (err) {
                          console.error("Logout failed:", err);
                        }
                      }}
                      className="py-2.5 px-3 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 font-semibold text-xs text-center border border-rose-500/30"
                    >
                      Log out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="py-2.5 px-4 rounded-full bg-white/10 text-white font-semibold text-xs text-center border border-white/15"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="py-2.5 px-4 rounded-full bg-white/20 text-white font-semibold text-xs text-center border border-white/25"
                    >
                      Sign Up
                    </Link>
                  </div>
                  <Link
                    href="/planning"
                    prefetch={false}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="h-11 px-4 rounded-full bg-[#9ce062] text-[#071a1c] font-bold text-sm shadow-md flex items-center justify-center gap-2"
                  >
                    <span>Plan Your Trip</span>
                    <span>→</span>
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
