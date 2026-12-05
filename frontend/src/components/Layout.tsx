import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { SignInButton, UserButton, useAuth } from "@clerk/react";
import { UtensilsCrossed, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/auth";
import { dashboardPath, ROLE_LABELS } from "@/lib/types";

export default function Layout({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuth();
  const { me } = useMe();
  const role = me?.role;

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="glass-header sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5" data-testid="nav-logo">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-emerald-950 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
              <UtensilsCrossed className="h-5 w-5" />
            </span>
            <span className="font-heading text-lg font-extrabold tracking-tight text-slate-100">
              Food<span className="text-emerald-400">Bridge</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? "text-emerald-400" : "text-slate-300 hover:text-white"
                }`
              }
              data-testid="nav-home-link"
            >
              Home
            </NavLink>
            <NavLink
              to="/donations"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? "text-emerald-400" : "text-slate-300 hover:text-white"
                }`
              }
              data-testid="nav-donations-link"
            >
              Live listings
            </NavLink>
            {isSignedIn && role && role !== "pending" && (
              <NavLink
                to={dashboardPath(role)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive ? "text-emerald-400" : "text-slate-300 hover:text-white"
                  }`
                }
                data-testid="nav-dashboard-link"
              >
                {ROLE_LABELS[role] ?? "Dashboard"} dashboard
              </NavLink>
            )}
            {isSignedIn && role === "pending" && (
              <NavLink
                to="/onboarding"
                className="rounded-lg px-3 py-2 text-sm text-amber-300 hover:text-amber-200"
                data-testid="nav-onboarding-link"
              >
                Complete profile
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {isSignedIn ? (
              <UserButton />
            ) : (
              <>
                <SignInButton mode="redirect">
                  <Button variant="ghost" size="sm" data-testid="nav-signin-button">
                    Sign in
                  </Button>
                </SignInButton>
                <Link to="/sign-up">
                  <Button size="sm" data-testid="nav-register-button">
                    <HeartHandshake className="h-4 w-4" />
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-emerald-500/10 py-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>FoodBridge — rescuing surplus food, feeding communities.</p>
          <p>Hotels post · NGOs claim · Volunteers deliver</p>
        </div>
      </footer>
    </div>
  );
}
