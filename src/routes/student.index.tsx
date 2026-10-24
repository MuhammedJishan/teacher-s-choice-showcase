import { createFileRoute, Link } from "@tanstack/react-router";
import { Zap, Flame, Trophy, Target, BookOpen, Gamepad2, Award, ArrowRight, CalendarClock, Sparkles } from "lucide-react";
import { student, modules, badges, recentActivities, fireLessons, simulations, upcomingAssignments } from "@/lib/data";
import { ModuleCard, Panel, StatCard, Bar, Ring, toneClass } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/student/")({
  head: () => ({
    meta: [
      { title: "Student Dashboard · ReadySphere" },
      { name: "description", content: "Your preparedness score, XP, badges and next missions." },
      { property: "og:title", content: "Student Dashboard · ReadySphere" },
      { property: "og:description", content: "Your preparedness score, XP, badges and next missions." },
    ],
  }),
  component: StudentDashboard,
});

const fireProgress = Math.round((fireLessons.filter((l) => l.done).length / fireLessons.length) * 100);

function StudentDashboard() {
  const xpPct = Math.round((student.xp / student.nextLevelXp) * 100);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Nirapotta-inspired Blue Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-6 sm:p-8 text-white shadow-sm">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
        <div className="relative grid items-center gap-6 sm:gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs text-white">
              <Sparkles className="size-3.5 text-blue-200" />
              <span>ACADEMIC CSE CAPSTONE · ACTIVE SESSION</span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Welcome back, {student.name.split(" ")[0]}!
            </h1>
            <p className="mt-2 text-sm text-blue-100 max-w-xl leading-relaxed">
              You are <b className="text-white underline decoration-amber-400 decoration-2">{student.nextLevelXp - student.xp} XP</b> away from Level {student.level + 1}. Maintain your {student.streak}-day streak by completing today's hazard review.
            </p>
            <div className="mt-5 max-w-md">
              <div className="mb-2 flex justify-between text-xs font-medium text-blue-100">
                <span>Level {student.level} · {student.levelTitle}</span>
                <span className="font-bold text-white">{student.xp} / {student.nextLevelXp} XP</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-900/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-300 transition-all duration-700"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="bg-white text-blue-700 hover:bg-blue-50 font-semibold shadow-xs">
                <Link to="/student/learn">
                  Continue learning <ArrowRight className="size-4 ml-1" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                <Link to="/student/simulations">
                  Evacuation simulator
                </Link>
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md text-white text-center flex flex-col items-center justify-center">
            <Ring value={student.preparedness} size={140} label="Preparedness" />
            <p className="mt-2 text-xs font-medium text-blue-100">Grade 9 Benchmarked</p>
          </div>
        </div>
      </section>

      {/* Compact Stat Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total XP" value={student.xp.toLocaleString()} hint="+340 earned this week" icon={Zap} tone="amber" />
        <StatCard label="Current level" value={student.level} hint={student.levelTitle} icon={Target} tone="indigo" />
        <StatCard label="Learning streak" value={`${student.streak} days`} hint="Personal best: 12 days" icon={Flame} tone="red" />
        <StatCard label="Leaderboard" value={`#${student.rank}`} hint="in Grade 9 cohort" icon={Trophy} tone="blue" />
      </div>

      {/* Multi-hazard Modules Section */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
              <span className="size-1.5 rounded-full bg-blue-600" />
              Curriculum Hazards
            </span>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Disaster modules</h2>
          </div>
          <Link to="/student/modules" className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 hover:underline">
            View all 5 modules <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {modules.slice(0, 4).map((m) => (
            <ModuleCard
              key={m.slug}
              module={m}
              base="/student/modules"
              progress={m.slug === "fire" ? fireProgress : undefined}
            />
          ))}
        </div>
      </section>

      {/* Recommended Missions & Assignments */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="Recommended missions"
          className="lg:col-span-2"
          action={
            <Link to="/student/learn" className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline">
              See all
            </Link>
          }
        >
          <div className="space-y-3">
            {[
              {
                icon: BookOpen,
                t: fireLessons[5]!.title,
                s: `Lesson 06 · ${fireLessons[5]!.minutes} min read`,
                xp: fireLessons[5]!.xp,
                to: "/student/learn" as const,
                tone: "blue" as const,
              },
              {
                icon: Gamepad2,
                t: simulations[2]!.title,
                s: `Evacuation simulation · ${simulations[2]!.difficulty}`,
                xp: simulations[2]!.xp,
                to: "/student/simulations" as const,
                tone: "indigo" as const,
              },
              {
                icon: Target,
                t: "Know Your Alarms",
                s: "Decision challenge · 4 min test",
                xp: 80,
                to: "/student/challenges" as const,
                tone: "amber" as const,
              },
            ].map((r) => (
              <Link
                key={r.t}
                to={r.to}
                className="group flex items-center gap-4 rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 transition-all hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-2xs"
              >
                <span className={`grid size-10 place-items-center rounded-xl ${toneClass(r.tone)}`}>
                  <r.icon className="size-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                    {r.t}
                  </p>
                  <p className="text-xs text-slate-500">{r.s}</p>
                </div>
                <span className="rounded-full bg-amber-50 border border-amber-200/60 px-2.5 py-1 text-xs font-bold text-amber-700 shrink-0">
                  +{r.xp} XP
                </span>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel title="Upcoming assignments">
          <div className="space-y-3">
            {upcomingAssignments.map((a) => (
              <div key={a.title} className="flex gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700">
                  <CalendarClock className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Due {a.due} · Assigned by {a.by}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Recent Activity & Badges */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recent activity">
          <ul className="space-y-3.5">
            {recentActivities.map((a) => (
              <li key={a.title} className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-blue-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-slate-800 truncate">{a.title}</p>
                  <p className="text-[11px] text-slate-400">{a.time}</p>
                </div>
                <span className="text-xs font-bold text-amber-600 shrink-0">+{a.xp} XP</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Earned badges"
          action={
            <Link to="/student/achievements" className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline">
              All badges ({badges.length})
            </Link>
          }
        >
          <div className="grid grid-cols-4 gap-3">
            {badges
              .filter((b) => b.earned)
              .map((b) => (
                <div key={b.id} className="text-center group">
                  <span className={`mx-auto grid size-13 place-items-center rounded-2xl transition-transform group-hover:scale-105 ${toneClass(b.tone)}`}>
                    <Award className="size-6" />
                  </span>
                  <p className="mt-2 text-[11px] font-semibold text-slate-700 leading-tight line-clamp-1">{b.name}</p>
                </div>
              ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

