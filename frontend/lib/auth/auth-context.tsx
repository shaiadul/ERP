"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "@/lib/api/auth";
import {
  clearStoredSession,
  loadStoredSession,
  registerUnauthorizedHandler,
  saveStoredSession,
} from "@/lib/api/client";
import type { ErpRole, LoginRequest, UserDto } from "@/lib/types/erp";

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<UserDto>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  hasRole: (role: ErpRole) => boolean;
  hasAnyRole: (...roles: ErpRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const session = loadStoredSession();
    if (!session) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      clearStoredSession();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refreshUser();
    });
  }, [refreshUser]);

  useEffect(() => {
    return registerUnauthorizedHandler(() => {
      setUser(null);
    });
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const res = await authApi.login(credentials);
    saveStoredSession(res);
    setUser(res.user);
    return res.user;
  }, []);

  const hasRole = useCallback(
    (role: ErpRole) => Boolean(user?.roles.includes(role)),
    [user]
  );

  const hasAnyRole = useCallback(
    (...roles: ErpRole[]) => {
      if (!user) return false;
      if (user.roles.includes("Admin")) return true;
      return roles.some((r) => user.roles.includes(r));
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshUser,
      hasRole,
      hasAnyRole,
    }),
    [user, isLoading, login, logout, refreshUser, hasRole, hasAnyRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
