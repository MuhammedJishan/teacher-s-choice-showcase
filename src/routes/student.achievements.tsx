import { createFileRoute } from "@tanstack/react-router";
import { Award, Lock, Sparkles, CheckCircle2 } from "lucide-react";
import { PageHeader, toneClass } from "@/components/ui-kit";
import { cn } from "@/lib/utils";
import { useStudentProgress } from "@/lib/student-progress-context";

export const Route = createFileRoute("/student/achievements")({
  head: () => ({
    meta: [
      { title: "Achievements · ReadySphere" },
      { name: "description", content: "Badges earned for safe preparedness decisions." },
      { property: "og:title", content: "Achievements · ReadySphere" },
      { property: "og:description", content: "Badges earned for safe preparedness decisions." },
    ],
  }),
  component: StudentAchievementsPage,
});

function StudentAchievementsPage() {
  const { badges } = useStudentProgress();
  const earned = badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Milestones & Recognition"
        title="Preparedness badges"
        description={`${earned} of ${badges.length} badges unlocked. Badges recognize mastery of emergency response procedures, calm decision making, and safety habit streaks.`}
      />

      {/* Progress Card */}
      <div className="flex items-center justify-between rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-600 text-white shadow-2xs">
            <Sparkles className="size-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">Completion Milestone</p>
            <p className="text-xs text-slate-600">
              {earned < badges.length ? (
                <>
                  Unlock <b>{badges.length - earned} more</b> badge
                  {badges.length - earned > 1 ? "s" : ""} to reach the <b>Grand Campus Guardian</b>{" "}
                  tier.
                </>
              ) : (
                <>
                  All preparedness badges unlocked! You have achieved <b>Master Campus Guardian</b>{" "}
                  status.
                </>
              )}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold text-blue-700 border border-blue-200 shadow-2xs">
          {earned} / {badges.length} Unlocked
        </span>
      </div>

      {/* Badges Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {badges.map((b) => (
          <div
            key={b.id}
            className={cn(
              "flex flex-col items-center justify-between rounded-2xl border p-6 text-center transition-all duration-300",
              b.earned
                ? "border-slate-200/80 bg-white shadow-xs hover:-translate-y-1 hover:border-blue-300 hover:shadow-sm"
                : "border-slate-200 bg-slate-50/60 opacity-60",
            )}
          >
            <div className="w-full flex flex-col items-center">
              <span
                className={cn(
                  "grid size-20 place-items-center rounded-3xl transition-transform hover:scale-105",
                  b.earned ? toneClass(b.tone) : "bg-slate-200 text-slate-400",
                )}
              >
                {b.earned ? <Award className="size-10" /> : <Lock className="size-8" />}
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900 leading-snug">
                {b.name}
              </h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed max-w-xs">{b.desc}</p>
            </div>

            <div className="mt-5 pt-3 w-full border-t border-slate-100 flex justify-center">
              {b.earned ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200/80">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  Unlocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                  <Lock className="size-3" /> Locked
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
