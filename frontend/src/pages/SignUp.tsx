import { SignUp } from "@clerk/react";
import { Building2, Bike, HeartHandshake } from "lucide-react";
import { PHOTOS } from "@/lib/photos";

export default function SignUpPage() {
  return (
    <div className="flex min-h-[calc(100svh-4rem)]">
      <div className="hidden flex-1 flex-col justify-between bg-card p-10 lg:flex">
        <div className="space-y-6">
          <img
            src={PHOTOS.banquet}
            alt="Hotel banquet surplus ready for rescue"
            className="glow-border h-64 w-full rounded-2xl object-cover"
          />
          <div className="space-y-3">
            {[
              { icon: Building2, text: "Hotels — post surplus in under a minute" },
              { icon: HeartHandshake, text: "NGOs & ashrams — claim safe, nearby food" },
              { icon: Bike, text: "Volunteers — deliver and verify with a code" },
            ].map(({ icon: Icon, text }) => (
              <p key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <Icon className="h-4 w-4 text-emerald-400" /> {text}
              </p>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">You'll pick your role and add your location right after sign-up.</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/onboarding" />
      </div>
    </div>
  );
}
