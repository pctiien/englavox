"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { getMe, googleLogin, logout as apiLogout } from "./api";
import {
  getAccessToken,
  setAccessToken,
  setOnAuthLost,
  silentRefresh,
} from "@/shared/api/client";
import type { Account } from "@/shared/types";

interface AuthContextValue {
  ready: boolean;
  token: string | null;
  account: Account | null;
  accountLoading: boolean;
  loginWithGoogle: (idToken: string, deviceFingerprint: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const mounted = useRef(true);

  const refreshAccount = useCallback(async () => {
    if (!getAccessToken()) return;
    setAccountLoading(true);
    try {
      const me = await getMe();
      if (mounted.current) setAccount(me);
    } catch {
      /* ignore: 401 handler will log out */
    } finally {
      if (mounted.current) setAccountLoading(false);
    }
  }, []);

  // On mount: try silent refresh so a page reload keeps the session.
  // Uses a module-level in-flight promise so React Strict Mode's double effect
  // (dev) and concurrent callers share one refresh request (single-use jti).
  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    (async () => {
      const token = await silentRefresh();
      if (!cancelled && token) {
        setAccessToken(token);
        setToken(token);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, []);

  // Load account when token becomes available.
  useEffect(() => {
    if (token) void refreshAccount();
  }, [token, refreshAccount]);

  // When auth is lost (refresh failed), clear state and go to /login.
  useEffect(() => {
    setOnAuthLost(() => {
      setAccessToken(null);
      setToken(null);
      setAccount(null);
      router.push("/login");
    });
    return () => setOnAuthLost(null);
  }, [router]);

  const loginWithGoogle = useCallback(
    async (idToken: string, deviceFingerprint: string) => {
      const res = await googleLogin(idToken, deviceFingerprint);
      setAccessToken(res.access_token);
      setToken(res.access_token);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      /* ignore */
    }
    setAccessToken(null);
    setToken(null);
    setAccount(null);
    router.push("/");
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      token,
      account,
      accountLoading,
      loginWithGoogle,
      logout,
      refreshAccount,
    }),
    [ready, token, account, accountLoading, loginWithGoogle, logout, refreshAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useRequireAuth() {
  const { ready, token } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !token) router.replace("/login");
  }, [ready, token, router]);
  return { ready, token };
}
