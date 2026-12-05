import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, Building2, HeartHandshake, Loader2, MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MapView from "@/components/MapView";
import { apiPatch, errMsg } from "@/lib/api";
import { PageLoader, useMe, useToken } from "@/lib/auth";
import { dashboardPath, type Me, type Role } from "@/lib/types";

const ROLE_CARDS: { role: Exclude<Role, "pending" | "admin">; icon: typeof Building2; title: string; text: string }[] = [
  { role: "hotel", icon: Building2, title: "Hotel / Donor", text: "Post surplus food from your kitchen or banquet." },
  { role: "ngo", icon: HeartHandshake, title: "NGO / Ashram", text: "Claim safe surplus food for the people you serve." },
  { role: "volunteer", icon: Bike, title: "Volunteer", text: "Pick up approved donations and deliver them." },
];

export default function Onboarding() {
  const { isSignedIn, me, meLoading, refetchMe } = useMe();
  const getToken = useToken();
  const navigate = useNavigate();

  const [role, setRole] = useState<Role | "">("");
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      if (!role || lat == null || lng == null) throw new Error("Pick a role and a map location first");
      return apiPatch<Me>(
        "/me",
        { role, org_name: orgName, contact_name: contactName, phone, city, address, lat, lng },
        (await getToken()) ?? undefined,
      );
    },
    onSuccess: async (updated) => {
      await refetchMe();
      toast.success(`Welcome to FoodBridge, ${updated.org_name}!`);
      navigate(dashboardPath(updated.role));
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  if (!isSignedIn && !meLoading) return <Navigate to="/sign-in" replace />;
  if (meLoading) return <PageLoader label="Checking your profile…" />;
  if (me && me.role !== "pending") return <Navigate to={dashboardPath(me.role)} replace />;

  const locate = () => {
    if (!navigator.geolocation) return toast.error("Geolocation is not available in this browser");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
        toast.success("Location captured from your device");
      },
      () => toast.error("Could not read your location — tap the map instead"),
      { timeout: 8000 },
    );
  };

  const ready = role && orgName.trim().length >= 2 && contactName.trim().length >= 2 && phone.trim().length >= 6 && city.trim().length >= 2 && address.trim().length >= 4 && lat != null && lng != null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Step 1 · Choose your role</p>
      <h1 className="mt-2 font-heading text-3xl text-white">Set up your FoodBridge profile</h1>
      <p className="mt-2 text-sm text-slate-400">
        One account, three ways to help. You can add contact details so donors and NGOs can coordinate pickups.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {ROLE_CARDS.map((c) => (
          <Card
            key={c.role}
            size="sm"
            onClick={() => setRole(c.role)}
            className={`tilt-card cursor-pointer bg-card transition-colors ${
              role === c.role ? "border-emerald-400/60 shadow-[0_0_25px_rgba(16,185,129,0.25)]" : "glow-border"
            }`}
            data-testid={`role-card-${c.role}`}
          >
            <CardContent className="space-y-2 p-5">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  role === c.role ? "bg-emerald-500 text-emerald-950" : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                <c.icon className="h-5 w-5" />
              </span>
              <h3 className="font-heading text-base text-white">{c.title}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{c.text}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="mt-10 text-xs font-semibold uppercase tracking-wider text-emerald-400">Step 2 · Your details</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="onboarding-org">{role === "volunteer" ? "Your full name" : "Organisation name"}</Label>
          <Input
            id="onboarding-org"
            placeholder={role === "volunteer" ? "Vikram Shah" : "Grand Monarch Hotel"}
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            data-testid="onboarding-org-input"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-contact">Contact person</Label>
          <Input
            id="onboarding-contact"
            placeholder="Who coordinates pickups?"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            data-testid="onboarding-contact-input"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-phone">Phone</Label>
          <Input
            id="onboarding-phone"
            placeholder="+91 98200 11223"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            data-testid="onboarding-phone-input"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-city">City</Label>
          <Input
            id="onboarding-city"
            placeholder="Mumbai"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            data-testid="onboarding-city-input"
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="onboarding-address">Address</Label>
          <Input
            id="onboarding-address"
            placeholder="12 Marine Drive, Nariman Point"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            data-testid="onboarding-address-input"
          />
        </div>
      </div>

      <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-emerald-400">Step 3 · Your location</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">Tap the map to drop your pin, or use your device location.</p>
        <Button variant="outline" size="sm" onClick={locate} data-testid="onboarding-geolocate-button">
          <Navigation className="mr-1 h-4 w-4" /> Use my location
        </Button>
      </div>
      <MapView
        className="mt-3"
        height={300}
        clickToSet
        center={lat != null && lng != null ? [lat, lng] : undefined}
        markers={
          lat != null && lng != null
            ? [{ lat, lng, label: orgName || "Your location", kind: "selected" }]
            : []
        }
        onPick={(pickedLat, pickedLng) => {
          setLat(Number(pickedLat.toFixed(5)));
          setLng(Number(pickedLng.toFixed(5)));
        }}
      />
      <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
        <MapPin className="h-3.5 w-3.5 text-emerald-400" />
        {lat != null && lng != null
          ? `Pinned at ${lat}, ${lng}`
          : "No pin yet — tap the map or use device location"}
      </p>

      <div className="mt-8 flex justify-end">
        <Button
          size="lg"
          disabled={!ready || save.isPending}
          onClick={() => save.mutate()}
          data-testid="onboarding-submit-button"
        >
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Finish setup
        </Button>
      </div>
    </div>
  );
}
