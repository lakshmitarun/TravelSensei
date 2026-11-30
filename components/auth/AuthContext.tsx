"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { AuthStatus, AuthUser } from "@/lib/auth/serverSession";

export interface AuthContextValue {
  status: AuthStatus;
  isAuthenticated: boolean | null;
  user: AuthUser | null;
  refreshAuth: () => Promise<void>;
  setAuthenticatedUser: (user: AuthUser) => void;
  setUnauthenticated: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  initialStatus: Exclude<AuthStatus, "loading">;
  initialUser: AuthUser | null;
  children: React.ReactNode;
}

export function AuthProvider({
  initialStatus,
  initialUser,
  children,
}: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(initialStatus);
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);

  const refreshAuth = useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const promise = (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data?.user) {
          setStatus("authenticated");
          setUser(data.user as AuthUser);
          return;
        }
        setStatus("unauthenticated");
        setUser(null);
      } catch {
        setStatus("unauthenticated");
        setUser(null);
      } finally {
        inFlightRefreshRef.current = null;
      }
    })();

    inFlightRefreshRef.current = promise;
    return promise;
  }, []);

  const setAuthenticatedUser = useCallback((nextUser: AuthUser) => {
    setUser(nextUser);
    setStatus("authenticated");
  }, []);

  const setUnauthenticated = useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  // Single persistent Supabase auth listener for client-side sign-out / token refresh events
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUnauthenticated();
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        void refreshAuth();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshAuth, setUnauthenticated]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      isAuthenticated:
        status === "loading" ? null : status === "authenticated",
      user,
      refreshAuth,
      setAuthenticatedUser,
      setUnauthenticated,
    }),
    [status, user, refreshAuth, setAuthenticatedUser, setUnauthenticated]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      status: "loading",
      isAuthenticated: null,
      user: null,
      refreshAuth: async () => {},
      setAuthenticatedUser: () => {},
      setUnauthenticated: () => {},
    };
  }
  return ctx;
}
