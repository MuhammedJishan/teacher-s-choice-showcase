import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  GraduationCap,
  Presentation,
  Trophy,
  Zap,
  Target,
  ShieldCheck,
  Cpu,
  Compass,
} from "lucide-react";
import { Logo } from "@/components/app-shell";
import { modules } from "@/lib/data";
import { StatusPill, DisasterIllustration } from "@/components/ui-kit";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ReadySphere — Gamified Disaster Preparedness for Schools" },
      {
        name: "description",
        content:
          "Learn, practise and master fire, earthquake, flood and cyclone preparedness through lessons, challenges and simulations.",
      },
      { property: "og:title", content: "ReadySphere — Gamified Disaster Preparedness for Schools" },
      {
        property: "og:description",
        content:
          "Learn, practise and master disaster preparedness through lessons, challenges and simulations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, profile } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-semibold uppercase tracking-wider text-slate-500 sm:block font-mono">
              Emergency Preparedness Platform
            </span>
            {user ? (
              <Link
                to={
                  profile?.role === "teacher" || profile?.role === "admin" ? "/teacher" : "/student"
                }
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                My Workspace ({profile?.full_name ? profile.full_name.split(" ")[0] : "Active"})
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  search={{ redirect: undefined }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  search={{ redirect: "/student" }}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
                >
                  Launch Portal
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white py-16 sm:py-24">
        {/* Subtle background blueprint grid */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.03] bg-[radial-gradient(#1D4ED8_1px,transparent_1px)] [background-size:24px_24px]" />

        <div className="relative mx-auto max-w-7xl px-6">
          <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
            {/* Left Column: Mission & Highlights */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700 shadow-2xs">
                <ShieldCheck className="size-3.5 text-blue-600" />
                <span>Multi-Hazard Preparedness Education System</span>
              </div>

              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Be ready for{" "}
                <span className="text-blue-600 underline decoration-blue-200 underline-offset-4">
                  every hazard
                </span>{" "}
                — before it occurs.
              </h1>

              <p className="mt-5 max-w-xl text-base text-slate-600 leading-relaxed sm:text-lg">
                ReadySphere bridges theoretical safety drills with interactive engineering: gamified
                decision challenges, simulated sensor monitoring, and intelligent evacuation
                pathfinding for schools.
              </p>

              {/* Engineering Feature Badges */}
              <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                  <Zap className="mx-auto mb-1 size-5 text-amber-500" />
                  <p className="text-xs font-bold text-slate-900">XP & Missions</p>
                  <p className="text-[10px] text-slate-500">Gamified drills</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                  <Cpu className="mx-auto mb-1 size-5 text-blue-600" />
                  <p className="text-xs font-bold text-slate-900">Virtual IoT Labs</p>
                  <p className="text-[10px] text-slate-500">MQ-2 & DHT22 sim</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                  <Compass className="mx-auto mb-1 size-5 text-emerald-600" />
                  <p className="text-xs font-bold text-slate-900">Dijkstra Path</p>
                  <p className="text-[10px] text-slate-500">Safe evacuation</p>
                </div>
              </div>
            </div>

            {/* Right Column: Portal Gateway Cards */}
            <div className="rounded-3xl border border-slate-200/90 bg-slate-50/60 p-6 sm:p-8 shadow-sm">
              <div className="mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600 font-mono">
                  PORTAL ACCESS
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                  Choose Workspace
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Select your role to explore the interactive ReadySphere environment.
                </p>
              </div>

              <div className="space-y-4">
                <RoleButton
                  to="/student"
                  icon={GraduationCap}
                  title="Student Portal"
                  badge="Fire Safety Focus"
                  desc="Interactive fire prevention lessons, PASS extinguisher techniques, decision drills, and evacuation simulations."
                  color="blue"
                />
                <RoleButton
                  to="/teacher"
                  icon={Presentation}
                  title="Teacher Portal"
                  badge="Class Management"
                  desc="Assign missions to Grade 9, configure custom smoke/fire scenarios, and audit preparedness."
                  color="indigo"
                />
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 font-medium">
                <span>Academic Demo Mode</span>
                <span className="rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 font-mono text-[10px] font-bold">
                  Zero Setup Required
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Disaster Modules Showcase */}
      <section className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
        <div className="mb-10 text-center">
          <span className="inline-block rounded-full bg-blue-50 border border-blue-200/70 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-blue-700">
            COMPREHENSIVE SAFETY CURRICULUM
          </span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Multi-Disaster Modules
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            Each curriculum pairs conceptual safety protocols with technical engineering
            simulations. Fire Safety is live now with four additional modules in development.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {modules.map((m) => (
            <Link
              key={m.slug}
              to={m.status === "available" ? "/student/modules/$slug" : "/student/modules"}
              params={{ slug: m.slug }}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <DisasterIllustration
                  slug={m.slug}
                  className="size-full transition-transform duration-500 group-hover:scale-105"
                  disabled={m.status !== "available"}
                />
              </div>
              <div className="p-4 flex flex-1 flex-col justify-between">
                <div>
                  <StatusPill status={m.status} />
                  <p className="mt-2 font-display text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {m.name}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 font-medium">
                  <span>{m.lessons} lessons</span>
                  <span className="font-bold text-blue-600 inline-flex items-center gap-0.5">
                    {m.status === "available" ? "Explore" : "Preview"}{" "}
                    <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Academic Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500 leading-relaxed">
        <p className="font-semibold text-slate-700">
          ReadySphere · Campus Emergency Preparedness &amp; Evacuation Platform
        </p>
        <p className="mt-1">
          Designed for academic demonstration and campus safety education. Follow official
          institutional emergency protocols during live events.
        </p>
      </footer>
    </div>
  );
}

function RoleButton({
  to,
  icon: Icon,
  title,
  badge,
  desc,
  color,
}: {
  to: "/student" | "/teacher";
  icon: typeof GraduationCap;
  title: string;
  badge: string;
  desc: string;
  color: "blue" | "indigo";
}) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-sm"
    >
      <span
        className={
          color === "blue"
            ? "grid size-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200/60 group-hover:bg-blue-600 group-hover:text-white transition-colors"
            : "grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 group-hover:bg-indigo-600 group-hover:text-white transition-colors"
        }
      >
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
            {title}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {badge}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500 leading-relaxed">{desc}</p>
      </div>
    </Link>
  );
}
