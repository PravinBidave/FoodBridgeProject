import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowRight,
  Bike,
  BrainCircuit,
  Building2,
  Clock,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import DonationCard from "@/components/DonationCard";
import { apiGet } from "@/lib/api";
import { HERO_IMAGE, PHOTOS } from "@/lib/photos";
import type { Donation, PublicStats } from "@/lib/types";

const fmt = (n: number | undefined) => (n == null ? "—" : n.toLocaleString("en-IN"));

const STEPS = [
  {
    icon: Building2,
    title: "Hotels post surplus",
    text: "Banquet leftovers, bakery baskets, produce crates — posted with quantity, photo and a safety deadline in under a minute.",
  },
  {
    icon: HeartHandshake,
    title: "NGOs claim instantly",
    text: "Ashrams and NGOs see live listings sorted by distance and claim what their kitchen can serve next.",
  },
  {
    icon: Bike,
    title: "Volunteers deliver",
    text: "A volunteer accepts the pickup, rides over and completes a code-verified handover at the shelter.",
  },
];

const AI_FEATURES = [
  {
    icon: Sparkles,
    title: "AI portion estimator",
    text: "Snap the surplus — AI converts trays and kilograms into an exact people-served count.",
  },
  {
    icon: ShieldCheck,
    title: "AI safety advisor",
    text: "Computes the safe transit window from cook time, food type and deadline before you post.",
  },
  {
    icon: BrainCircuit,
    title: "Smart matcher",
    text: "Suggests the nearest verified NGOs and ashrams most likely to accept your donation.",
  },
];

const ROLES = [
  {
    icon: Building2,
    title: "Hotels & banquet halls",
    text: "Turn surplus into impact and cut food-waste costs.",
    cta: "Register as donor",
  },
  {
    icon: HeartHandshake,
    title: "NGOs & ashrams",
    text: "Feed more people with live, nearby, safe surplus food.",
    cta: "Register as NGO",
  },
  {
    icon: Bike,
    title: "Volunteers",
    text: "Give 30 minutes — deliver a neighbourhood's meals.",
    cta: "Become a volunteer",
  },
];

export default function Landing() {
  // Non-blocking probes: the shell renders identically with or without the backend.
  const stats = useQuery({
    queryKey: ["public-stats"],
    queryFn: () => apiGet<PublicStats>("/stats/public"),
    retry: false,
  });
  const listings = useQuery({
    queryKey: ["donations", "preview"],
    queryFn: () => apiGet<Donation[]>("/donations?limit=3"),
    retry: false,
  });

  return (
    <div className="bg-radial-fade">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <img
          src={HERO_IMAGE}
          alt="3D illustration of hotel surplus food carried to a shelter"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11,17,24,0.82) 0%, rgba(11,17,24,0.94) 70%, #0B1118 100%)",
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:py-32">
          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Badge className="border border-emerald-500/30 bg-emerald-950/70 text-emerald-300">
                <Sparkles className="mr-1 h-3 w-3" /> Smart food waste management & donation
              </Badge>
              <h1 className="mt-5 font-heading text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
                Turn hotel surplus into
                <span className="text-emerald-400"> someone's lifeline</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                FoodBridge connects hotels with surplus food to NGOs, ashrams and volunteers nearby —
                with AI meal estimates, food-safety deadlines and live map tracking.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/donations">
                  <Button size="lg" data-testid="hero-browse-button">
                    Browse live donations <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/sign-up">
                  <Button size="lg" variant="outline" data-testid="hero-register-button">
                    Register your organisation
                  </Button>
                </Link>
              </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="grid grid-cols-2 gap-4"
          >
            {[
              { label: "Meals rescued", value: fmt(stats.data?.meals_saved), icon: HeartHandshake },
              { label: "Live listings", value: fmt(stats.data?.active_listings), icon: Clock },
              { label: "Partner hotels", value: fmt(stats.data?.hotels), icon: Building2 },
              { label: "NGOs & ashrams", value: fmt(stats.data?.ngos), icon: MapPin },
            ].map(({ label, value, icon: Icon }) => (
              <Card key={label} size="sm" className="glow-border tilt-card bg-card/90 backdrop-blur">
                <CardContent className="p-4">
                  <Icon className="h-5 w-5 text-emerald-400" />
                  <p className="mt-3 font-heading text-3xl font-extrabold text-white" data-testid={`stat-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
                    {value}
                  </p>
                  <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
                </CardContent>
              </Card>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">How it works</p>
            <h2 className="mt-2 font-heading text-3xl text-white">From banquet hall to shelter table</h2>
          </div>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
            >
              <Card className="glow-border tilt-card h-full bg-card">
                <CardContent className="space-y-3 p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <step.icon className="h-6 w-6" />
                  </span>
                  <h3 className="font-heading text-lg text-white">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-400">{step.text}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Live listings preview */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Right now</p>
            <h2 className="mt-2 font-heading text-3xl text-white">Live food listings</h2>
          </div>
          <Link to="/donations">
            <Button variant="ghost" data-testid="landing-see-all-button">
              See all <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </div>
        {listings.data && listings.data.length > 0 ? (
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {listings.data.map((d, i) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
              >
                <DonationCard donation={d} />
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
            No live listings right now — the next surplus post appears here the moment a hotel shares it.
          </p>
        )}
      </section>

      {/* AI features */}
      <section className="border-y border-emerald-500/10 bg-card/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Built-in intelligence</p>
          <h2 className="mt-2 font-heading text-3xl text-white">AI that keeps food safe and moving</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {AI_FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
              >
                <Card className="glow-border tilt-card h-full bg-card">
                  <CardContent className="space-y-3 p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                      <f.icon className="h-6 w-6" />
                    </span>
                    <h3 className="font-heading text-lg text-white">{f.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-400">{f.text}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Join the bridge</p>
        <h2 className="mt-2 font-heading text-3xl text-white">Three roles, one mission</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {ROLES.map((r, i) => (
            <motion.div
              key={r.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
            >
              <Card className="glow-border tilt-card h-full bg-card">
                <CardContent className="flex h-full flex-col gap-3 p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <r.icon className="h-6 w-6" />
                  </span>
                  <h3 className="font-heading text-lg text-white">{r.title}</h3>
                  <p className="flex-1 text-sm leading-relaxed text-slate-400">{r.text}</p>
                  <Link to="/sign-up">
                    <Button variant="outline" size="sm" data-testid={`role-cta-${r.title.split(" ")[0].toLowerCase()}`}>
                      {r.cta}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA banner */}
      <section className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl px-4 pb-20 sm:px-6">
        <div className="glow-border relative overflow-hidden rounded-3xl">
          <img src={PHOTOS.shelter} alt="Warm meals served at a community shelter" className="absolute inset-0 h-full w-full object-cover opacity-40" />
          <div className="relative flex flex-col items-center gap-4 bg-[#0B1118]/70 px-6 py-16 text-center">
            <h2 className="font-heading text-3xl text-white sm:text-4xl">Every plate counts tonight</h2>
            <p className="max-w-lg text-sm text-slate-300">
              Register your hotel, ashram or volunteer group — it takes two minutes and dinner starts with you.
            </p>
            <Link to="/sign-up">
              <Button size="lg" data-testid="footer-cta-register">
                Get started free <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
