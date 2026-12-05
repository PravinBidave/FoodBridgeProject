import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, KeyRound, Navigation, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ClaimDialog from "@/components/ClaimDialog";
import DonationCard from "@/components/DonationCard";
import { apiGet, apiPatch, apiPost, errMsg } from "@/lib/api";
import { useMe, useToken } from "@/lib/auth";
import type { Claim, Donation, Me } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  requested: "bg-amber-950 text-amber-200 border border-amber-500/30",
  approved: "bg-sky-950 text-sky-200 border border-sky-500/30",
  picked_up: "bg-violet-950 text-violet-200 border border-violet-500/30",
  completed: "bg-emerald-950 text-emerald-300 border border-emerald-500/30",
  cancelled: "bg-slate-800 text-slate-400 border border-slate-700",
};

export default function NgoDashboard() {
  const { me: profile } = useMe();
  const getToken = useToken();
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState<Donation | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const lat = coords?.lat ?? profile?.lat ?? null;
  const lng = coords?.lng ?? profile?.lng ?? null;

  const nearby = useQuery({
    queryKey: ["donations", "ngo-nearby", lat, lng],
    queryFn: () =>
      apiGet<Donation[]>(
        `/donations?${lat != null && lng != null ? `lat=${lat}&lng=${lng}&radius_km=50&` : ""}limit=24`,
      ),
    refetchInterval: 60_000,
  });
  const myClaims = useQuery({
    queryKey: ["claims-mine"],
    queryFn: async () => apiGet<Claim[]>("/claims/mine", (await getToken()) ?? undefined),
    retry: false,
  });

  const claims = myClaims.data ?? [];
  const openClaimIds = new Set(
    claims.filter((c) => ["requested", "approved", "picked_up"].includes(c.status)).map((c) => c.donation_id),
  );
  const mealsReceived = claims.filter((c) => c.status === "completed").reduce((s, c) => s + c.servings, 0);
  const donations = nearby.data ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["claims-mine"] });
    queryClient.invalidateQueries({ queryKey: ["donations"] });
  };

  const cancel = useMutation({
    mutationFn: async (claimId: string) =>
      apiPost<Claim>(`/claims/${claimId}/cancel`, undefined, (await getToken()) ?? undefined),
    onSuccess: () => {
      toast.success("Claim withdrawn.");
      invalidate();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const locate = () => {
    if (!navigator.geolocation) return toast.error("Geolocation not available");
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast.error("Could not read location — using your registered address"),
      { timeout: 8000 },
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Reception radar</p>
          <h1 className="mt-1 font-heading text-3xl text-white">{profile?.org_name ?? "NGO"} dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Nearby surplus food{lat != null ? ", nearest first" : " — add your location for distance sort"}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={locate} data-testid="ngo-geolocate-button">
            <Navigation className="mr-1 h-4 w-4" /> Use my location
          </Button>
          {lat != null && lng != null && (
            <Badge variant="secondary" data-testid="ngo-coords-badge">
              {lat.toFixed(3)}, {lng.toFixed(3)}
            </Badge>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Available nearby", value: donations.length, test: "ngo-stat-nearby" },
          { label: "My open claims", value: claims.filter((c) => ["requested", "approved", "picked_up"].includes(c.status)).length, test: "ngo-stat-open" },
          { label: "Meals received", value: mealsReceived, test: "ngo-stat-received" },
        ].map((s) => (
          <Card key={s.label} size="sm" className="glow-border bg-card">
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-white" data-testid={s.test}>
                {s.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 font-heading text-xl text-white">Nearby food radar</h2>
      {nearby.isPending ? (
        <p className="mt-4 text-sm text-slate-500">Scanning for nearby surplus…</p>
      ) : donations.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
          No available listings near you right now — the board refreshes every minute.
        </p>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {donations.map((d) => (
            <DonationCard
              key={d.id}
              donation={d}
              showDistance
              action={
                openClaimIds.has(d.id) ? (
                  <p className="rounded-lg bg-emerald-950/50 py-2 text-center text-xs text-emerald-300" data-testid={`claimed-tag-${d.id}`}>
                    Claim sent — see status below
                  </p>
                ) : (
                  <Button size="sm" className="w-full" onClick={() => setClaiming(d)} data-testid={`ngo-claim-button-${d.id}`}>
                    Claim for my NGO
                  </Button>
                )
              }
            />
          ))}
        </div>
      )}

      <h2 className="mt-10 font-heading text-xl text-white">My claims</h2>
      {claims.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
          No claims yet — claim a listing above and the donor approves it in one tap.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {claims.map((c) => (
            <Card key={c.id} size="sm" className="glow-border bg-card" data-testid={`claim-card-${c.id}`}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge className={STATUS_STYLES[c.status] ?? ""}>{c.status.replace("_", " ")}</Badge>
                    <p className="truncate font-heading text-sm font-bold text-slate-100">{c.donation_title}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    From {c.donor_name} · {c.servings} meals · {c.pickup_address}, {c.pickup_city}
                  </p>
                  {["approved", "picked_up"].includes(c.status) && (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-2 py-1 text-xs text-emerald-300" data-testid={`pickup-code-${c.id}`}>
                      <KeyRound className="h-3.5 w-3.5" /> Pickup code: <strong>{c.pickup_code}</strong>
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(c.pickup_code);
                          toast.success("Pickup code copied");
                        }}
                        className="ml-1 rounded p-0.5 hover:bg-emerald-500/20"
                        data-testid={`copy-code-button-${c.id}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </p>
                  )}
                </div>
                {["requested", "approved"].includes(c.status) && (
                  <Button variant="outline" size="sm" onClick={() => cancel.mutate(c.id)} data-testid={`claim-cancel-button-${c.id}`}>
                    <X className="mr-1 h-3.5 w-3.5" /> Withdraw
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ClaimDialog donation={claiming} onClose={() => setClaiming(null)} />
    </div>
  );
}
