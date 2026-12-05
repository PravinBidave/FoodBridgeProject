import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { apiGet } from "@/lib/api";
import { dashboardPath, type Me, type Role } from "@/lib/types";

/** Clerk session token getter for the typed fetch layer. */
export function useToken(): () => Promise<string | null> {
  const { getToken } = useAuth();
  return getToken;
}

/** The signed-in app user (role + profile) from GET /api/me — shared across the app. */
export function useMe() {
  const { isSignedIn } = useAuth();
  const getToken = useToken();
  const query = useQuery({
    queryKey: ["me"],
    queryFn: async () => apiGet<Me>("/me", (await getToken()) ?? undefined),
    enabled: !!isSignedIn,
    retry: false,
  });
  return {
    isSignedIn,
    me: query.data,
    meLoading: query.isLoading,
    refetchMe: query.refetch,
  };
}

export function PageLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50svh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-400" data-testid="page-loader" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/** Signed-in-only + role-gated area. The server always re-checks; this only routes. */
export function RequireRole({ role, children }: { role: Role | Role[]; children: ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  const { me, meLoading } = useMe();

  if (!isLoaded || (isSignedIn && meLoading)) return <PageLoader />;
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;

  const current = me?.role;
  if (!current || current === "pending") return <Navigate to="/onboarding" replace />;
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(current)) return <Navigate to={dashboardPath(current)} replace />;
  return <>{children}</>;
}
