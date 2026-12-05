// Hand-written mirrors of the Pydantic models in backend/models/models.py.
// Nothing infers across the HTTP boundary — keep this file in sync with that one.

export type Role = "admin" | "hotel" | "ngo" | "volunteer" | "pending";

export interface Me {
  user_id: string;
  email: string;
  role: Role;
  org_name?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  city?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  created_at?: string | null;
}

export const FOOD_TYPES = [
  "cooked_meals",
  "baked_goods",
  "fruits_veg",
  "packaged",
  "beverages",
  "dairy",
  "other",
] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export const FOOD_TYPE_LABELS: Record<FoodType, string> = {
  cooked_meals: "Cooked meals",
  baked_goods: "Baked goods",
  fruits_veg: "Fruits & vegetables",
  packaged: "Packaged",
  beverages: "Beverages",
  dairy: "Dairy",
  other: "Other",
};

export const UNITS = ["kg", "trays", "boxes", "litres", "plates"] as const;

export interface Donation {
  id: string;
  donor_id: string;
  donor_name: string;
  title: string;
  description: string;
  food_type: FoodType;
  quantity_value: number;
  unit: string;
  servings: number;
  photo_url: string | null;
  prepared_at: string | null;
  expires_at: string;
  status: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  created_at: string;
  claim_count: number;
  distance_km?: number | null;
}

export interface Claim {
  id: string;
  donation_id: string;
  donation_title: string;
  donor_id: string;
  donor_name: string;
  ngo_id: string;
  ngo_name: string;
  volunteer_id: string | null;
  volunteer_name: string | null;
  status: string;
  servings: number;
  pickup_code: string;
  notes: string;
  pickup_address: string;
  pickup_city: string;
  pickup_lat: number;
  pickup_lng: number;
  created_at: string;
  updated_at: string;
}

export interface PublicStats {
  active_listings: number;
  meals_available: number;
  meals_saved: number;
  hotels: number;
  ngos: number;
  volunteers: number;
}

export interface PortionEstimate {
  servings: number;
  rationale: string;
}

export interface SafetyAdvice {
  safe_hours: number;
  tips: string[];
}

export interface MatchItem {
  user_id: string;
  org_name: string;
  city: string;
  distance_km: number;
  reason: string;
}

export interface MatchOut {
  matches: MatchItem[];
}

export interface NgoSummary {
  user_id: string;
  org_name: string;
  city: string;
  lat: number | null;
  lng: number | null;
}

export interface UserRow {
  user_id: string;
  email: string;
  role: string;
  org_name?: string | null;
  contact_name?: string | null;
  city?: string | null;
  phone?: string | null;
  created_at?: string | null;
}

export interface UsersPage {
  roles: string[];
  users: UserRow[];
}

export interface PickupsPage {
  open: Claim[];
  active: Claim[];
}

export function dashboardPath(role: Role | undefined): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "hotel":
      return "/hotel";
    case "ngo":
      return "/ngo";
    case "volunteer":
      return "/volunteer";
    default:
      return "/onboarding";
  }
}

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  hotel: "Hotel / Donor",
  ngo: "NGO / Ashram",
  volunteer: "Volunteer",
  pending: "Pending setup",
};

export function hoursLeft(iso: string): number {
  return (new Date(iso).getTime() - Date.now()) / 3_600_000;
}

export type Freshness = "fresh" | "urgent" | "critical" | "expired";

export function freshness(iso: string): Freshness {
  const h = hoursLeft(iso);
  if (h <= 0) return "expired";
  if (h < 1) return "critical";
  if (h <= 4) return "urgent";
  return "fresh";
}

export function formatCountdown(iso: string): string {
  const h = hoursLeft(iso);
  if (h <= 0) return "Expired";
  const hrs = Math.floor(h);
  const mins = Math.max(0, Math.round((h - hrs) * 60));
  return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
}
