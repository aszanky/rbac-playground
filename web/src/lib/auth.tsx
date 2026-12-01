import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./api.js";
import type { Me } from "./types.js";

interface AuthValue {
  user: Me["user"] | null;
  roles: Me["roles"];
  permissions: string[];
  isAdmin: boolean;
  loading: boolean;
  failed: boolean;
  can: (permission: string) => boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      try {
        return await api.me();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const logout = useCallback(async () => {
    await api.logout();
    queryClient.setQueryData<Me | null>(["me"], null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== "me",
    });
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const can = useCallback(
    (permission: string) => {
      const me = query.data;
      return Boolean(me && (me.isAdmin || me.permissions.includes(permission)));
    },
    [query.data],
  );

  const value = useMemo<AuthValue>(
    () => ({
      user: query.data?.user ?? null,
      roles: query.data?.roles ?? [],
      permissions: query.data?.permissions ?? [],
      isAdmin: query.data?.isAdmin ?? false,
      loading: query.isPending,
      failed: query.isError,
      can,
      logout,
      refresh,
    }),
    [query.data, query.isPending, query.isError, can, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}

export function loginHref(returnTo: string): string {
  return "/api/auth/login?returnTo=" + encodeURIComponent(returnTo);
}
