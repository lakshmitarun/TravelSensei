"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Compass, Loader2, User } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";

export interface AccountMenuProps {
  user: {
    id: string;
    email: string;
    full_name?: string | null;
  } | null;
  onLogoutSuccess?: () => void;
  className?: string;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function AccountMenu({
  user,
  onLogoutSuccess,
  className = "",
  isOpen: controlledOpen,
  onOpenChange,
}: AccountMenuProps) {
  const router = useRouter();
  const { setUnauthenticated } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else {
      setInternalOpen(nextOpen);
    }
  };

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (res.ok) {
        setIsOpen(false);
        setUnauthenticated();
        if (onLogoutSuccess) {
          onLogoutSuccess();
        }
        window.location.assign("/");
      }
    } catch (err) {
      console.error("Logout request failed:", err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef}>
      {/* Trigger Button (Profile Icon) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-[40px] h-[40px] rounded-full bg-white/10 hover:bg-[#9ce062] text-white hover:text-[#071a1c] border border-white/20 flex items-center justify-center cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-[#9ce062]"
        title="My Trips & Account"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="User account menu"
      >
        <span className="material-symbols-outlined text-[20px]">person</span>
      </button>

      {/* Popover / Dropdown Menu */}
      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] rounded-2xl bg-white border border-[#071a1c]/15 shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* User Info Header */}
          <div className="px-4 py-3 border-b border-[#071a1c]/10 flex flex-col gap-0.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#071a1c]/60">
              Signed in as
            </span>
            {user?.full_name && (
              <span className="text-sm font-bold text-[#071a1c] truncate">
                {user.full_name}
              </span>
            )}
            <span className="text-xs text-[#071a1c]/70 truncate font-medium">
              {user?.email || "User Account"}
            </span>
          </div>

          {/* Menu Items */}
          <div className="py-1">
            <Link
              href="/my-trips"
              prefetch={false}
              onClick={() => setIsOpen(false)}
              role="menuitem"
              className="flex items-center gap-2.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#071a1c] hover:bg-[#f7f9f4] hover:text-[#0f4c47] transition-colors"
            >
              <Compass className="w-4 h-4 text-[#0f4c47]" />
              <span>My Trips</span>
            </Link>
          </div>

          {/* Divider & Logout Action */}
          <div className="pt-1 border-t border-[#071a1c]/10">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              role="menuitem"
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isLoggingOut ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Logging out...</span>
                </>
              ) : (
                <>
                  <LogOut className="w-4 h-4" />
                  <span>Log out</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
