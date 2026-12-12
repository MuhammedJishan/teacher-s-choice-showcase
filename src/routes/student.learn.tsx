import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  CheckCircle2,
  PlayCircle,
  Clock,
  Sparkles,
  BookOpen,
  Flame,
  Activity,
  Waves,
  Wind,
  HeartPulse,
  Search,
  CheckSquare,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  BookMarked,
  Layers,
  Award,
} from "lucide-react";
import {
  ALL_CURRICULUM_LESSONS,
  HAZARD_CATEGORIES,
  type HazardCategorySlug,
  type CurriculumLesson,
  getLessonById,
} from "@/lib/curriculum-data";
import { PageHeader, Panel, Bar } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useStudentProgress } from "@/lib/student-progress-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/student/learn")({
  head: () => ({
    meta: [
      { title: "Multi-Hazard Learning Hub · ReadySphere" },
      {
        name: "description",
        content:
          "Comprehensive 40-lesson disaster preparedness curriculum covering Fire, Earthquake, Flood, Cyclone, and General First Aid.",
      },
      { property: "og:title", content: "Multi-Hazard Learning Hub · ReadySphere" },
      {
        property: "og:description",
        content:
          "Accredited safety curriculum with interactive lesson readers, key takeaways, and persistent progress.",
      },
    ],
  }),
  component: MultiHazardLearnPage,
});

type CategoryFilter = "all" | HazardCategorySlug;
type StatusFilter = "all" | "completed" | "incomplete";

function getCategoryIcon(slug: HazardCategorySlug) {
  switch (slug) {
    case "fire":
      return Flame;
    case "earthquake":
      return Activity;
    case "flood":
      return Waves;
    case "cyclone":
      return Wind;
    case "general-safety":
      return HeartPulse;
  }
}

function getCategoryTheme(slug: HazardCategorySlug) {
  switch (slug) {
    case "fire":
      return {
        badge: "bg-amber-50 text-amber-800 border-amber-200/80",
        pill: "bg-amber-500",
        border: "hover:border-amber-300",
        cardBg: "bg-amber-50/40",
        iconColor: "text-amber-600",
      };
    case "earthquake":
      return {
        badge: "bg-red-50 text-red-800 border-red-200/80",
        pill: "bg-red-500",
        border: "hover:border-red-300",
        cardBg: "bg-red-50/40",
        iconColor: "text-red-600",
      };
    case "flood":
      return {
        badge: "bg-blue-50 text-blue-800 border-blue-200/80",
        pill: "bg-blue-500",
        border: "hover:border-blue-300",
        cardBg: "bg-blue-50/40",
        iconColor: "text-blue-600",
      };
    case "cyclone":
      return {
        badge: "bg-cyan-50 text-cyan-800 border-cyan-200/80",
        pill: "bg-cyan-500",
        border: "hover:border-cyan-300",
        cardBg: "bg-cyan-50/40",
        iconColor: "text-cyan-600",
      };
    case "general-safety":
      return {
        badge: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
        pill: "bg-emerald-500",
        border: "hover:border-emerald-300",
        cardBg: "bg-emerald-50/40",
        iconColor: "text-emerald-600",
      };
  }
}

