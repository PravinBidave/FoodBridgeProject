import { SignIn } from "@clerk/react";
import { Link } from "react-router-dom";
import { HeartHandshake, ShieldCheck, MapPin } from "lucide-react";
import { PHOTOS } from "@/lib/photos";

export default function SignInPage() {
  return (
    <div className="flex min-h-[calc(100svh-4rem)]">
      <div className="hidden flex-1 flex-col justify-between bg-card p-10 lg:flex">
        <Link to="/" className="font-heading text-lg font-extrabold text-slate-100">
          Food<span className="text-emerald-400">Bridge</span>
        </Link>
        <div className="space-y-6">
          <img
            src={PHOTOS.volunteers}
            alt="Volunteers packing surplus meals"
            className="glow-border h-64 w-full rounded-2xl object-cover"
          />
          <div className="space-y-3">
            {[
              { icon: ShieldCheck, text: "AI food-safety windows on every listing" },
              { icon: MapPin, text: "Live map of donations near you" },
              { icon: HeartHandshake, text: "Trusted by hotels, ashrams and volunteers" },
            ].map(({ icon: Icon, text }) => (
              <p key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <Icon className="h-4 w-4 text-emerald-400" /> {text}
              </p>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">Rescuing surplus food across the city, every day.</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          withSignUp
          fallbackRedirectUrl="/"
        />
      </div>
    </div>
  );
}
