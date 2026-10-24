import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  BookOpen,
  Gamepad2,
  Puzzle,
  CheckCircle2,
  Circle,
  ArrowLeft,
  Flame,
  Activity,
  Cpu,
  ShieldAlert,
  Radio,
} from "lucide-react";
import { getModule, fireLessons } from "@/lib/data";
import {
  ComingSoonModule,
  Panel,
  Bar,
  StatusPill,
  DisasterIllustration,
} from "@/components/ui-kit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/student/modules/$slug")({
  loader: ({ params }) => {
    const m = getModule(params.slug);
    if (!m) throw notFound();
    return { slug: m.slug };
  },
  head: ({ loaderData }) => {
    const m = loaderData ? getModule(loaderData.slug) : undefined;
    const t = m ? `${m.name} · ReadySphere` : "Module · ReadySphere";
    return {
      meta: [
        { title: t },
        { name: "description", content: m?.description ?? "Disaster module" },
        { property: "og:title", content: t },
        { property: "og:description", content: m?.description ?? "Disaster module" },
      ],
    };
  },
  component: ModulePage,
});

function ModulePage() {
  const { slug } = Route.useLoaderData();
  const m = getModule(slug)!;
  return (
    <div className="space-y-6">
      <Link
        to="/student/modules"
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="size-4" /> Back to all modules
      </Link>
      {m.status === "available" ? <FireEnvironment /> : <ComingSoonModule module={m} />}
    </div>
  );
}

function FireEnvironment() {
  const m = getModule("fire")!;
  const done = fireLessons.filter((l) => l.done).length;
  const pct = Math.round((done / fireLessons.length) * 100);

  return (
    <div className="space-y-6">
      {/* Hero Overview Card */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs grid md:grid-cols-[1fr_1.2fr]">
        <div className="relative aspect-[4/3] min-h-[260px] md:aspect-auto md:min-h-full bg-slate-50">
          <DisasterIllustration slug={m.slug} className="size-full" />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <StatusPill status="available" />
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200/60">
              <Flame className="size-3 text-red-500" /> High-Priority Hazard
            </span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {m.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {m.description}
          </p>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-slate-600">Curriculum Progress ({done} of {fireLessons.length} lessons completed)</span>
              <span className="text-blue-700">{pct}%</span>
            </div>
            <Bar value={pct} tone="blue" />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
              <Link to="/student/learn">Resume Module Lessons</Link>
            </Button>
            <Button asChild variant="outline" className="border-slate-200 hover:bg-slate-50">
              <Link to="/student/simulations">Launch Simulator</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* 3 Pathway Action Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            to: "/student/learn" as const,
            icon: BookOpen,
            t: "Interactive Lessons",
            d: "8 illustrated safety lessons with immediate knowledge check XP.",
            tone: "bg-blue-50 text-blue-700 border border-blue-200/60",
          },
          {
            to: "/student/challenges" as const,
            icon: Puzzle,
            t: "Judgement Challenges",
            d: "Timed hazard spotting and high-stress evacuation choices.",
            tone: "bg-amber-50 text-amber-700 border border-amber-200/60",
          },
          {
            to: "/student/simulations" as const,
            icon: Gamepad2,
            t: "Evacuation Simulator",
            d: "Floor plan navigation testing shortest path algorithms.",
            tone: "bg-indigo-50 text-indigo-700 border border-indigo-200/60",
          },
        ].map((x) => (
          <Link
            key={x.t}
            to={x.to}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-blue-300 hover:shadow-sm group"
          >
            <span className={`grid size-11 place-items-center rounded-xl ${x.tone}`}>
              <x.icon className="size-5" />
            </span>
            <p className="mt-4 font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              {x.t}
            </p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{x.d}</p>
          </Link>
        ))}
      </div>

      {/* PASS Protocol Reference & Virtual IoT Telemetry Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* PASS Protocol Guide */}
        <Panel title="Standard PASS Protocol · Fire Extinguisher Usage">
          <p className="text-xs text-slate-600 mb-4">
            Official NFPA & National Safety Council standard operating procedure taught in Grade 9:
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { step: "P", name: "Pull", desc: "Pull the safety pin to break the tamper seal." },
              { step: "A", name: "Aim", desc: "Aim the nozzle low, pointing at the base of fire." },
              { step: "S", name: "Squeeze", desc: "Squeeze the handle slowly and evenly." },
              { step: "S", name: "Sweep", desc: "Sweep nozzle from side to side until extinguished." },
            ].map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <span className="grid size-7 place-items-center rounded-lg bg-blue-600 font-display text-xs font-bold text-white mb-2">
                  {item.step}
                </span>
                <p className="text-xs font-bold text-slate-900">{item.name}</p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-normal">{item.desc}</p>
              </div>
            ))}
          </div>
        </Panel>

        {/* Virtual IoT Laboratory Widget */}
        <Panel
          title="Virtual Sensor Telemetry · Science Lab Node 01"
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
              <Radio className="size-3 text-emerald-600 animate-pulse" />
              Simulated Feed
            </span>
          }
        >
          <p className="text-xs text-slate-600 mb-4">
            Simulated ESP32 microcontroller sensor inputs for automated hazard detection:
          </p>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-700">
                  <Activity className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">MQ-2 Smoke Sensor</p>
                  <p className="text-[11px] text-slate-500">Threshold: 350 ppm</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-slate-800">142 ppm</span>
                <p className="text-[10px] font-semibold text-emerald-600">NORMAL</p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-700">
                  <Cpu className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">DHT22 Ambient Temperature</p>
                  <p className="text-[11px] text-slate-500">Threshold: 55°C</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-slate-800">26.4°C</span>
                <p className="text-[10px] font-semibold text-emerald-600">NOMINAL</p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-red-50 text-red-700">
                  <ShieldAlert className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Flame IR Photodiode</p>
                  <p className="text-[11px] text-slate-500">Wavelength: 760–1100 nm</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-slate-800">Inactive</span>
                <p className="text-[10px] font-semibold text-emerald-600">CLEAR</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Complete Learning Path */}
      <Panel title="Curriculum Learning Path (8 Lessons)">
        <ol className="grid gap-3 sm:grid-cols-2">
          {fireLessons.map((l, idx) => (
            <li
              key={l.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs transition-colors hover:border-blue-300"
            >
              {l.done ? (
                <CheckCircle2 className="size-4.5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="size-4.5 text-slate-400 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">
                  {idx + 1}. {l.title}
                </p>
                <p className="text-[11px] text-slate-500">{l.minutes} min read · +{l.xp} XP</p>
              </div>
              {l.done ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Done
                </span>
              ) : (
                <Link
                  to="/student/learn"
                  className="rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                >
                  Start
                </Link>
              )}
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

