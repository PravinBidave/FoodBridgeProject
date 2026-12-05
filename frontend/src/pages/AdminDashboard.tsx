import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Trash2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpiryBadge } from "@/components/DonationCard";
import { apiDelete, apiGet, apiPatch, errMsg } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { formatCountdown } from "@/lib/types";
import { ROLE_LABELS, type Donation, type PublicStats, type UsersPage } from "@/lib/types";

const STATUS_BADGE: Record<string, string> = {
  available: "bg-emerald-950 text-emerald-300 border border-emerald-500/30",
  reserved: "bg-sky-950 text-sky-200 border border-sky-500/30",
  picked_up: "bg-violet-950 text-violet-200 border border-violet-500/30",
  completed: "bg-emerald-950 text-emerald-300 border border-emerald-500/30",
  cancelled: "bg-slate-800 text-slate-400 border border-slate-700",
  expired: "bg-red-950 text-red-200 border border-red-500/30",
};

export default function AdminDashboard() {
  const getToken = useToken();
  const queryClient = useQueryClient();

  const stats = useQuery({
    queryKey: ["public-stats"],
    queryFn: () => apiGet<PublicStats>("/stats/public"),
    retry: false,
  });
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => apiGet<UsersPage>("/users", (await getToken()) ?? undefined),
    retry: false,
  });
  const donations = useQuery({
    queryKey: ["admin-donations"],
    queryFn: async () => apiGet<Donation[]>("/admin/donations", (await getToken()) ?? undefined),
    retry: false,
  });

  const allDonations = donations.data ?? [];
  const mealsWasted = allDonations
    .filter((d) => d.status === "expired" || d.status === "cancelled")
    .reduce((s, d) => s + d.servings, 0);

  const setRole = useMutation({
    mutationFn: async (vars: { userId: string; role: string }) =>
      apiPatch(`/users/${vars.userId}/role`, { role: vars.role }, (await getToken()) ?? undefined),
    onSuccess: () => {
      toast.success("Role updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const cancelDonation = useMutation({
    mutationFn: async (donationId: string) =>
      apiPatch<Donation>(`/donations/${donationId}`, { status: "cancelled" }, (await getToken()) ?? undefined),
    onSuccess: () => {
      toast.success("Listing cancelled.");
      queryClient.invalidateQueries({ queryKey: ["admin-donations"] });
      queryClient.invalidateQueries({ queryKey: ["public-stats"] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const deleteDonation = useMutation({
    mutationFn: async (donationId: string) =>
      apiDelete<{ deleted: string }>(`/donations/${donationId}`, (await getToken()) ?? undefined),
    onSuccess: () => {
      toast.success("Listing removed permanently.");
      queryClient.invalidateQueries({ queryKey: ["admin-donations"] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const statCards = [
    { label: "Meals rescued", value: stats.data?.meals_saved ?? "—" },
    { label: "Meals wasted / lost", value: mealsWasted },
    { label: "Live listings", value: stats.data?.active_listings ?? "—" },
    { label: "Meals on offer", value: stats.data?.meals_available ?? "—" },
    { label: "Hotels", value: stats.data?.hotels ?? "—" },
    { label: "NGOs & ashrams", value: stats.data?.ngos ?? "—" },
    { label: "Volunteers", value: stats.data?.volunteers ?? "—" },
    { label: "Total users", value: users.data?.users.length ?? "—" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">System control</p>
      <h1 className="mt-1 font-heading text-3xl text-white">Admin dashboard</h1>
      <p className="mt-1 text-sm text-slate-400">Manage every user role and every donation on the platform.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => (
          <Card key={s.label} size="sm" className="glow-border bg-card">
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-white" data-testid={`admin-stat-${s.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
                {typeof s.value === "number" ? s.value.toLocaleString("en-IN") : s.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="users" className="mt-10">
        <TabsList data-testid="admin-tabs">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="donations">Donations</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <Card className="glow-border bg-card">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organisation</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users.data?.users ?? []).map((u) => (
                    <TableRow key={u.user_id} data-testid={`user-row-${u.user_id}`}>
                      <TableCell className="font-medium text-slate-100">
                        {u.org_name || u.contact_name || "—"}
                        {u.role === "pending" && (
                          <Badge variant="secondary" className="ml-2">
                            needs setup
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-slate-400">{u.email || "—"}</TableCell>
                      <TableCell className="text-slate-400">{u.city || "—"}</TableCell>
                      <TableCell>
                        <Select
                          value={u.role === "pending" ? undefined : u.role}
                          onValueChange={(v: string) => setRole.mutate({ userId: u.user_id, role: v })}
                        >
                          <SelectTrigger size="sm" className="w-40" data-testid={`user-role-select-${u.user_id}`}>
                            <SelectValue>{(v: string) => ROLE_LABELS[v] ?? v}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {(users.data?.roles ?? []).map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r] ?? r}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="donations" className="mt-4">
          <Card className="glow-border bg-card">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Listing</TableHead>
                    <TableHead>Donor</TableHead>
                    <TableHead>Meals</TableHead>
                    <TableHead>Safety deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allDonations.map((d) => (
                    <TableRow key={d.id} data-testid={`admin-donation-row-${d.id}`}>
                      <TableCell className="font-medium text-slate-100">{d.title}</TableCell>
                      <TableCell className="text-slate-400">{d.donor_name}</TableCell>
                      <TableCell className="text-slate-400">{d.servings}</TableCell>
                      <TableCell>
                        <ExpiryBadge expiresAt={d.expires_at} />
                        {d.status === "available" && (
                          <span className="ml-2 text-xs text-slate-500">{formatCountdown(d.expires_at)}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={STATUS_BADGE[d.status] ?? ""}>{d.status.replace("_", " ")}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {["available", "reserved"].includes(d.status) && (
                            <Button
                              variant="outline"
                              size="icon-xs"
                              onClick={() => cancelDonation.mutate(d.id)}
                              data-testid={`admin-cancel-donation-${d.id}`}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="icon-xs"
                            onClick={() => deleteDonation.mutate(d.id)}
                            data-testid={`admin-delete-donation-${d.id}`}
                          >
                            {deleteDonation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4 text-red-400" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
