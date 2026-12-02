"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { loginRequest } from "./api";
import type { UserMe } from "./types";

interface AuthState {
  token: string | null;
  user: UserMe | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<UserMe>;
  logout: () => void;
}

const TOKEN_KEY = "ks_token";
const USER_KEY = "ks_user";

const AuthContext = createContext<AuthState | null>(null);

function syncAuthCookies(token: string | null, role: string | null): void {
  if (typeof document === "undefined") return;
  if (token && role) {
    document.cookie = `ks_token=${encodeURIComponent(token)}; Path=/; Max-Age=3600; SameSite=Lax`;
    document.cookie = `ks_role=${encodeURIComponent(role)}; Path=/; Max-Age=3600; SameSite=Lax`;
  } else {
    document.cookie = "ks_token=; Path=/; Max-Age=0; SameSite=Lax";
    document.cookie = "ks_role=; Path=/; Max-Age=0; SameSite=Lax";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserMe | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      const savedUser = localStorage.getItem(USER_KEY);
      if (savedToken && savedUser) {
        const parsed = JSON.parse(savedUser) as UserMe;
        setToken(savedToken);
        setUser(parsed);
        syncAuthCookies(savedToken, parsed.peran);
      }
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } finally {
      setReady(true);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<UserMe> => {
    const res = await loginRequest(email, password);
    setToken(res.access_token);
    setUser(res.pengguna);
    localStorage.setItem(TOKEN_KEY, res.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.pengguna));
    syncAuthCookies(res.access_token, res.pengguna.peran);
    return res.pengguna;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    syncAuthCookies(null, null);
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus dipanggil di dalam AuthProvider.");
  }
  return ctx;
}
