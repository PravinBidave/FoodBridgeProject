import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, KeyRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiPost, errMsg } from "@/lib/api";
import { useToken } from "@/lib/auth";
import type { Claim, Donation } from "@/lib/types";

/** NGO claim flow for one donation: optional servings override + coordination note. */
export default function ClaimDialog({ donation, onClose }: { donation: Donation | null; onClose: () => void }) {
  const getToken = useToken();
  const queryClient = useQueryClient();
  const [servings, setServings] = useState("");
  const [notes, setNotes] = useState("");

  const claim = useMutation({
    mutationFn: async (donationId: string) => {
      const body: { servings?: number; notes: string } = {
        notes,
        ...(servings.trim() ? { servings: Number(servings) } : {}),
      };
      return apiPost<Claim>(`/donations/${donationId}/claims`, body, (await getToken()) ?? undefined);
    },
    onSuccess: (c) => {
      toast.success(`Claim sent to ${c.donor_name}. You'll see it under "My claims".`);
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: ["claims-mine"] });
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Dialog open={!!donation} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="claim-dialog">
        <DialogHeader>
          <DialogTitle>Claim this donation</DialogTitle>
          <DialogDescription>
            {donation?.title} — {donation?.servings} servings from {donation?.donor_name}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="claim-servings">Meals you will collect</Label>
            <Input
              id="claim-servings"
              type="number"
              min={1}
              placeholder={String(donation?.servings ?? "")}
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              data-testid="claim-servings-input"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="claim-notes">Coordination note (optional)</Label>
            <Textarea
              id="claim-notes"
              placeholder="e.g. We can send a van between 6–8 pm."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-testid="claim-notes-input"
            />
          </div>
          <p className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-950/40 p-3 text-xs text-emerald-200">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
            After the donor approves, you'll receive a 4-digit pickup code — share it with the volunteer at
            handover to verify delivery.
          </p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} data-testid="claim-cancel-button">
            Cancel
          </Button>
          <Button
            onClick={() => donation && claim.mutate(donation.id)}
            disabled={claim.isPending}
            data-testid="claim-submit-button"
          >
            {claim.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send claim request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
