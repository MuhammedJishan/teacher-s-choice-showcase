/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { useAuth, type AuthorizedWriteScope } from "./auth-context";
import { badges as initialBadges, student as defaultStudentData } from "./data";
import { ALL_CURRICULUM_LESSONS } from "./curriculum-data";
import {
  CANONICAL_MODULES,
  SCENARIO_TO_MODULE_MAP,
  calculateModuleProgress,
  getCanonicalLessonById,
  getCanonicalLessonByTitle,
} from "./curriculum-canonical";
import { calculateSimulationXp } from "@/components/simulation-engine/scenario-data";
import { toast } from "sonner";

export interface LessonProgress {
  id: number;
  title: string;
  minutes: number;
  xp: number;
  done: boolean;
  categorySlug?: string;
  categoryName?: string;
  shortDescription?: string;
}

export interface QuizResultRecord {
  id: string;
  student_id: string;
  quiz_name: string;
  score: number;
  total_questions: number;
  attempted_at: string;
  institution_id?: string | null;
  campus_id?: string | null;
}

export interface SimulationResultRecord {
  id: string;
  student_id: string;
  scenario_name: string;
  score: number;
  completed_at: string;
  institution_id?: string | null;
  campus_id?: string | null;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface StudentStats {
  totalXp: number;
  level: number;
  levelTitle: string;
  nextLevelXp: number;
  lessonsCompleted: number;
  totalLessons: number;
  lessonsPercentage: number;
  simulationsCompleted: number;
  avgSimulationScore: number;
  quizzesCompleted: number;
  streak: number;
  fireCompleted: number;
  fireTotal: number;
  firePercentage: number;
  earthquakeCompleted: number;
  earthquakeTotal: number;
  earthquakePercentage: number;
  floodCompleted: number;
  floodTotal: number;
  floodPercentage: number;
  cycloneCompleted: number;
  cycloneTotal: number;
  cyclonePercentage: number;
  generalSafetyCompleted: number;
  generalSafetyTotal: number;
  generalSafetyPercentage: number;
}

export interface RecentActivityItem {
  title: string;
  time: string;
  xp: number;
  kind: "lesson" | "simulation" | "badge" | "quiz";
}

export interface StudentProgressContextType {
  loading: boolean;
  isPersisted: boolean;
  lessons: LessonProgress[];
  quizResults: QuizResultRecord[];
  simulationResults: SimulationResultRecord[];
  checklist: ChecklistItem[];
  stats: StudentStats;
  badges: Array<{
    id: string;
    name: string;
    desc: string;
    earned: boolean;
    tone: "teal" | "amber" | "indigo";
  }>;
  recentActivities: RecentActivityItem[];
  completeLesson: (
    lessonId: number,
    completed?: boolean,
    moduleName?: string,
    lessonTitle?: string,
    xp?: number,
  ) => Promise<void>;
  saveQuizResult: (quizName: string, score: number, totalQuestions: number) => Promise<void>;
  saveSimulationResult: (scenarioName: string, score: number) => Promise<void>;
  toggleChecklistItem: (itemId: string, checklistName?: string) => Promise<void>;
  refreshProgress: () => Promise<void>;
}

export const DEFAULT_FIRE_CHECKLIST: ChecklistItem[] = [
  { id: "fc1", label: "Inspect science lab emergency gas shutoff valve", done: true },
  {
    id: "fc2",
    label: "Verify fire extinguisher inspection gauge is in the green zone",
    done: true,
  },
  { id: "fc3", label: "Ensure fire exit doors are unblocked and not propped open", done: true },
  {
    id: "fc4",
    label: "Check computer lab power strips for daisy chaining or overloading",
    done: false,
  },
  {
    id: "fc5",
    label: "Verify emergency illuminated EXIT signs and backup batteries",
    done: false,
  },
  { id: "fc6", label: "Ensure chemical storage cabinets are latched and grounded", done: false },
];

export const DEFAULT_EARTHQUAKE_CHECKLIST: ChecklistItem[] = [
  {
    id: "eq1",
    label: "Inspect tall chemical and book storage cabinets for wall anchor brackets",
    done: true,
  },
  {
    id: "eq2",
    label: "Verify ceiling-mounted overhead projectors have secondary steel safety cables",
    done: true,
  },
  {
    id: "eq3",
    label: "Clear under-desk knee clearance spaces in all student workstations for Drop & Cover",
    done: false,
  },
  {
    id: "eq4",
    label: "Check laboratory emergency gas shutoff valve accessibility and signage",
    done: false,
  },
  {
    id: "eq5",
    label: "Ensure perimeter window glass has shatter-resistant safety film installed",
    done: false,
  },
  {
    id: "eq6",
    label: "Verify primary and alternate seismic evacuation assembly routes to open fields",
    done: false,
  },
];

export const DEFAULT_FLOOD_CHECKLIST: ChecklistItem[] = [
  {
    id: "fl1",
    label: "Inspect basement and ground-level storm drains for leaf and silt blockage",
    done: true,
  },
  {
    id: "fl2",
    label: "Verify electrical distribution panels are elevated at least 1.5m above ground line",
    done: true,
  },
  {
    id: "fl3",
    label: "Check campus stormwater retention pond overflow culvert clearance",
    done: false,
  },
  {
    id: "fl4",
    label: "Identify elevated vertical refuge areas (Floor 2+) for flash-flood sheltering",
    done: false,
  },
  {
    id: "fl5",
    label: "Ensure emergency battery-powered public address megaphones are operational",
    done: false,
  },
  {
    id: "fl6",
    label: "Verify first-aid kit containing water-purification tablets and sterile dressings",
    done: false,
  },
];

export const DEFAULT_CYCLONE_CHECKLIST: ChecklistItem[] = [
  {
    id: "cy1",
    label: "Inspect all exterior classroom glass windows and secure storm shutters",
    done: true,
  },
  {
    id: "cy2",
    label: "Clear campus courtyard of loose trash bins, benches, and outdoor signboards",
    done: true,
  },
  {
    id: "cy3",
    label: "Verify emergency auxiliary power generator diesel levels and battery banks",
    done: false,
  },
  {
    id: "cy4",
    label: "Identify reinforced interior corridors and halls away from exterior glass",
    done: false,
  },
  {
    id: "cy5",
    label: "Check rooftop weather mast and cup anemometer cable mounting security",
    done: false,
  },
  {
    id: "cy6",
    label: "Prepare battery-operated NOAA/IMD emergency radios and high-output torches",
    done: false,
  },
];

export const DEFAULT_GENERAL_SAFETY_CHECKLIST: ChecklistItem[] = [
  {
    id: "gs1",
    label: "Verify campus first-aid kit contents (sterile dressings, saline eye wash, burn gel)",
    done: true,
  },
  {
    id: "gs2",
    label: "Ensure Automated External Defibrillator (AED) indicator shows ready green status",
    done: true,
  },
  {
    id: "gs3",
    label: "Check all emergency stairwell magnetic doors release freely without latch jamming",
    done: false,
  },
  {
    id: "gs4",
    label: "Test break-glass manual call point microswitch circuit supervision loops",
    done: false,
  },
  {
    id: "gs5",
    label: "Verify emergency telephone direct lines to 101 (Fire), 108 (Ambulance), and 112",
    done: false,
  },
  {
    id: "gs6",
    label: "Ensure laboratory stretcher, wheelchair, and casualty transfer blankets are accessible",
    done: false,
  },
];

const DEFAULT_CHECKLIST_NAME = "Fire Safety Lab & Facility Checklist";
const GUEST_STORAGE_KEY = "readysphere_guest_progress_v1";

interface GuestSessionData {
  lessonIds: number[];
  quizzes: QuizResultRecord[];
  simulations: SimulationResultRecord[];
  checklist: ChecklistItem[];
}

function getLevelTitle(level: number): string {
  switch (level) {
    case 1:
      return "Safety Cadet";
    case 2:
      return "Preparedness Trainee";
    case 3:
      return "Safety Scout";
    case 4:
      return "Hazard Responder";
    case 5:
      return "Emergency Specialist";
    case 6:
      return "Evacuation Marshal";
    default:
      return "Campus Safety Champion";
  }
}

function formatRelativeTime(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays}d ago`;
  } catch {
    return "Recently";
  }
}

/**
 * Milestone 7.4 Standardized Curriculum Initialization:
 * All 40 lessons start with done: false.
 * Removes misleading hardcoded completion flags.
 */
export const DEFAULT_ALL_LESSONS: LessonProgress[] = ALL_CURRICULUM_LESSONS.map((cl) => ({
  id: cl.id,
  title: cl.title,
  minutes: cl.minutes,
  xp: cl.xp,
  done: false,
  categorySlug: cl.categorySlug,
  categoryName: cl.categoryName,
  shortDescription: cl.shortDescription,
}));

function readGuestSession(): GuestSessionData | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestSessionData;
  } catch {
    return null;
  }
}

function writeGuestSession(data: GuestSessionData): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in demo environments
  }
}

function attachTenantScope(
  payload: Record<string, unknown>,
  scope: AuthorizedWriteScope,
): Record<string, unknown> {
  if (scope.institutionId !== null) {
    payload["institution_id"] = scope.institutionId;
    payload["campus_id"] = scope.campusId;
  }
  return payload;
}

function getStudentPersistenceErrorMessage(
  err: unknown,
  scope: AuthorizedWriteScope,
  fallback: string,
): string {
  const msg =
    err instanceof Error
      ? err.message
      : typeof (err as { message?: unknown })?.message === "string"
        ? String((err as { message: string }).message)
        : "";
  if (
    scope.institutionId !== null &&
    (msg.includes("institution_id") || msg.includes("campus_id")) &&
    msg.includes("does not exist")
  ) {
    return "Cannot save record: multi-institution database migration has not been applied.";
  }
  return msg ? `${fallback} (${msg})` : fallback;
}

const StudentProgressContext = createContext<StudentProgressContextType | undefined>(undefined);

export function StudentProgressProvider({ children }: { children: ReactNode }) {
  const { user, resolveWriteScope } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isPersisted, setIsPersisted] = useState(false);

  // Core state: initialized with full multi-hazard curriculum lessons (all false)
  const [lessons, setLessons] = useState<LessonProgress[]>(DEFAULT_ALL_LESSONS);
  const [quizResults, setQuizResults] = useState<QuizResultRecord[]>([]);
  const [simulationResults, setSimulationResults] = useState<SimulationResultRecord[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(DEFAULT_FIRE_CHECKLIST);

  /**
   * Loads student progress, quiz attempts, simulation results, and checklists from Supabase.
   * Strictly scopes every query to auth.uid() via user.id.
   * For unauthenticated users, isolates state to sessionStorage.
   */
  const loadStudentData = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      // Demo / guest session mode: read from sessionStorage if available
      const guestData = readGuestSession();
      if (guestData) {
        const doneSet = new Set(guestData.lessonIds);
        setLessons(
          DEFAULT_ALL_LESSONS.map((l) => ({
            ...l,
            done: doneSet.has(l.id),
          })),
        );
        setQuizResults(guestData.quizzes || []);
        setSimulationResults(guestData.simulations || []);
        setChecklist(guestData.checklist || DEFAULT_FIRE_CHECKLIST);
      } else {
        setLessons(DEFAULT_ALL_LESSONS);
        setQuizResults([]);
        setSimulationResults([]);
        setChecklist(DEFAULT_FIRE_CHECKLIST);
      }
      setIsPersisted(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // 1. Fetch completed lessons for this authenticated student
      const { data: progressData, error: progressErr } = await supabase
        .from("student_progress")
        .select("id, student_id, module_name, lesson_name, completed, updated_at")
        .eq("student_id", user.id);

      if (progressErr) {
        console.warn("Notice: student_progress fetch returned:", progressErr.message);
      }

      // Map progress data to curriculum lessons by canonical ID and canonical title
      const completedIds = new Set<number>();
      if (progressData && progressData.length > 0) {
        for (const item of progressData) {
          if (!item.completed) continue;

          // Attempt canonical title match
          const canonical = getCanonicalLessonByTitle(item.lesson_name);
          if (canonical) {
            completedIds.add(canonical.id);
          } else {
            // Direct ID match fallback if format is "Lesson 1" or "[#101]"
            const idMatch = item.lesson_name.match(/(?:\[#|lesson\s+)(\d+)/i);
            if (idMatch && idMatch[1]) {
              completedIds.add(parseInt(idMatch[1], 10));
            }
          }
        }
      }

      setLessons(
        DEFAULT_ALL_LESSONS.map((l) => ({
          ...l,
          done: completedIds.has(l.id),
        })),
      );

      // 2. Fetch quiz attempts for this authenticated student
      let quizData: QuizResultRecord[] | null = null;
      const { data: qData, error: quizErr } = await supabase
        .from("quiz_results")
        .select(
          "id, student_id, quiz_name, score, total_questions, attempted_at, institution_id, campus_id",
        )
        .eq("student_id", user.id)
        .order("attempted_at", { ascending: false });

      if (
        quizErr &&
        (quizErr.message.includes("institution_id") || quizErr.message.includes("campus_id"))
      ) {
        const retry = await supabase
          .from("quiz_results")
          .select("id, student_id, quiz_name, score, total_questions, attempted_at")
          .eq("student_id", user.id)
          .order("attempted_at", { ascending: false });
        if (retry.data) {
          quizData = (retry.data as any[]).map((r) => ({
            ...r,
            institution_id: null,
            campus_id: null,
          }));
        }
      } else if (qData) {
        quizData = qData as QuizResultRecord[];
      }
      if (
        quizErr &&
        !quizErr.message.includes("institution_id") &&
        !quizErr.message.includes("campus_id")
      ) {
        console.warn("Notice: quiz_results fetch returned:", quizErr.message);
      }
      setQuizResults(quizData || []);

      // 3. Fetch simulation results for this authenticated student
      let simData: SimulationResultRecord[] | null = null;
      const { data: sData, error: simErr } = await supabase
        .from("simulation_results")
        .select("id, student_id, scenario_name, score, completed_at, institution_id, campus_id")
        .eq("student_id", user.id)
        .order("completed_at", { ascending: false });

      if (
        simErr &&
        (simErr.message.includes("institution_id") || simErr.message.includes("campus_id"))
      ) {
        const retry = await supabase
          .from("simulation_results")
          .select("id, student_id, scenario_name, score, completed_at")
          .eq("student_id", user.id)
          .order("completed_at", { ascending: false });
        if (retry.data) {
          simData = (retry.data as any[]).map((r) => ({
            ...r,
            institution_id: null,
            campus_id: null,
          }));
        }
      } else if (sData) {
        simData = sData as SimulationResultRecord[];
      }
      if (
        simErr &&
        !simErr.message.includes("institution_id") &&
        !simErr.message.includes("campus_id")
      ) {
        console.warn("Notice: simulation_results fetch returned:", simErr.message);
      }
      setSimulationResults(simData || []);

      // 4. Fetch safety checklist for this authenticated student
      const { data: checkData, error: checkErr } = await supabase
        .from("safety_checklists")
        .select("id, student_id, checklist_name, items, updated_at")
        .eq("student_id", user.id)
        .eq("checklist_name", DEFAULT_CHECKLIST_NAME)
        .maybeSingle();

      if (checkErr) {
        console.warn("Notice: safety_checklists fetch returned:", checkErr.message);
      }

      if (checkData && checkData.items && Array.isArray(checkData.items)) {
        setChecklist(checkData.items as ChecklistItem[]);
      } else {
        setChecklist(DEFAULT_FIRE_CHECKLIST);
      }

      setIsPersisted(true);
    } catch (err) {
      console.error("Failed to load student learning data from Supabase:", err);
      setIsPersisted(false);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  /**
   * Marks a lesson as complete or toggles completion.
   * Updates Supabase student_progress table with verified institution_id.
   */
  const completeLesson = useCallback(
    async (
      lessonId: number,
      completed?: boolean,
      moduleName?: string,
      lessonTitle?: string,
      xp = 50,
    ) => {
      const canonical =
        getCanonicalLessonById(lessonId) ||
        (lessonTitle ? getCanonicalLessonByTitle(lessonTitle) : undefined);
      const effectiveTitle = canonical ? canonical.title : (lessonTitle ?? `Lesson ${lessonId}`);
      const effectiveModule = canonical ? canonical.dbModuleName : (moduleName ?? "Fire Safety");
      const earnedXp = canonical ? canonical.xp : xp;

      const targetStatus =
        completed !== undefined ? completed : !lessons.find((l) => l.id === lessonId)?.done;

      // Optimistic state update
      const updatedLessons = lessons.map((l) =>
        l.id === lessonId ? { ...l, done: targetStatus } : l,
      );
      setLessons(updatedLessons);

      if (!user || !isSupabaseConfigured) {
        // Save to guest session storage
        const currentGuest = readGuestSession() || {
          lessonIds: [],
          quizzes: quizResults,
          simulations: simulationResults,
          checklist,
        };
        const currentSet = new Set(currentGuest.lessonIds);
        if (targetStatus) currentSet.add(lessonId);
        else currentSet.delete(lessonId);
        writeGuestSession({
          ...currentGuest,
          lessonIds: Array.from(currentSet),
        });

        if (targetStatus) {
          toast.success(`Lesson complete! +${earnedXp} XP`, {
            description: effectiveTitle,
          });
        }
        return;
      }

      const scope = resolveWriteScope("student_write");
      if (!scope.allowed) {
        toast.error(
          scope.error || "Unable to verify your institutional scope before saving lesson progress.",
        );
        setLessons((prev) =>
          prev.map((l) => (l.id === lessonId ? { ...l, done: !targetStatus } : l)),
        );
        return;
      }

      try {
        // Check for existing record to avoid duplicate entries
        const { data: existing, error: findErr } = await supabase
          .from("student_progress")
          .select("id")
          .eq("student_id", user.id)
          .eq("module_name", effectiveModule)
          .eq("lesson_name", effectiveTitle)
          .maybeSingle();

        if (findErr) {
          console.warn("Could not query existing progress:", findErr.message);
        }

        const now = new Date().toISOString();

        if (existing?.id) {
          const { error: updateErr } = await supabase
            .from("student_progress")
            .update({
              completed: targetStatus,
              updated_at: now,
            })
            .eq("id", existing.id)
            .eq("student_id", user.id);

          if (updateErr) throw updateErr;
        } else {
          const insertPayload = attachTenantScope(
            {
              student_id: user.id,
              module_name: effectiveModule,
              lesson_name: effectiveTitle,
              completed: targetStatus,
              updated_at: now,
            },
            scope,
          );

          const { error: insertErr } = await supabase
            .from("student_progress")
            .insert(insertPayload);
          if (insertErr) throw insertErr;
        }

        if (targetStatus) {
          toast.success(`Lesson complete! +${earnedXp} XP`, {
            description: `${effectiveTitle} · Saved to database`,
          });
        }
      } catch (err) {
        console.error("Failed to persist student lesson progress:", err);
        toast.error(
          getStudentPersistenceErrorMessage(
            err,
            scope,
            "Failed to save progress to database. Please check your connection.",
          ),
        );
        // Rollback optimistic update
        setLessons((prev) =>
          prev.map((l) => (l.id === lessonId ? { ...l, done: !targetStatus } : l)),
        );
      }
    },
    [user, lessons, quizResults, simulationResults, checklist, resolveWriteScope],
  );

  /**
   * Saves a quiz attempt to Supabase quiz_results table, preserving multiple attempts.
   */
  const saveQuizResult = useCallback(
    async (quizName: string, score: number, totalQuestions: number) => {
      const now = new Date().toISOString();
      const optimisticId = `temp-${Date.now()}`;
      const scope = user && isSupabaseConfigured ? resolveWriteScope("student_write") : null;

      if (scope && !scope.allowed) {
        toast.error(
          scope.error || "Unable to verify your institutional scope before saving quiz results.",
        );
        return;
      }

      const newRecord: QuizResultRecord = {
        id: optimisticId,
        student_id: user?.id ?? "guest-user",
        quiz_name: quizName,
        score,
        total_questions: totalQuestions,
        attempted_at: now,
        institution_id: scope?.institutionId ?? null,
        campus_id: scope?.campusId ?? null,
      };

      const updated = [newRecord, ...quizResults];
      setQuizResults(updated);

      if (!user || !isSupabaseConfigured || !scope) {
        const currentGuest = readGuestSession() || {
          lessonIds: lessons.filter((l) => l.done).map((l) => l.id),
          quizzes: [],
          simulations: simulationResults,
          checklist,
        };
        writeGuestSession({
          ...currentGuest,
          quizzes: updated,
        });

        toast.success(`Quiz complete! Score: ${score}/${totalQuestions}`, {
          description: `+${score * 30} XP earned`,
        });
        return;
      }

      try {
        const insertPayload = attachTenantScope(
          {
            student_id: user.id,
            quiz_name: quizName,
            score,
            total_questions: totalQuestions,
            attempted_at: now,
          },
          scope,
        );

        let savedRecord: QuizResultRecord | null = null;
        const { data, error } = await supabase
          .from("quiz_results")
          .insert(insertPayload)
          .select(
            "id, student_id, quiz_name, score, total_questions, attempted_at, institution_id, campus_id",
          )
          .single();

        if (
          scope.institutionId === null &&
          error &&
          (error.message.includes("institution_id") || error.message.includes("campus_id"))
        ) {
          const retry = await supabase
            .from("quiz_results")
            .insert(insertPayload)
            .select("id, student_id, quiz_name, score, total_questions, attempted_at")
            .single();
          if (retry.error) throw retry.error;
          if (retry.data)
            savedRecord = { ...(retry.data as any), institution_id: null, campus_id: null };
        } else if (error) {
          throw error;
        } else if (data) {
          savedRecord = data as QuizResultRecord;
        }

        if (savedRecord) {
          setQuizResults((prev) => prev.map((r) => (r.id === optimisticId ? savedRecord! : r)));
        }

        toast.success(`Quiz complete! Score: ${score}/${totalQuestions}`, {
          description: `+${score * 30} XP earned · Saved to database`,
        });
      } catch (err) {
        console.error("Failed to persist quiz result:", err);
        setQuizResults((prev) => prev.filter((r) => r.id !== optimisticId));
        toast.error(
          getStudentPersistenceErrorMessage(err, scope, "Failed to save quiz results to database."),
        );
      }
    },
    [user, quizResults, lessons, simulationResults, checklist, resolveWriteScope],
  );

  /**
   * Saves a completed simulation result to Supabase simulation_results table.
   */
  const saveSimulationResult = useCallback(
    async (scenarioName: string, score: number) => {
      const now = new Date().toISOString();
      const optimisticId = `sim-temp-${Date.now()}`;
      const scope = user && isSupabaseConfigured ? resolveWriteScope("student_write") : null;

      if (scope && !scope.allowed) {
        toast.error(
          scope.error ||
            "Unable to verify your institutional scope before saving simulation results.",
        );
        return;
      }

      const newRecord: SimulationResultRecord = {
        id: optimisticId,
        student_id: user?.id ?? "guest-user",
        scenario_name: scenarioName,
        score,
        completed_at: now,
        institution_id: scope?.institutionId ?? null,
        campus_id: scope?.campusId ?? null,
      };

      const updated = [newRecord, ...simulationResults];
      setSimulationResults(updated);

      if (!user || !isSupabaseConfigured || !scope) {
        const currentGuest = readGuestSession() || {
          lessonIds: lessons.filter((l) => l.done).map((l) => l.id),
          quizzes: quizResults,
          simulations: [],
          checklist,
        };
        writeGuestSession({
          ...currentGuest,
          simulations: updated,
        });

        toast.success(`Simulation completed: Score ${score}%!`, {
          description: scenarioName,
        });
        return;
      }

      try {
        const insertPayload = attachTenantScope(
          {
            student_id: user.id,
            scenario_name: scenarioName,
            score,
            completed_at: now,
          },
          scope,
        );

        let savedRecord: SimulationResultRecord | null = null;
        const { data, error } = await supabase
          .from("simulation_results")
          .insert(insertPayload)
          .select("id, student_id, scenario_name, score, completed_at, institution_id, campus_id")
          .single();

        if (
          scope.institutionId === null &&
          error &&
          (error.message.includes("institution_id") || error.message.includes("campus_id"))
        ) {
          const retry = await supabase
            .from("simulation_results")
            .insert(insertPayload)
            .select("id, student_id, scenario_name, score, completed_at")
            .single();
          if (retry.error) throw retry.error;
          if (retry.data)
            savedRecord = { ...(retry.data as any), institution_id: null, campus_id: null };
        } else if (error) {
          throw error;
        } else if (data) {
          savedRecord = data as SimulationResultRecord;
        }

        if (savedRecord) {
          setSimulationResults((prev) =>
            prev.map((r) => (r.id === optimisticId ? savedRecord! : r)),
          );
        }

        toast.success(`Simulation completed: Score ${score}%!`, {
          description: `${scenarioName} · Saved to database`,
        });
      } catch (err) {
        console.error("Failed to persist simulation result:", err);
        setSimulationResults((prev) => prev.filter((r) => r.id !== optimisticId));
        toast.error(
          getStudentPersistenceErrorMessage(
            err,
            scope,
            "Failed to save simulation result to database.",
          ),
        );
      }
    },
    [user, simulationResults, lessons, quizResults, checklist, resolveWriteScope],
  );

  /**
   * Toggles an item on the safety checklist and saves the updated checklist to Supabase.
   */
  const toggleChecklistItem = useCallback(
    async (itemId: string, checklistName = DEFAULT_CHECKLIST_NAME) => {
      const previousChecklist = checklist;
      const updatedChecklist = checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      );
      setChecklist(updatedChecklist);

      if (!user || !isSupabaseConfigured) {
        const currentGuest = readGuestSession() || {
          lessonIds: lessons.filter((l) => l.done).map((l) => l.id),
          quizzes: quizResults,
          simulations: simulationResults,
          checklist: updatedChecklist,
        };
        writeGuestSession({
          ...currentGuest,
          checklist: updatedChecklist,
        });
        return;
      }

      const scope = resolveWriteScope("student_write");
      if (!scope.allowed) {
        setChecklist(previousChecklist);
        toast.error(
          scope.error || "Unable to verify your institutional scope before updating checklist.",
        );
        return;
      }

      try {
        const { data: existing, error: findErr } = await supabase
          .from("safety_checklists")
          .select("id")
          .eq("student_id", user.id)
          .eq("checklist_name", checklistName)
          .maybeSingle();

        if (findErr) {
          console.warn("Could not check existing checklist:", findErr.message);
        }

        const now = new Date().toISOString();

        if (existing?.id) {
          const { error: updateErr } = await supabase
            .from("safety_checklists")
            .update({
              items: updatedChecklist,
              updated_at: now,
            })
            .eq("id", existing.id)
            .eq("student_id", user.id);

          if (updateErr) throw updateErr;
        } else {
          const insertPayload = attachTenantScope(
            {
              student_id: user.id,
              checklist_name: checklistName,
              items: updatedChecklist,
              updated_at: now,
            },
            scope,
          );

          const { error: insertErr } = await supabase
            .from("safety_checklists")
            .insert(insertPayload);
          if (insertErr) throw insertErr;
        }
      } catch (err) {
        console.error("Failed to persist safety checklist:", err);
        setChecklist(previousChecklist);
        toast.error(
          getStudentPersistenceErrorMessage(err, scope, "Could not sync checklist with database."),
        );
      }
    },
    [user, checklist, lessons, quizResults, simulationResults, resolveWriteScope],
  );

  /**
   * Computes dynamic student statistics from real saved records:
   * Unified composite module progress (80% lessons + 20% simulations),
   * XP, level, simulation averages, and streak.
   */
  const stats: StudentStats = useMemo(() => {
    const lessonsDone = lessons.filter((l) => l.done);
    const lessonsCompleted = lessonsDone.length;
    const totalLessons = lessons.length;
    const lessonsPercentage =
      totalLessons > 0 ? Math.round((lessonsCompleted / totalLessons) * 100) : 0;

    // Completed simulation scenarios deduplicated by scenario_name
    const completedScenarioSet = new Set<string>();
    const uniqueScenarioScores = new Map<string, number>();
    simulationResults.forEach((s) => {
      completedScenarioSet.add(s.scenario_name);
      const prev = uniqueScenarioScores.get(s.scenario_name) || 0;
      if (s.score > prev) {
        uniqueScenarioScores.set(s.scenario_name, s.score);
      }
    });

    // Helper to calculate module-specific simulations count
    const getModuleCompletedSims = (slug: string): number => {
      let count = 0;
      for (const scenarioName of completedScenarioSet) {
        const mapping = SCENARIO_TO_MODULE_MAP[scenarioName];
        if (mapping && mapping.slug === slug) {
          count++;
        }
      }
      return count;
    };

    // 1. Fire Safety
    const fireLessonsList = lessons.filter((l) => l.id >= 1 && l.id <= 12);
    const fireCompleted = fireLessonsList.filter((l) => l.done).length;
    const fireTotal = fireLessonsList.length || 12;
    const fireSimsCompleted = getModuleCompletedSims("fire");
    const firePercentage = calculateModuleProgress(
      fireCompleted,
      fireTotal,
      fireSimsCompleted,
      CANONICAL_MODULES.fire.totalSimulations,
    );

    // 2. Earthquake Preparedness
    const earthquakeLessonsList = lessons.filter((l) => l.id >= 101 && l.id <= 107);
    const earthquakeCompleted = earthquakeLessonsList.filter((l) => l.done).length;
    const earthquakeTotal = earthquakeLessonsList.length || 7;
    const earthquakeSimsCompleted = getModuleCompletedSims("earthquake");
    const earthquakePercentage = calculateModuleProgress(
      earthquakeCompleted,
      earthquakeTotal,
      earthquakeSimsCompleted,
      CANONICAL_MODULES.earthquake.totalSimulations,
    );

    // 3. Flood Preparedness
    const floodLessonsList = lessons.filter((l) => l.id >= 201 && l.id <= 207);
    const floodCompleted = floodLessonsList.filter((l) => l.done).length;
    const floodTotal = floodLessonsList.length || 7;
    const floodSimsCompleted = getModuleCompletedSims("flood");
    const floodPercentage = calculateModuleProgress(
      floodCompleted,
      floodTotal,
      floodSimsCompleted,
      CANONICAL_MODULES.flood.totalSimulations,
    );

    // 4. Cyclone Preparedness
    const cycloneLessonsList = lessons.filter((l) => l.id >= 301 && l.id <= 307);
    const cycloneCompleted = cycloneLessonsList.filter((l) => l.done).length;
    const cycloneTotal = cycloneLessonsList.length || 7;
    const cycloneSimsCompleted = getModuleCompletedSims("cyclone");
    const cyclonePercentage = calculateModuleProgress(
      cycloneCompleted,
      cycloneTotal,
      cycloneSimsCompleted,
      CANONICAL_MODULES.cyclone.totalSimulations,
    );

    // 5. General Safety & First Aid
    const generalSafetyLessonsList = lessons.filter((l) => l.id >= 401 && l.id <= 407);
    const generalSafetyCompleted = generalSafetyLessonsList.filter((l) => l.done).length;
    const generalSafetyTotal = generalSafetyLessonsList.length || 7;
    const generalSafetySimsCompleted = getModuleCompletedSims("general-safety");
    const generalSafetyPercentage = calculateModuleProgress(
      generalSafetyCompleted,
      generalSafetyTotal,
      generalSafetySimsCompleted,
      CANONICAL_MODULES["general-safety"].totalSimulations,
    );

    // Sum earned XP from completed lessons
    const lessonsXp = lessonsDone.reduce((sum, l) => sum + l.xp, 0);

    // Sum earned XP from quizzes (30 XP per correct question)
    const quizXp = quizResults.reduce((sum, q) => sum + q.score * 30, 0);

    // Sum earned XP from simulations using each scenario's configured xpReward
    const simXp = Array.from(uniqueScenarioScores.entries()).reduce(
      (sum, [scenarioName, score]) => sum + calculateSimulationXp(scenarioName, score),
      0,
    );

    let totalXp = 0;
    if (user) {
      totalXp = lessonsXp + quizXp + simXp;
    } else {
      // Guest demo: if guest earned progress in session, compute from real session accomplishments
      const guestEarned = lessonsXp + quizXp + simXp;
      totalXp = guestEarned > 0 ? guestEarned : 0;
    }

    const level = Math.max(1, Math.floor(totalXp / 500) + 1);
    const nextLevelXp = level * 500;
    const levelTitle = getLevelTitle(level);

    const simulationsCompleted = uniqueScenarioScores.size;
    const avgSimulationScore =
      simulationsCompleted > 0
        ? Math.round(
            Array.from(uniqueScenarioScores.values()).reduce((sum, score) => sum + score, 0) /
              simulationsCompleted,
          )
        : 0;

    return {
      totalXp,
      level,
      levelTitle,
      nextLevelXp,
      lessonsCompleted,
      totalLessons,
      lessonsPercentage,
      simulationsCompleted,
      avgSimulationScore,
      quizzesCompleted: quizResults.length,
      streak: user
        ? Math.min(1 + Math.floor(lessonsCompleted / 2), 14)
        : Math.min(1 + Math.floor(lessonsCompleted / 2), 7),
      fireCompleted,
      fireTotal,
      firePercentage,
      earthquakeCompleted,
      earthquakeTotal,
      earthquakePercentage,
      floodCompleted,
      floodTotal,
      floodPercentage,
      cycloneCompleted,
      cycloneTotal,
      cyclonePercentage,
      generalSafetyCompleted,
      generalSafetyTotal,
      generalSafetyPercentage,
    };
  }, [lessons, quizResults, simulationResults, user]);

  /**
   * Computes badges based on actual learner milestones.
   */
  const badges = useMemo(() => {
    return initialBadges.map((b) => {
      let earned = false;
      if (b.id === "b1") earned = stats.lessonsCompleted >= 1;
      else if (b.id === "b2") earned = quizResults.some((q) => q.score >= 2);
      else if (b.id === "b3") earned = simulationResults.some((s) => s.score >= 80);
      else if (b.id === "b4") earned = stats.lessonsCompleted >= 4 || stats.quizzesCompleted >= 2;
      else if (b.id === "b5") earned = simulationResults.length >= 3;
      else if (b.id === "b6") earned = stats.totalXp >= 600;
      else if (b.id === "b7")
        earned = stats.lessonsCompleted === stats.totalLessons && stats.totalLessons > 0;
      else if (b.id === "b8") earned = stats.lessonsCompleted >= 8 && simulationResults.length >= 2;
      return { ...b, earned };
    });
  }, [stats, quizResults, simulationResults]);

  /**
   * Generates recent activity stream combining database records and milestones.
   */
  const recentActivities: RecentActivityItem[] = useMemo(() => {
    const activities: RecentActivityItem[] = [];

    // Recent simulations
    for (const s of simulationResults.slice(0, 3)) {
      activities.push({
        title: `${s.scenario_name} · Score ${s.score}%`,
        time: formatRelativeTime(s.completed_at),
        xp: calculateSimulationXp(s.scenario_name, s.score),
        kind: "simulation",
      });
    }

    // Recent quizzes
    for (const q of quizResults.slice(0, 3)) {
      activities.push({
        title: `${q.quiz_name} · ${q.score}/${q.total_questions} Correct`,
        time: formatRelativeTime(q.attempted_at),
        xp: q.score * 30,
        kind: "quiz",
      });
    }

    // Recent completed lessons
    const doneLessons = lessons.filter((l) => l.done);
    for (const l of doneLessons.slice(-3).reverse()) {
      activities.push({
        title: `Completed “${l.title}”`,
        time: "Active session",
        xp: l.xp,
        kind: "lesson",
      });
    }

    if (activities.length === 0) {
      activities.push({
        title: "Ready to start: Multi-Hazard Disaster Preparedness Curriculum",
        time: "Just now",
        xp: 0,
        kind: "lesson",
      });
    }

    return activities.slice(0, 4);
  }, [simulationResults, quizResults, lessons]);

  const value = useMemo(
    () => ({
      loading,
      isPersisted,
      lessons,
      quizResults,
      simulationResults,
      checklist,
      stats,
      badges,
      recentActivities,
      completeLesson,
      saveQuizResult,
      saveSimulationResult,
      toggleChecklistItem,
      refreshProgress: loadStudentData,
    }),
    [
      loading,
      isPersisted,
      lessons,
      quizResults,
      simulationResults,
      checklist,
      stats,
      badges,
      recentActivities,
      completeLesson,
      saveQuizResult,
      saveSimulationResult,
      toggleChecklistItem,
      loadStudentData,
    ],
  );

  return (
    <StudentProgressContext.Provider value={value}>{children}</StudentProgressContext.Provider>
  );
}

export function useStudentProgress(): StudentProgressContextType {
  const context = useContext(StudentProgressContext);
  if (!context) {
    throw new Error("useStudentProgress must be used within a StudentProgressProvider");
  }
  return context;
}
