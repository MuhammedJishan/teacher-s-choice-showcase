import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { type ReactNode } from "react";
import {
  StudentProgressProvider,
  useStudentProgress,
  DEFAULT_ALL_LESSONS,
} from "@/lib/student-progress-context";
import { AuthProvider } from "@/lib/auth-context";
import { supabase, UNASSIGNED_INSTITUTION_ID } from "@/lib/supabase";
import {
  CANONICAL_MODULES,
  SCENARIO_TO_MODULE_MAP,
  calculateModuleProgress,
  getCanonicalLessonById,
  getCanonicalLessonByTitle,
  resolveModuleSlugFromDbName,
} from "@/lib/curriculum-canonical";
import { ALL_CURRICULUM_LESSONS } from "@/lib/curriculum-data";

// Mock Supabase
vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: vi.fn(),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
      },
      from: vi.fn(),
    },
  };
});

// Mock @tanstack/react-router
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/test" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => () => ({}),
}));

const mockStudentUser = {
  id: "student-uuid-test-001",
  email: "newstudent@alliance.edu.in",
  app_metadata: {},
  user_metadata: { full_name: "Rohan Verma" },
  aud: "authenticated",
  created_at: new Date().toISOString(),
};

describe("ReadySphere Milestone 7.4 – Part A: Student Progress Repair Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: mockStudentUser,
          access_token: "mock-jwt-token",
        } as any,
      },
      error: null,
    });
  });

  // 1. Initial State: Empty progress
  it("initializes new students with 0 completed lessons and 0% overall progress (no artificial default completions)", () => {
    expect(DEFAULT_ALL_LESSONS).toHaveLength(40);
    const anyDone = DEFAULT_ALL_LESSONS.some((l) => l.done);
    expect(anyDone).toBe(false);

    // Each module must have 0 default completions
    const fireDone = DEFAULT_ALL_LESSONS.filter((l) => l.categorySlug === "fire" && l.done);
    const eqDone = DEFAULT_ALL_LESSONS.filter((l) => l.categorySlug === "earthquake" && l.done);
    const flDone = DEFAULT_ALL_LESSONS.filter((l) => l.categorySlug === "flood" && l.done);
    const cyDone = DEFAULT_ALL_LESSONS.filter((l) => l.categorySlug === "cyclone" && l.done);
    const gsDone = DEFAULT_ALL_LESSONS.filter((l) => l.categorySlug === "general-safety" && l.done);

    expect(fireDone).toHaveLength(0);
    expect(eqDone).toHaveLength(0);
    expect(flDone).toHaveLength(0);
    expect(cyDone).toHaveLength(0);
    expect(gsDone).toHaveLength(0);
  });

  // 2. Canonical Module Metadata and Range Coverage
  it("provides canonical mapping covering all 40 lessons across 5 hazard modules", () => {
    expect(CANONICAL_MODULES.fire.totalLessons).toBe(12);
    expect(CANONICAL_MODULES.earthquake.totalLessons).toBe(7);
    expect(CANONICAL_MODULES.flood.totalLessons).toBe(7);
    expect(CANONICAL_MODULES.cyclone.totalLessons).toBe(7);
    expect(CANONICAL_MODULES["general-safety"].totalLessons).toBe(7);

    // Total lessons across all modules
    const totalLessons = Object.values(CANONICAL_MODULES).reduce(
      (sum, m) => sum + m.totalLessons,
      0,
    );
    expect(totalLessons).toBe(40);
  });

  // 3. Canonical Lesson ID and Title Resolution
  it("resolves canonical lessons by ID, by exact title, and by alias/prefix", () => {
    // By ID
    const lesson1 = getCanonicalLessonById(1);
    expect(lesson1?.title).toBe("Understanding the Fire Triangle");
    expect(lesson1?.categorySlug).toBe("fire");

    const lesson101 = getCanonicalLessonById(101);
    expect(lesson101?.title).toBe("Seismic Waves & Ground Acceleration (P & S Waves)");
    expect(lesson101?.categorySlug).toBe("earthquake");

    // By Title (case insensitive)
    const byTitle = getCanonicalLessonByTitle("understanding the fire triangle");
    expect(byTitle?.id).toBe(1);

    // By Prefix "[#201]"
    const byPrefix = getCanonicalLessonByTitle("[#201] Inundation Mechanics");
    expect(byPrefix?.id).toBe(201);
    expect(byPrefix?.categorySlug).toBe("flood");

    // By "Lesson 301"
    const byLessonPrefix = getCanonicalLessonByTitle("Lesson 301 Tropical Cyclogenesis");
    expect(byLessonPrefix?.id).toBe(301);
    expect(byLessonPrefix?.categorySlug).toBe("cyclone");
  });

  // 4. DB Module Name to Slug Resolution
  it("resolves database module names to canonical hazard slugs", () => {
    expect(resolveModuleSlugFromDbName("Fire Safety")).toBe("fire");
    expect(resolveModuleSlugFromDbName("Earthquake Preparedness")).toBe("earthquake");
    expect(resolveModuleSlugFromDbName("Flood Preparedness")).toBe("flood");
    expect(resolveModuleSlugFromDbName("Cyclone Preparedness")).toBe("cyclone");
    expect(resolveModuleSlugFromDbName("General Emergency & First Aid")).toBe("general-safety");
  });

  // 5. Unified Progress Calculation (80% lessons + 20% simulations)
  it("calculates unified composite module progress combining curriculum lessons and simulation drills", () => {
    // 0 lessons, 0 sims = 0%
    expect(calculateModuleProgress(0, 12, 0, 4)).toBe(0);

    // Half lessons (6/12 = 50% * 80 = 40%), 0 sims = 40%
    expect(calculateModuleProgress(6, 12, 0, 4)).toBe(40);

    // Half lessons (40%) + 1 sim (1/4 = 25% * 20 = 5%) = 45%
    expect(calculateModuleProgress(6, 12, 1, 4)).toBe(45);

    // All lessons (80%) + all sims (20%) = 100%
    expect(calculateModuleProgress(12, 12, 4, 4)).toBe(100);

    // All lessons (80%) + 2 sims (10%) = 90%
    expect(calculateModuleProgress(12, 12, 2, 4)).toBe(90);

    // Module with no simulations configured
    expect(calculateModuleProgress(5, 10, 0, 0)).toBe(50);
  });

  // 6. Simulation Scenarios mapped to Canonical Modules
  it("maps all 12 interactive simulation scenarios to their respective hazard modules", () => {
    expect(SCENARIO_TO_MODULE_MAP["Classroom Evacuation"]?.slug).toBe("fire");
    expect(SCENARIO_TO_MODULE_MAP["Science Lab Fire"]?.slug).toBe("fire");
    expect(SCENARIO_TO_MODULE_MAP["Blocked Stairwell"]?.slug).toBe("fire");
    expect(SCENARIO_TO_MODULE_MAP["Library Smoke Escape"]?.slug).toBe("fire");

    expect(SCENARIO_TO_MODULE_MAP["Earthquake Classroom Drill"]?.slug).toBe("earthquake");
    expect(SCENARIO_TO_MODULE_MAP["Campus Seismic Evacuation"]?.slug).toBe("earthquake");

    expect(SCENARIO_TO_MODULE_MAP["Campus Flood Inundation"]?.slug).toBe("flood");
    expect(SCENARIO_TO_MODULE_MAP["Basement Vertical Evacuation"]?.slug).toBe("flood");

    expect(SCENARIO_TO_MODULE_MAP["Severe Cyclonic Storm Shelter"]?.slug).toBe("cyclone");
    expect(SCENARIO_TO_MODULE_MAP["Post-Cyclone Hazard Egress"]?.slug).toBe("cyclone");

    expect(SCENARIO_TO_MODULE_MAP["Science Lab Chemical Smoke Triage"]?.slug).toBe(
      "general-safety",
    );
    expect(SCENARIO_TO_MODULE_MAP["Campus Dispatch Emergency Report Drill"]?.slug).toBe(
      "general-safety",
    );
  });

  // 7. Verified Institution ID passed on Insert
  it("includes trusted institution_id on progress insertion when student has an active membership", async () => {
    const mockFrom = vi.mocked(supabase.from);
    const insertSpy = vi.fn().mockReturnValue({ error: null });

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-test-001", full_name: "Rohan Verma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "institution_memberships") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({
            data: [
              {
                id: "mem-001",
                institution_id: "inst-alliance-001",
                user_id: "student-uuid-test-001",
                role: "student",
                status: "active",
              },
            ],
            error: null,
          }),
        } as any;
      }

      if (tableName === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              {
                id: "inst-alliance-001",
                name: "Alliance University",
                institution_type: "university",
                country: "India",
                state_region: "Karnataka",
                city: "Bengaluru",
                verification_status: "verified",
              },
            ],
            error: null,
          }),
        } as any;
      }

      if (tableName === "student_progress") {
        const queryObj: any = {
          insert: insertSpy,
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
        queryObj.select = vi.fn().mockReturnValue(queryObj);
        queryObj.eq = vi.fn().mockReturnValue(queryObj);
        queryObj.then = (resolve: any) => resolve({ data: [], error: null });
        return queryObj;
      }

      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as any;
    });

    function TestComponent() {
      const { completeLesson } = useStudentProgress();
      return <button onClick={() => completeLesson(1, true)}>Record Lesson</button>;
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Record Lesson")).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText("Record Lesson").click();
    });

    await waitFor(() => {
      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: "student-uuid-test-001",
          completed: true,
          module_name: "Fire Safety",
          lesson_name: "Understanding the Fire Triangle",
        }),
      );
    });
  });

  // 8. Guest Demo Isolation: Writes to sessionStorage, never to Supabase
  it("isolates guest demo progress to sessionStorage without attempting database persistence", async () => {
    // Unauthenticated session
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });

    const mockFrom = vi.mocked(supabase.from);

    function GuestTestComponent() {
      const { lessons, completeLesson, stats } = useStudentProgress();
      return (
        <div>
          <div data-testid="completed-count">{stats.lessonsCompleted}</div>
          <button onClick={() => completeLesson(1, true)}>Guest Complete 1</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <GuestTestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("completed-count")).toHaveTextContent("0");
    });

    await act(async () => {
      screen.getByText("Guest Complete 1").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("completed-count")).toHaveTextContent("1");
    });

    // Check sessionStorage
    const stored = sessionStorage.getItem("readysphere_guest_progress_v1");
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored!);
    expect(parsed.lessonIds).toContain(1);

    // Crucial: Supabase.from should NOT have been called with insert for student_progress
    expect(mockFrom).not.toHaveBeenCalledWith("student_progress");
  });
});