function MultiHazardLearnPage() {
  const { lessons, completeLesson, stats, isPersisted } = useStudentProgress();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeLessonId, setActiveLessonId] = useState<number | null>(null);

  // Map of completed lesson IDs from student progress context
  const doneMap = useMemo(() => {
    const map = new Map<number, boolean>();
    for (const l of lessons) {
      map.set(l.id, l.done);
    }
    return map;
  }, [lessons]);

  // Active lesson data for the interactive reader modal
  const activeLesson: CurriculumLesson | undefined = useMemo(() => {
    if (activeLessonId === null) return undefined;
    return getLessonById(activeLessonId);
  }, [activeLessonId]);

  // Filtered lessons list based on active category, status, and search query
  const filteredLessons = useMemo(() => {
    return ALL_CURRICULUM_LESSONS.filter((lesson) => {
      // Category filter
      if (categoryFilter !== "all" && lesson.categorySlug !== categoryFilter) {
        return false;
      }

      const isDone = Boolean(doneMap.get(lesson.id));

      // Status filter
      if (statusFilter === "completed" && !isDone) return false;
      if (statusFilter === "incomplete" && isDone) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = lesson.title.toLowerCase().includes(q);
        const matchesDesc = lesson.shortDescription.toLowerCase().includes(q);
        const matchesCategory = lesson.categoryName.toLowerCase().includes(q);
        const matchesCheck = lesson.safetyCheck.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesCategory && !matchesCheck) {
          return false;
        }
      }

      return true;
    });
  }, [categoryFilter, statusFilter, searchQuery, doneMap]);

  // Navigation handlers for the lesson reader modal
  const handleOpenLesson = (id: number) => {
    setActiveLessonId(id);
  };

  const handleNextLesson = () => {
    if (!activeLesson) return;
    if (activeLesson.recommendedNextId) {
      setActiveLessonId(activeLesson.recommendedNextId);
      return;
    }
    const currentIndex = ALL_CURRICULUM_LESSONS.findIndex((l) => l.id === activeLesson.id);
    if (currentIndex >= 0 && currentIndex < ALL_CURRICULUM_LESSONS.length - 1) {
      setActiveLessonId(ALL_CURRICULUM_LESSONS[currentIndex + 1]!.id);
    }
  };

  const handlePrevLesson = () => {
    if (!activeLesson) return;
    const currentIndex = ALL_CURRICULUM_LESSONS.findIndex((l) => l.id === activeLesson.id);
    if (currentIndex > 0) {
      setActiveLessonId(ALL_CURRICULUM_LESSONS[currentIndex - 1]!.id);
    }
  };

  const currentActiveLessonDone = activeLessonId ? Boolean(doneMap.get(activeLessonId)) : false;

  const handleToggleCurrentLesson = () => {
    if (!activeLesson) return;
    completeLesson(
      activeLesson.id,
      !currentActiveLessonDone,
      activeLesson.categoryName,
      activeLesson.title,
      activeLesson.xp,
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive Academic Curriculum"
        title="Multi-Hazard Student Learning Hub"
        description="Comprehensive 40-lesson disaster preparedness curriculum spanning Fire Safety, Earthquake Dynamics, Flood Inundation, Cyclone Protection, and First-Aid Response. Grounded in NFPA 101, NDMA, CWC, IMD, and Red Cross protocols."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/student"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft className="size-3.5" /> Back to Dashboard
            </Link>
            {isPersisted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200/70">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Cloud Synced
              </span>
            )}
          </div>
        }
      />

      {/* OVERALL CURRICULUM PROGRESS & METRIC CARDS */}
      <Panel className="border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-blue-600 text-white shadow-2xs">
                  <BookOpen className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    Curriculum Completion Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verified learning units across 5 foundational disaster categories
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-slate-50/80 border border-slate-200/70 rounded-2xl px-4 py-2 self-start md:self-auto">
              <div className="text-left">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Total Completed
                </div>
                <div className="font-mono text-base font-black text-slate-900">
                  {stats.lessonsCompleted} / {stats.totalLessons}
                </div>
              </div>
              <div className="h-7 w-px bg-slate-200" />
              <div className="text-left">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Overall Score
                </div>
                <div className="font-mono text-base font-black text-blue-600">
                  {stats.lessonsPercentage}%
                </div>
              </div>
            </div>
          </div>

          <Bar value={stats.lessonsPercentage} tone="blue" className="h-2.5" />

          {/* Five Category Progress Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {HAZARD_CATEGORIES.map((cat) => {
              const Icon = getCategoryIcon(cat.slug);
              const theme = getCategoryTheme(cat.slug);
              let comp = 0;
              let total = 7;
              let pct = 0;

              if (cat.slug === "fire") {
                comp = stats.fireCompleted;
                total = stats.fireTotal || 12;
                pct = stats.firePercentage;
              } else if (cat.slug === "earthquake") {
                comp = stats.earthquakeCompleted;
                total = stats.earthquakeTotal || 7;
                pct = stats.earthquakePercentage;
              } else if (cat.slug === "flood") {
                comp = stats.floodCompleted;
                total = stats.floodTotal || 7;
                pct = stats.floodPercentage;
              } else if (cat.slug === "cyclone") {
                comp = stats.cycloneCompleted;
                total = stats.cycloneTotal || 7;
                pct = stats.cyclonePercentage;
              } else if (cat.slug === "general-safety") {
                comp = stats.generalSafetyCompleted;
                total = stats.generalSafetyTotal || 7;
                pct = stats.generalSafetyPercentage;
              }

              const isSelected = categoryFilter === cat.slug;

              return (
                <button
                  key={cat.slug}
                  onClick={() => setCategoryFilter(isSelected ? "all" : cat.slug)}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-3 text-left transition-all",
                    isSelected
                      ? "border-blue-500 bg-blue-50/60 shadow-xs ring-1 ring-blue-400"
                      : "border-slate-200/80 bg-white hover:bg-slate-50/80 hover:border-slate-300",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "grid size-7 place-items-center rounded-lg border",
                        theme.badge,
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {comp}/{total}
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="font-bold text-xs text-slate-900 leading-tight">
                      {cat.shortName}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{cat.lessonRange}</div>
                  </div>

                  <div className="mt-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn("h-full transition-all duration-300", theme.pill)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Panel>

      {/* FILTER TABS & SEARCH BAR */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Category Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setCategoryFilter("all")}
            data-testid="category-tab-all"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
              categoryFilter === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50",
            )}
          >
            <Layers className="size-3.5" />
            <span>All Lessons</span>
            <span
              className={cn(
                "rounded-md px-1.5 py-0.2 text-[10px]",
                categoryFilter === "all" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
              )}
            >
              {ALL_CURRICULUM_LESSONS.length}
            </span>
          </button>

          {HAZARD_CATEGORIES.map((cat) => {
            const Icon = getCategoryIcon(cat.slug);
            const count = ALL_CURRICULUM_LESSONS.filter((l) => l.categorySlug === cat.slug).length;
            const isSelected = categoryFilter === cat.slug;

            return (
              <button
                key={cat.slug}
                onClick={() => setCategoryFilter(cat.slug)}
                data-testid={`category-tab-${cat.slug}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                  isSelected
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <Icon className="size-3.5" />
                <span>{cat.shortName}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.2 text-[10px]",
                    isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Filter & Search Input */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Status Segmented Control */}
          <div className="inline-flex rounded-xl border border-slate-200/80 bg-white p-1">
            <button
              onClick={() => setStatusFilter("all")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                statusFilter === "all"
                  ? "bg-slate-100 text-slate-900 font-bold"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              All Status
            </button>
            <button
              onClick={() => setStatusFilter("incomplete")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                statusFilter === "incomplete"
                  ? "bg-blue-50 text-blue-700 font-bold"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              In Progress
            </button>
            <button
              onClick={() => setStatusFilter("completed")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                statusFilter === "completed"
                  ? "bg-emerald-50 text-emerald-700 font-bold"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              Completed
            </button>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search curriculum..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 pr-3 text-xs rounded-xl bg-white border-slate-200/80"
            />
          </div>
        </div>
      </div>

      {/* FILTER ACTIVE NOTICE */}
      {(categoryFilter !== "all" || statusFilter !== "all" || searchQuery.trim() !== "") && (
        <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl px-4 py-2">
          <span>
            Showing <b>{filteredLessons.length}</b> of <b>{ALL_CURRICULUM_LESSONS.length}</b>{" "}
            lessons
            {categoryFilter !== "all" && (
              <span>
                {" "}
                · Category: <b className="capitalize">{categoryFilter}</b>
              </span>
            )}
            {statusFilter !== "all" && (
              <span>
                {" "}
                · Status: <b className="capitalize">{statusFilter}</b>
              </span>
            )}
            {searchQuery && (
              <span>
                {" "}
                · Search: “<b>{searchQuery}</b>”
              </span>
            )}
          </span>
          <button
            onClick={() => {
              setCategoryFilter("all");
              setStatusFilter("all");
              setSearchQuery("");
            }}
            className="font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
          >
            <RotateCcw className="size-3" /> Reset filters
          </button>
        </div>
      )}

      {/* LESSONS CARDS GRID */}
      {filteredLessons.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <BookMarked className="size-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-slate-800 text-base">No lessons match your filter</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try adjusting your category filter, status options, or clearing your search keywords.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCategoryFilter("all");
              setStatusFilter("all");
              setSearchQuery("");
            }}
            className="rounded-xl text-xs font-bold"
          >
            Show All 40 Lessons
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredLessons.map((l) => {
            const isDone = Boolean(doneMap.get(l.id));
            const theme = getCategoryTheme(l.categorySlug);
            const Icon = getCategoryIcon(l.categorySlug);

            return (
              <div
                key={l.id}
                data-testid={`lesson-card-${l.id}`}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
                  isDone
                    ? "border-emerald-200/80 bg-emerald-50/10"
                    : cn("border-slate-200/80", theme.border),
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        theme.badge,
                      )}
                    >
                      <Icon className="size-3" />
                      {l.categoryName.split("&")[0]?.trim()}
                    </span>

                    <span className="rounded-full bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                      +{l.xp} XP
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-400 shrink-0">
                      LESSON {String(l.id).padStart(2, "0")}
                    </span>
                    <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                      {l.title}
                    </h3>
                  </div>

                  <p className="mt-2 text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {l.shortDescription}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock className="size-3.5 text-slate-400" />
                    {l.minutes} min read
                  </span>

                  <div className="flex items-center gap-2">
                    {isDone ? (
                      <button
                        onClick={() => handleOpenLesson(l.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        title="Click to review lesson"
                      >
                        <CheckCircle2 className="size-3.5 text-emerald-600" />
                        Completed
                      </button>
                    ) : (
                      <Button
                        size="sm"
                        data-testid={`start-lesson-${l.id}`}
                        onClick={() => handleOpenLesson(l.id)}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-8 px-3.5 rounded-xl shadow-2xs"
                      >
                        <PlayCircle className="size-3.5 mr-1" /> Start Lesson
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* INTERACTIVE LESSON READER MODAL */}
      <Dialog
        open={activeLesson !== undefined}
        onOpenChange={(open) => {
          if (!open) setActiveLessonId(null);
        }}
      >
        <DialogContent
          data-testid="lesson-reader-modal"
          className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 rounded-3xl border-slate-200"
        >
          {activeLesson && (
            <div>
              {/* Modal Header */}
              <div className="border-b border-slate-100 bg-slate-50/70 p-6 sm:p-7 rounded-t-3xl">
                <DialogHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold",
                        getCategoryTheme(activeLesson.categorySlug).badge,
                      )}
                    >
                      <BookOpen className="size-3.5" />
                      {activeLesson.categoryName} · LESSON{" "}
                      {String(activeLesson.id).padStart(2, "0")}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        <Sparkles className="size-3 text-amber-600" /> +{activeLesson.xp} XP
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock className="size-3 text-slate-400" /> {activeLesson.minutes} min
                      </span>
                    </div>
                  </div>

                  <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-snug">
                    {activeLesson.title}
                  </DialogTitle>

                  <DialogDescription className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-1">
                    {activeLesson.shortDescription}
                  </DialogDescription>
                </DialogHeader>
              </div>

              {/* Modal Body */}
              <div className="p-6 sm:p-7 space-y-6">
                {/* Key Takeaways Callout */}
                <div className="rounded-2xl border border-blue-200/80 bg-blue-50/60 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900">
                    <Award className="size-4 text-blue-600" />
                    <span>Essential Learning Objectives</span>
                  </div>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {activeLesson.keyTakeaways.map((takeaway, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-blue-950 leading-relaxed"
                      >
                        <CheckCircle2 className="size-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <span>{takeaway}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Structured Content Sections */}
                <div className="space-y-5 divide-y divide-slate-100">
                  {activeLesson.sections.map((sec, idx) => (
                    <div key={idx} className={idx > 0 ? "pt-5 space-y-2.5" : "space-y-2.5"}>
                      <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                        <span className="size-2 rounded-full bg-blue-600 shrink-0" />
                        {sec.heading}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {sec.body}
                      </p>
                      {sec.bulletPoints && sec.bulletPoints.length > 0 && (
                        <ul className="mt-2 space-y-1.5 pl-4 text-xs sm:text-sm text-slate-600">
                          {sec.bulletPoints.map((pt, pIdx) => (
                            <li key={pIdx} className="list-disc pl-1 leading-relaxed">
                              {pt}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>

                {/* Practical Safety Check Box */}
                <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/70 p-4 sm:p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 uppercase tracking-wider">
                    <ShieldCheck className="size-4 text-emerald-600" />
                    <span>Campus Protocol & Practical Action</span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                    {activeLesson.safetyCheck}
                  </p>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 rounded-b-3xl flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handlePrevLesson}
                    className="rounded-xl text-xs font-bold"
                  >
                    <ChevronLeft className="size-3.5 mr-1" /> Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleNextLesson}
                    className="rounded-xl text-xs font-bold"
                  >
                    Next <ChevronRight className="size-3.5 ml-1" />
                  </Button>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <Button
                    size="sm"
                    data-testid="complete-lesson-btn"
                    onClick={handleToggleCurrentLesson}
                    className={cn(
                      "rounded-xl text-xs font-bold shadow-2xs h-9 px-4 transition-all",
                      currentActiveLessonDone
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-blue-600 hover:bg-blue-700 text-white",
                    )}
                  >
                    {currentActiveLessonDone ? (
                      <>
                        <CheckCircle2 className="size-4 mr-1.5" /> Completed (Click to Toggle)
                      </>
                    ) : (
                      <>
                        <CheckSquare className="size-4 mr-1.5" /> Mark Complete & Earn +
                        {activeLesson.xp} XP
                      </>
                    )}
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setActiveLessonId(null)}
                    className="rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
