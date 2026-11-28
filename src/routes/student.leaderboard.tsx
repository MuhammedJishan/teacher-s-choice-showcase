import { createFileRoute } from "@tanstack/react-router";
import { Crown, Trophy, Sparkles } from "lucide-react";
import { leaderboard } from "@/lib/data";
import { PageHeader, Panel } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/student/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard · ReadySphere" },
      { name: "description", content: "See how your preparedness XP compares." },
      { property: "og:title", content: "Leaderboard · ReadySphere" },
      { property: "og:description", content: "See how your preparedness XP compares." },
    ],
  }),
  component: StudentLeaderboardPage,
});

function StudentLeaderboardPage() {
  const [a, b, c] = leaderboard as [
    (typeof leaderboard)[0],
    (typeof leaderboard)[0],
    (typeof leaderboard)[0],
  ];
  const podium = [
    { p: b, n: 2, h: "h-24 sm:h-28", bg: "bg-blue-800" },
    { p: a, n: 1, h: "h-32 sm:h-36", bg: "bg-blue-600" },
    { p: c, n: 3, h: "h-18 sm:h-20", bg: "bg-slate-700" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cohort Standings"
        title="Grade 9 preparedness leaderboard"
        description="Rankings based on total disaster preparedness XP earned from lessons, interactive simulations, and emergency response drills."
      />

      {/* Podium Display */}
      <div className="mb-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="grid grid-cols-3 items-end gap-3 sm:gap-6 sm:mx-auto sm:max-w-lg">
          {podium.map(({ p, n, h, bg }) => (
            <div key={p.name} className="text-center flex flex-col items-center">
              {n === 1 ? (
                <Crown className="mx-auto mb-1 size-7 text-amber-500 animate-bounce" />
              ) : (
                <div className="h-7" />
              )}
              <span className="grid size-12 sm:size-14 place-items-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 font-display text-sm sm:text-base font-bold text-white shadow-xs">
                {p.name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
              </span>
              <p className="mt-2 text-xs sm:text-sm font-bold text-slate-900 truncate max-w-full">
                {p.name.split(" ")[0]}
              </p>
              <p className="text-[11px] font-mono font-semibold text-blue-700">
                {p.xp.toLocaleString()} XP
              </p>
              <div
                className={cn(
                  "mt-3 w-full flex items-center justify-center rounded-t-2xl font-display text-xl sm:text-2xl font-bold text-white shadow-2xs",
                  h,
                  bg,
                )}
              >
                #{n}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Leaderboard Table */}
      <Panel title="All Grade 9 Learners">
        <div className="divide-y divide-slate-100">
          {leaderboard.map((s, i) => (
            <div
              key={s.name}
              className={cn(
                "flex items-center gap-3 sm:gap-4 rounded-xl px-3 sm:px-4 py-3 transition-colors",
                s.me
                  ? "bg-blue-50/80 border-l-4 border-blue-600 shadow-2xs"
                  : "hover:bg-slate-50/70",
              )}
            >
              <span
                className={cn(
                  "w-7 font-mono text-xs font-bold",
                  i < 3 ? "text-blue-600 font-extrabold" : "text-slate-400",
                )}
              >
                #{i + 1}
              </span>

              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                  {s.name}
                  {s.me && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.2 text-[10px] font-bold text-white">
                      You
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500 sm:hidden">{s.cls}</p>
              </div>

              <span className="hidden sm:block text-xs font-medium text-slate-500 w-24">
                {s.cls}
              </span>

              <div className="text-right w-24">
                <span className="text-xs font-semibold text-slate-700">Score {s.score}%</span>
              </div>

              <div className="text-right w-24">
                <span className="font-mono text-xs font-bold text-blue-700">
                  {s.xp.toLocaleString()} XP
                </span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
