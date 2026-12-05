import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "motion/react";
import {
  BrainCircuit,
  Check,
  ClipboardList,
  Clock,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import DonationCard, { ExpiryBadge } from "@/components/DonationCard";
import MapView from "@/components/MapView";
import { apiGet, apiPatch, apiPost, errMsg } from "@/lib/api";
import { useMe, useToken } from "@/lib/auth";
import { fromDatetimeLocal, toDatetimeLocal } from "@/lib/datetime";
import { SAMPLE_PHOTOS } from "@/lib/photos";
import {
  FOOD_TYPES,
  FOOD_TYPE_LABELS,
  UNITS,
  formatCountdown,
  hoursLeft,
  type Claim,
  type Donation,
  type MatchOut,
  type Me,
  type PortionEstimate,
  type SafetyAdvice,
} from "@/lib/types";

interface FormState {
  title: string;
  description: string;
  foodType: string;
  qty: string;
  unit: string;
  servings: string;
  photoUrl: string;
  preparedAt: string;
  expiresAt: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
}

function emptyForm(me: Me | undefined): FormState {
  return {
    title: "",
    description: "",
    foodType: "cooked_meals",
    qty: "5",
    unit: "kg",
    servings: "",
    photoUrl: SAMPLE_PHOTOS[0],
    preparedAt: toDatetimeLocal(new Date().toISOString()),
    expiresAt: toDatetimeLocal(new Date(Date.now() + 4 * 3_600_000).toISOString()),
    address: me?.address ?? "",
    city: me?.city ?? "",
    lat: me?.lat ?? null,
    lng: me?.lng ?? null,
  };
}

export default function HotelDashboard() {
  const { me: profile } = useMe();
  const getToken = useToken();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(() => emptyForm(undefined));
  const [estimate, setEstimate] = useState<PortionEstimate | null>(null);
  const [safety, setSafety] = useState<SafetyAdvice | null>(null);
  const [safetyDonationId, setSafetyDonationId] = useState("");
  const [matches, setMatches] = useState<MatchOut | null>(null);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const myDonations = useQuery({
    queryKey: ["my-donations"],
    queryFn: async () => apiGet<Donation[]>("/donations/mine", (await getToken()) ?? undefined),
    retry: false,
    refetchInterval: 60_000,
  });
  const myClaims = useQuery({
    queryKey: ["claims-mine"],
    queryFn: async () => apiGet<Claim[]>("/claims/mine", (await getToken()) ?? undefined),
    retry: false,
  });

  const donations = myDonations.data ?? [];
  const claims = myClaims.data ?? [];
  const pendingClaims = claims.filter((c) => c.status === "requested");
  const activeListings = donations.filter((d) => d.status === "available").length;
  const mealsDonated = donations.filter((d) => d.status === "completed").reduce((s, d) => s + d.servings, 0);
  const soonest = useMemo(
    () =>
      donations
        .filter((d) => d.status === "available" && hoursLeft(d.expires_at) > 0)
        .sort((a, b) => hoursLeft(a.expires_at) - hoursLeft(b.expires_at))[0],
    [donations],
  );

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["my-donations"] });
    queryClient.invalidateQueries({ queryKey: ["claims-mine"] });
    queryClient.invalidateQueries({ queryKey: ["donations"] });
    queryClient.invalidateQueries({ queryKey: ["public-stats"] });
  };

  const openDialog = () => {
    setForm(emptyForm(profile));
    setEstimate(null);
    setSafety(null);
    setOpen(true);
  };

  const post = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title,
        description: form.description,
        food_type: form.foodType,
        quantity_value: Number(form.qty),
        unit: form.unit,
        ...(form.servings ? { servings: Number(form.servings) } : {}),
        photo_url: form.photoUrl || null,
        prepared_at: form.preparedAt ? fromDatetimeLocal(form.preparedAt) : null,
        expires_at: fromDatetimeLocal(form.expiresAt),
        address: form.address,
        city: form.city,
        lat: form.lat ?? 0,
        lng: form.lng ?? 0,
      };
      return apiPost<Donation>("/donations", payload, (await getToken()) ?? undefined);
    },
    onSuccess: (d) => {
      toast.success(`"${d.title}" is live — NGOs nearby can see it now.`);
      setOpen(false);
      invalidateAll();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const runEstimate = useMutation({
    mutationFn: async () =>
      apiPost<PortionEstimate>(
        "/ai/estimate-portions",
        { description: form.description, quantity_value: Number(form.qty), unit: form.unit },
        (await getToken()) ?? undefined,
      ),
    onSuccess: (res) => {
      set("servings", String(res.servings));
      setEstimate(res);
      toast.success(`AI estimate: ${res.servings} servings`);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const runSafety = useMutation({
    mutationFn: async (donation: Donation) =>
      apiPost<SafetyAdvice>(
        "/ai/safety-tips",
        {
          food_type: donation.food_type,
          prepared_at: donation.prepared_at,
          expires_at: donation.expires_at,
        },
        (await getToken()) ?? undefined,
      ),
    onSuccess: (res) => setSafety(res),
    onError: (e) => toast.error(errMsg(e)),
  });

  const runMatcher = useMutation({
    mutationFn: async () =>
      apiPost<MatchOut>(
        "/ai/match",
        { lat: profile?.lat ?? 19.076, lng: profile?.lng ?? 72.8777, food_type: soonest?.food_type },
        (await getToken()) ?? undefined,
      ),
    onSuccess: (res) => setMatches(res),
    onError: (e) => toast.error(errMsg(e)),
  });

  const decide = useMutation({
    mutationFn: async (vars: { claimId: string; action: "approve" | "reject" }) =>
      apiPost<Claim>(`/claims/${vars.claimId}/${vars.action}`, undefined, (await getToken()) ?? undefined),
    onSuccess: (c) => {
      toast.success(c.status === "approved" ? "Claim approved — a volunteer can now accept the pickup." : "Claim rejected.");
      invalidateAll();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const safetyTarget = donations.find((d) => d.id === safetyDonationId) ?? soonest;
  const formReady =
    form.title.trim().length >= 3 &&
    Number(form.qty) > 0 &&
    form.address.trim().length >= 4 &&
    form.city.trim().length >= 2 &&
    form.lat != null &&
    form.lng != null &&
    form.expiresAt !== "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Donor command center</p>
          <h1 className="mt-1 font-heading text-3xl text-white">{profile?.org_name ?? "Hotel"} dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Post surplus, watch the deadlines, approve NGO claims.</p>
        </div>
        <Button onClick={openDialog} data-testid="post-donation-open-button">
          <Plus className="mr-2 h-4 w-4" /> Post surplus food
        </Button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Active listings", value: activeListings, icon: ClipboardList, test: "hotel-stat-active" },
          { label: "Meals donated", value: mealsDonated, icon: Heart, test: "hotel-stat-donated" },
          { label: "Pending requests", value: pendingClaims.length, icon: Clock, test: "hotel-stat-pending" },
          {
            label: "Expiring soonest",
            value: soonest ? formatCountdown(soonest.expires_at) : "—",
            icon: ShieldCheck,
            test: "hotel-stat-expiry",
          },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.06 }}>
            <Card size="sm" className="glow-border bg-card">
              <CardContent className="p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">{s.label}</p>
                <p className="mt-1 font-heading text-2xl font-extrabold text-white" data-testid={s.test}>
                  {s.value}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <h2 className="font-heading text-xl text-white">My donations</h2>
          {donations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              Nothing posted yet — your first surplus listing takes under a minute.
            </p>
          ) : (
            donations.map((d) => (
              <DonationCard
                key={d.id}
                donation={d}
                action={
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={d.status === "available" ? "default" : "secondary"} className="capitalize">
                      {d.status}
                    </Badge>
                    <p className="text-xs text-slate-500">{d.claim_count} claim request(s)</p>
                  </div>
                }
              />
            ))
          )}
        </div>

        <div className="space-y-6">
          <Card className="glow-border bg-card">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-emerald-400" />
                <h3 className="font-heading text-base text-white">Incoming claim requests</h3>
              </div>
              {pendingClaims.length === 0 ? (
                <p className="text-sm text-slate-500">No requests waiting — claims from NGOs land here.</p>
              ) : (
                pendingClaims.map((c) => (
                  <div key={c.id} className="rounded-xl border border-emerald-500/20 bg-emerald-950/30 p-3" data-testid={`claim-request-${c.id}`}>
                    <p className="text-sm font-semibold text-slate-100">{c.ngo_name}</p>
                    <p className="text-xs text-slate-400">
                      {c.donation_title} · {c.servings} meals
                    </p>
                    {c.notes ? <p className="mt-1 text-xs italic text-slate-400">"{c.notes}"</p> : null}
                    <div className="mt-2 flex gap-2">
                      <Button size="xs" onClick={() => decide.mutate({ claimId: c.id, action: "approve" })} data-testid={`claim-approve-button-${c.id}`}>
                        <Check className="mr-1 h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => decide.mutate({ claimId: c.id, action: "reject" })} data-testid={`claim-reject-button-${c.id}`}>
                        <X className="mr-1 h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="glow-border bg-card">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-amber-400" />
                <h3 className="font-heading text-base text-white">AI safety advisor</h3>
              </div>
              {donations.length > 0 && (
                <Select value={safetyTarget?.id ?? ""} onValueChange={(v: string) => setSafetyDonationId(v)}>
                  <SelectTrigger data-testid="safety-donation-select">
                    <SelectValue>{(v: string) => donations.find((d) => d.id === v)?.title ?? "Pick a listing"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {donations.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {safetyTarget ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runSafety.mutate(safetyTarget)}
                  disabled={runSafety.isPending}
                  data-testid="safety-check-button"
                >
                  {runSafety.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  Check food safety window
                </Button>
              ) : (
                <p className="text-sm text-slate-500">Post a listing to run a safety check.</p>
              )}
              {safety && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-950/30 p-3" data-testid="safety-result">
                  <p className="text-sm font-semibold text-amber-200">
                    Safe window: ~{safety.safe_hours}h from now
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">
                    {safety.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="glow-border bg-card">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-emerald-400" />
                <h3 className="font-heading text-base text-white">Smart matcher</h3>
              </div>
              <p className="text-xs text-slate-400">AI suggests the nearest verified NGO partners for your next donation.</p>
              <Button size="sm" variant="outline" onClick={() => runMatcher.mutate()} disabled={runMatcher.isPending} data-testid="matcher-run-button">
                {runMatcher.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Suggest NGO partners
              </Button>
              {matches && (
                <div className="space-y-2" data-testid="matcher-results">
                  {matches.matches.map((m) => (
                    <div key={m.user_id} className="rounded-xl border border-emerald-500/20 bg-emerald-950/30 p-3">
                      <p className="text-sm font-semibold text-slate-100">
                        {m.org_name} <span className="text-xs text-slate-400">· {m.distance_km} km</span>
                      </p>
                      <p className="text-xs text-slate-400">{m.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Post donation dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl" data-testid="post-donation-dialog">
          <DialogHeader>
            <DialogTitle>Post surplus food</DialogTitle>
            <DialogDescription>Live within seconds — NGOs nearby are notified on the board.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="donation-title">Title</Label>
              <Input
                id="donation-title"
                placeholder="Banquet surplus — North Indian dinner"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                data-testid="donation-title-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-type">Food type</Label>
              <Select value={form.foodType} onValueChange={(v: string) => set("foodType", v)}>
                <SelectTrigger data-testid="donation-type-select">
                  <SelectValue>{(v: string) => FOOD_TYPE_LABELS[v as keyof typeof FOOD_TYPE_LABELS] ?? v}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {FOOD_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {FOOD_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label htmlFor="donation-qty">Quantity</Label>
                <Input
                  id="donation-qty"
                  type="number"
                  min={0.1}
                  value={form.qty}
                  onChange={(e) => set("qty", e.target.value)}
                  data-testid="donation-qty-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="donation-unit">Unit</Label>
                <Select value={form.unit} onValueChange={(v: string) => set("unit", v)}>
                  <SelectTrigger data-testid="donation-unit-select">
                    <SelectValue>{(v: string) => v}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="donation-servings">Servings (people served)</Label>
              <div className="flex gap-2">
                <Input
                  id="donation-servings"
                  type="number"
                  min={1}
                  placeholder="e.g. 40"
                  value={form.servings}
                  onChange={(e) => set("servings", e.target.value)}
                  data-testid="donation-servings-input"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => runEstimate.mutate()}
                  disabled={runEstimate.isPending}
                  data-testid="ai-estimate-button"
                >
                  {runEstimate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  AI estimate
                </Button>
              </div>
              {estimate && (
                <p className="text-xs text-emerald-300" data-testid="estimate-rationale">
                  {estimate.rationale}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-prepared">Prepared at</Label>
              <Input
                id="donation-prepared"
                type="datetime-local"
                value={form.preparedAt}
                onChange={(e) => set("preparedAt", e.target.value)}
                data-testid="donation-prepared-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-expires">Safe until (expiry deadline)</Label>
              <Input
                id="donation-expires"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => set("expiresAt", e.target.value)}
                data-testid="donation-expires-input"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="donation-description">Description</Label>
              <Textarea
                id="donation-description"
                placeholder="What's in it, how it's packed, allergens…"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                data-testid="donation-description-input"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Photo</Label>
              <div className="flex gap-2">
                {SAMPLE_PHOTOS.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => set("photoUrl", url)}
                    className={`h-14 w-20 overflow-hidden rounded-lg border-2 ${
                      form.photoUrl === url ? "border-emerald-400" : "border-transparent opacity-70"
                    }`}
                    data-testid={`photo-pick-${SAMPLE_PHOTOS.indexOf(url)}`}
                  >
                    <img src={url} alt="Food option" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-address">Pickup address</Label>
              <Input
                id="donation-address"
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
                data-testid="donation-address-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="donation-city">City</Label>
              <Input
                id="donation-city"
                value={form.city}
                onChange={(e) => set("city", e.target.value)}
                data-testid="donation-city-input"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Pickup location pin</Label>
              <MapView
                height={220}
                clickToSet
                center={form.lat != null && form.lng != null ? [form.lat, form.lng] : undefined}
                markers={form.lat != null && form.lng != null ? [{ lat: form.lat, lng: form.lng, label: "Pickup point", kind: "selected" }] : []}
                onPick={(la, ln) => {
                  set("lat", Number(la.toFixed(5)));
                  set("lng", Number(ln.toFixed(5)));
                }}
              />
              <p className="text-xs text-slate-500">
                {form.lat != null && form.lng != null ? `Pinned at ${form.lat}, ${form.lng} — tap map to adjust` : "Tap the map to pin the pickup point"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} data-testid="post-donation-cancel-button">
              Cancel
            </Button>
            <Button
              onClick={() => post.mutate()}
              disabled={!formReady || post.isPending}
              data-testid="post-donation-submit-button"
            >
              {post.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Publish listing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Heart(props: { className?: string }) {
  // Local icon to avoid another import churn in the stats row.
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}
