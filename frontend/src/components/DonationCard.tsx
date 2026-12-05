import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { freshness, FOOD_TYPE_LABELS, formatCountdown, type Donation } from "@/lib/types";
import { MapPin, Users, Package } from "lucide-react";

const FRESH_STYLES: Record<string, string> = {
  fresh: "bg-emerald-950 text-emerald-300 border border-emerald-500/30",
  urgent: "bg-amber-950 text-amber-200 border border-amber-500/30",
  critical: "bg-red-950 text-red-200 border border-red-500/40 critical-pulse",
  expired: "bg-slate-800 text-slate-400 border border-slate-700",
};

const FRESH_LABELS: Record<string, string> = {
  fresh: "Fresh",
  urgent: "Urgent",
  critical: "Critical",
  expired: "Expired",
};

export function ExpiryBadge({ expiresAt, showCountdown = true }: { expiresAt: string; showCountdown?: boolean }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const state = freshness(expiresAt);
  return (
    <Badge className={FRESH_STYLES[state]} data-testid={`expiry-badge-${state}`}>
      {FRESH_LABELS[state]}
      {showCountdown && state !== "expired" ? ` · ${formatCountdown(expiresAt)}` : ""}
    </Badge>
  );
}

interface DonationCardProps {
  donation: Donation;
  action?: React.ReactNode;
  showDistance?: boolean;
}

export default function DonationCard({ donation, action, showDistance = false }: DonationCardProps) {
  return (
    <Card
      size="sm"
      className="tilt-card glow-border overflow-hidden bg-card p-0"
      data-testid={`donation-card-${donation.id}`}
    >
      <div className="relative h-36 w-full overflow-hidden rounded-t-xl">
        {donation.photo_url ? (
          <img
            src={donation.photo_url}
            alt={donation.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-emerald-950/40 text-emerald-500">
            <Package className="h-10 w-10" />
          </div>
        )}
        <div className="absolute left-2 top-2">
          <ExpiryBadge expiresAt={donation.expires_at} />
        </div>
        {donation.status !== "available" && (
          <div className="absolute right-2 top-2">
            <Badge variant="secondary" className="capitalize">
              {donation.status}
            </Badge>
          </div>
        )}
      </div>
      <CardContent className="space-y-2 p-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            {FOOD_TYPE_LABELS[donation.food_type] ?? donation.food_type}
          </p>
          <h3 className="font-heading text-base font-bold text-slate-100">{donation.title}</h3>
        </div>
        <p className="line-clamp-2 text-sm text-slate-400">{donation.description}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-emerald-400" data-testid="servings-indicator" />
            {donation.servings} servings · {donation.quantity_value} {donation.unit}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            {showDistance && donation.distance_km != null
              ? `${donation.distance_km} km · `
              : ""}
            {donation.city}
          </span>
        </div>
        <p className="text-xs text-slate-500">by {donation.donor_name}</p>
        {action ? <div className="pt-1">{action}</div> : null}
      </CardContent>
    </Card>
  );
}
