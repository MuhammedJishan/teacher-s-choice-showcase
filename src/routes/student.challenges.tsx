import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Puzzle,
  Timer,
  Zap,
  ArrowRight,
  RotateCcw,
  Clock,
  History,
} from "lucide-react";
import { challenges, sampleQuiz } from "@/lib/data";
import { PageHeader, Panel, Bar } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useStudentProgress } from "@/lib/student-progress-context";

export const Route = createFileRoute("/student/challenges")({
  head: () => ({
    meta: [
      { title: "Challenges & Quizzes · ReadySphere" },
      {
        name: "description",
        content: "Hazard spotting, decision challenges and scenario quizzes.",
      },
      { property: "og:title", content: "Challenges & Quizzes · ReadySphere" },
      {
        property: "og:description",
        content: "Hazard spotting, decision challenges and scenario quizzes.",
      },
    ],
  }),
  component: Challenges,
});

function Challenges() {
  const { quizResults, isPersisted } = useStudentProgress();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Decision Training"
        title="Challenges & quizzes"
        description="Test your immediate disaster response instincts. Every quiz attempt is stored in PostgreSQL and scored based on NFPA safety standards."
      />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Quiz />

          {/* Previous Quiz Results Panel */}
          {quizResults.length > 0 && (
            <Panel
              title="Your Quiz History (Supabase Database)"
              action={
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <History className="size-3.5" /> {quizResults.length} Attempt
                  {quizResults.length > 1 ? "s" : ""}
                </span>
              }
            >
              <div className="space-y-2.5">
                {quizResults.map((qr) => {
                  const pct = Math.round((qr.score / Math.max(qr.total_questions, 1)) * 100);
                  const isPass = pct >= 66;
                  return (
                    <div
                      key={qr.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="font-bold text-slate-900 truncate">{qr.quiz_name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock className="size-3" />
                          {new Date(qr.attempted_at).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                            isPass
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {qr.score}/{qr.total_questions} ({pct}%)
                        </span>
                        <span className="font-mono font-bold text-blue-700">
                          +{qr.score * 30} XP
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>

        <Panel title="Fire Safety timed challenges (Sample Drills)">
          <p className="text-xs text-slate-500 mb-4">
            High-stress decision drills with countdown timers to build fast recall under pressure:
          </p>
          <div className="space-y-3">
            {challenges.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 transition-all hover:border-blue-300"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200/60 shrink-0">
                  {c.type === "Timed mission" ? (
                    <Timer className="size-5" />
                  ) : (
                    <Puzzle className="size-5" />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                    {c.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {c.type} · {c.minutes} min duration
                  </p>
                </div>
                {c.done ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200/70 shrink-0">
                    {c.score}% Pass
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200/60 shrink-0">
                    +{c.xp} XP
                  </span>
                )}
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Quiz() {
  const { saveQuizResult, isPersisted } = useStudentProgress();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const q = sampleQuiz[i]!;

  const pick = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k === q.answer) setScore((s) => s + 1);
  };

  const next = () => {
    if (i + 1 >= sampleQuiz.length) {
      setFinished(true);
      // Persist quiz result to Supabase quiz_results table
      saveQuizResult("Scenario Quiz · Evacuation Choices", score, sampleQuiz.length);
    } else {
      setI(i + 1);
      setPicked(null);
    }
  };

  const reset = () => {
    setI(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  };

  if (finished)
    return (
      <Panel className="text-center py-10">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-blue-600 text-white shadow-md">
          <Zap className="size-8" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">
          {score} of {sampleQuiz.length} Correct
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          You earned <b className="text-blue-700">+{score * 30} XP</b> for your disaster safety
          decisions.
        </p>
        {isPersisted && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="size-3.5" /> Saved to Supabase quiz_results table
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <Button
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            onClick={reset}
          >
            <RotateCcw className="size-4 mr-1.5" /> Retake Scenario Quiz
          </Button>
        </div>
      </Panel>
    );

  return (
    <Panel
      title="Scenario Quiz · Evacuation Choices"
      action={
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-600">
          Question {i + 1} of {sampleQuiz.length}
        </span>
      }
    >
      <div className="mb-5">
        <Bar value={((i + (picked !== null ? 1 : 0)) / sampleQuiz.length) * 100} tone="blue" />
      </div>

      <p className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
        {q.q}
      </p>

      <div className="mt-5 space-y-2.5">
        {q.options.map((o, k) => {
          const isSelected = picked === k;
          const isCorrect = picked !== null && k === q.answer;
          const isWrong = isSelected && k !== q.answer;

          return (
            <button
              key={o}
              onClick={() => pick(k)}
              disabled={picked !== null}
              className={cn(
                "flex w-full items-center gap-3.5 rounded-xl border p-3.5 sm:p-4 text-left text-xs sm:text-sm font-medium transition-all",
                picked === null &&
                  "border-slate-200/80 bg-white hover:border-blue-400 hover:bg-blue-50/40",
                isCorrect &&
                  "border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold shadow-2xs",
                isWrong && "border-red-400 bg-red-50 text-red-950 font-semibold",
                picked !== null &&
                  !isCorrect &&
                  !isWrong &&
                  "border-slate-200 bg-slate-50/50 text-slate-500 opacity-70",
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold",
                  isCorrect
                    ? "bg-emerald-600 text-white"
                    : isWrong
                      ? "bg-red-600 text-white"
                      : "bg-slate-100 text-slate-700",
                )}
              >
                {String.fromCharCode(65 + k)}
              </span>
              <span className="flex-1 leading-relaxed">{o}</span>
              {isCorrect && <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />}
              {isWrong && <XCircle className="size-5 text-red-600 shrink-0" />}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="mt-5 animate-in fade-in slide-in-from-bottom-2 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 text-xs sm:text-sm text-slate-800">
          <div className="flex items-start gap-2">
            <span className="font-bold text-slate-900">
              {picked === q.answer ? "✓ Correct Decision: " : "✗ Safety Hazard: "}
            </span>
            <span className="leading-relaxed">{q.why}</span>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              onClick={next}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-2xs"
            >
              {i + 1 >= sampleQuiz.length ? "Finish Quiz" : "Next Question"}{" "}
              <ArrowRight className="size-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
