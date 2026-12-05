import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Map, Navigation, Rows3, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ClaimDialog from "@/components/ClaimDialog";
import DonationCard from "@/components/DonationCard";
import MapView, { type MapMarker } from "@/components/MapView";
import { apiGet } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { FOOD_TYPES, FOOD_TYPE_LABELS, type Donation } from "@/lib/types";

export default function Donations() {
  const { me } = useMe();
  const [foodType, setFoodType] = useState<string>("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"list" | "map">("list");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [claiming, setClaiming] = useState<Donation | null>(null);

  const params = new URLSearchParams();
  if (coords) {
    params.set("lat", String(coords.lat));
    params.set("lng", String(coords.lng));
  }
  if (foodType !== "all") params.set("food_type", foodType);
  if (q.trim()) params.set("q", q.trim());

  const donationsQuery = useQuery({
    queryKey: ["donations", params.toString()],
    queryFn: () => apiGet<Donation[]>(`/donations?${params.toString()}`),
    retry: false,
    refetchInterval: 60_000,
  });

  const locate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setCoords(null),
      { timeout: 8000 },
    );
  };

  const isNgo = me?.role === "ngo";
  const donations = donationsQuery.data ?? [];

  const markers: MapMarker[] = donations.map((d) => ({
    lat: d.lat,
    lng: d.lng,
    label: d.title,
    sub: `${d.donor_name} · ${d.servings} servings`,
    kind: d.distance_km != null && d.distance_km < 3 ? "urgent" : "available",
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Location tracking</p>
          <h1 className="mt-1 font-heading text-3xl text-white">Live food listings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Available surplus food right now{coords ? ", nearest first" : ""}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={view === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("list")}
            data-testid="view-list-button"
          >
            <Rows3 className="mr-1 h-4 w-4" /> List
          </Button>
          <Button
            variant={view === "map" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("map")}
            data-testid="view-map-button"
          >
            <Map className="mr-1 h-4 w-4" /> Map
          </Button>
          <Button variant="outline" size="sm" onClick={locate} data-testid="donations-geolocate-button">
            <Navigation className="mr-1 h-4 w-4" /> Nearby
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            className="w-64 pl-9"
            placeholder="Search food, hotel or city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            data-testid="donations-search-input"
          />
        </div>
        <Select value={foodType} onValueChange={(v: string) => setFoodType(v)}>
          <SelectTrigger className="w-52" data-testid="donations-foodtype-select">
            <SelectValue>{(v: string) => (v === "all" ? "All food types" : FOOD_TYPE_LABELS[v as keyof typeof FOOD_TYPE_LABELS] ?? v)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All food types</SelectItem>
            {FOOD_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {FOOD_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {view === "map" ? (
        <MapView className="mt-6" height={480} markers={markers} center={coords ? [coords.lat, coords.lng] : undefined} />
      ) : null}

      {donationsQuery.isPending ? (
        <p className="mt-10 text-center text-sm text-slate-500">Loading live listings…</p>
      ) : donationsQuery.isError ? (
        <p className="mt-10 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
          Live listings are unavailable right now — check back soon.
        </p>
      ) : donations.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
          Nothing available with these filters — try widening your search.
        </p>
      ) : view === "list" ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {donations.map((d) => (
            <DonationCard
              key={d.id}
              donation={d}
              showDistance
              action={
                isNgo ? (
                  <Button size="sm" className="w-full" onClick={() => setClaiming(d)} data-testid={`claim-open-button-${d.id}`}>
                    Claim for my NGO
                  </Button>
                ) : me ? (
                  <p className="text-center text-xs text-slate-500">
                    Claiming is for NGO / ashram accounts.
                  </p>
                ) : (
                  <Link to="/sign-in">
                    <Button size="sm" variant="outline" className="w-full" data-testid={`claim-signin-button-${d.id}`}>
                      Sign in to claim
                    </Button>
                  </Link>
                )
              }
            />
          ))}
        </div>
      ) : null}

      <ClaimDialog donation={claiming} onClose={() => setClaiming(null)} />
    </div>
  );
}
