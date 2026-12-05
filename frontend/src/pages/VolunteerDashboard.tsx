import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, CheckCircle2, Loader2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import MapView, { type MapMarker } from "@/components/MapView";
import { apiGet, apiPost, errMsg } from "@/lib/api";
import { useMe, useToken } from "@/lib/auth";
import type { Claim, Me, PickupsPage } from "@/lib/types";

export default function VolunteerDashboard() {
  const getToken = useToken();
  const queryClient = useQueryClient();
  const [codes, setCodes] = useState<Record<string, string>>({});

  const { me } = useMe();
  const pickups = useQuery({
    queryKey: ["pickups"],
    queryFn: async () => apiGet<PickupsPage>("/pickups", (await getToken()) ?? undefined),
    retry: false,
    refetchInterval: 45_000,
  });
  const myClaims = useQuery({
    queryKey: ["claims-mine"],
    queryFn: async () => apiGet<Claim[]>("/claims/mine", (await getToken()) ?? undefined),
    retry: false,
  });

  const open = pickups.data?.open ?? [];
  const active = pickups.data?.active ?? [];
  const completed = (myClaims.data ?? []).filter((c) => c.status === "completed");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["pickups"] });
    queryClient.invalidateQueries({ queryKey: ["claims-mine"] });
    queryClient.invalidateQueries({ queryKey: ["donations"] });
    queryClient.invalidateQueries({ queryKey: ["public-stats"] });
  };

  const accept = useMutation({
    mutationFn: async (claimId: string) =>
      apiPost<Claim>(`/claims/${claimId}/pickup`, undefined, (await getToken()) ?? undefined),
    onSuccess: (c) => {
      toast.success(`Pickup accepted — collect "${c.donation_title}" from ${c.donor_name}.`);
      invalidate();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const complete = useMutation({
    mutationFn: async (vars: { claimId: string; code: string }) =>
      apiPost<Claim>(`/claims/${vars.claimId}/complete`, { code: vars.code }, (await getToken()) ?? undefined),
    onSuccess: (c) => {
      toast.success(`Delivery verified — ${c.servings} meals served by ${c.ngo_name}. Thank you!`);
      invalidate();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const markers: MapMarker[] = [
    ...open.map<MapMarker>((c) => ({
      lat: c.pickup_lat,
      lng: c.pickup_lng,
      label: c.donation_title,
      sub: `${c.donor_name} · ${c.servings} meals`,
      kind: "urgent",
    })),
    ...active.map<MapMarker>((c) => ({
      lat: c.pickup_lat,
      lng: c.pickup_lng,
      label: c.donation_title,
      sub: `In progress for ${c.ngo_name}`,
      kind: "picked",
    })),
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Pickup routes</p>
          <h1 className="mt-1 font-heading text-3xl text-white">{me?.org_name ?? "Volunteer"} dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Approved donations waiting for a rider — accept, pick up, verify.</p>
        </div>
        <Badge className="border border-emerald-500/30 bg-emerald-950 text-emerald-300" data-testid="volunteer-deliveries-badge">
          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> {completed.length} deliveries completed
        </Badge>
      </div>

      <div className="mt-8">
        <MapView height={400} markers={markers} />
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" /> Amber = waiting for a volunteer · Purple = your active run
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <h2 className="font-heading text-xl text-white">Open pickups</h2>
          {pickups.isPending ? (
            <p className="text-sm text-slate-500">Loading approved pickups…</p>
          ) : open.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              No approved pickups waiting — when a hotel approves an NGO claim, it appears here.
            </p>
          ) : (
            open.map((c) => (
              <Card key={c.id} size="sm" className="glow-border bg-card" data-testid={`open-pickup-${c.id}`}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-bold text-slate-100">{c.donation_title}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {c.donor_name} → {c.ngo_name} · {c.servings} meals · {c.pickup_address}, {c.pickup_city}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => accept.mutate(c.id)} disabled={accept.isPending} data-testid={`accept-pickup-button-${c.id}`}>
                    {accept.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Bike className="mr-1 h-4 w-4" />}
                    Accept pickup
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-4">
          <h2 className="font-heading text-xl text-white">My active runs</h2>
          {active.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              Accept a pickup to start a delivery run.
            </p>
          ) : (
            active.map((c) => (
              <Card key={c.id} size="sm" className="glow-border bg-card" data-testid={`active-run-${c.id}`}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-bold text-slate-100">{c.donation_title}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Collect from {c.donor_name} · {c.pickup_address}
                      </p>
                    </div>
                    <Badge className="border border-violet-500/30 bg-violet-950 text-violet-200">in progress</Badge>
                  </div>
                  <p className="text-xs text-slate-400">
                    At handover, ask {c.ngo_name} for their 4-digit pickup code and enter it below.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      className="w-28"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Code"
                      value={codes[c.id] ?? ""}
                      onChange={(e) => setCodes((prev) => ({ ...prev, [c.id]: e.target.value.replace(/\D/g, "") }))}
                      data-testid={`delivery-code-input-${c.id}`}
                    />
                    <Button
                      size="sm"
                      onClick={() => complete.mutate({ claimId: c.id, code: codes[c.id] ?? "" })}
                      disabled={complete.isPending || (codes[c.id] ?? "").length !== 4}
                      data-testid={`complete-delivery-button-${c.id}`}
                    >
                      {complete.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
                      Verify delivery
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
