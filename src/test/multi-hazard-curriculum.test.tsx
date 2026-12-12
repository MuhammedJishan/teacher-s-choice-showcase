import { render, screen, waitFor, act, fireEvent, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { type ReactNode } from "react";
import {
  ALL_CURRICULUM_LESSONS,
  HAZARD_CATEGORIES,
  getLessonsByCategory,
  getLessonById,
} from "@/lib/curriculum-data";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";
import { AuthProvider } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { Route } from "@/routes/student.learn";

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
  useRouterState: () => ({ pathname: "/student/learn" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => (config: any) => config,
}));

const LearnComponent = (Route as any).component;

describe("ReadySphere Multi-Hazard Educational Curriculum (Milestone 4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });

  describe("Curriculum Dataset Integrity & Categorisation", () => {
    it("contains exactly 40 verified genuine lessons across five hazard categories", () => {
      expect(ALL_CURRICULUM_LESSONS).toHaveLength(40);
    });

    it("verifies exact lesson counts and ID ranges per category", () => {
      const fire = getLessonsByCategory("fire");
      expect(fire).toHaveLength(12);
      expect(fire[0]!.id).toBe(1);
      expect(fire[11]!.id).toBe(12);

      const earthquake = getLessonsByCategory("earthquake");
      expect(earthquake).toHaveLength(7);
      expect(earthquake[0]!.id).toBe(101);
      expect(earthquake[6]!.id).toBe(107);

      const flood = getLessonsByCategory("flood");
      expect(flood).toHaveLength(7);
      expect(flood[0]!.id).toBe(201);
      expect(flood[6]!.id).toBe(207);

      const cyclone = getLessonsByCategory("cyclone");
      expect(cyclone).toHaveLength(7);
      expect(cyclone[0]!.id).toBe(301);
      expect(cyclone[6]!.id).toBe(307);

      const generalSafety = getLessonsByCategory("general-safety");
      expect(generalSafety).toHaveLength(7);
      expect(generalSafety[0]!.id).toBe(401);
      expect(generalSafety[6]!.id).toBe(407);
    });

    it("ensures every lesson has non-empty title, takeaways, content sections, and safety checks", () => {
      for (const lesson of ALL_CURRICULUM_LESSONS) {
        expect(lesson.title.trim().length).toBeGreaterThan(5);
        expect(lesson.shortDescription.trim().length).toBeGreaterThan(15);
        expect(lesson.minutes).toBeGreaterThan(0);
        expect(lesson.xp).toBeGreaterThanOrEqual(50);
        expect(lesson.keyTakeaways.length).toBeGreaterThanOrEqual(3);
        expect(lesson.sections.length).toBeGreaterThanOrEqual(1);
        for (const sec of lesson.sections) {
          expect(sec.heading.trim().length).toBeGreaterThan(3);
          expect(sec.body.trim().length).toBeGreaterThan(20);
        }
        expect(lesson.safetyCheck.trim().length).toBeGreaterThan(10);
      }
    });

    it("verifies hazard category metadata and standards references", () => {
      expect(HAZARD_CATEGORIES).toHaveLength(5);
      const fireMeta = HAZARD_CATEGORIES.find((c) => c.slug === "fire");
      expect(fireMeta?.standardsRef).toContain("NFPA");

      const eqMeta = HAZARD_CATEGORIES.find((c) => c.slug === "earthquake");
      expect(eqMeta?.standardsRef).toContain("NDMA");

      const floodMeta = HAZARD_CATEGORIES.find((c) => c.slug === "flood");
      expect(floodMeta?.standardsRef).toContain("CWC");

      const cycloneMeta = HAZARD_CATEGORIES.find((c) => c.slug === "cyclone");
      expect(cycloneMeta?.standardsRef).toContain("IMD");

      const safetyMeta = HAZARD_CATEGORIES.find((c) => c.slug === "general-safety");
      expect(safetyMeta?.standardsRef).toContain("Red Cross");
    });
  });

  describe("Student Learn Page Interactive UI & Filtering", () => {
    it("renders the Multi-Hazard Student Learning Hub with category tabs and progress", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      // Verify Header
      expect(screen.getByText("Multi-Hazard Student Learning Hub")).toBeInTheDocument();
      expect(
        screen.getByText(/Comprehensive 40-lesson disaster preparedness curriculum/i),
      ).toBeInTheDocument();

      // Verify Category Filter Tabs
      expect(screen.getByTestId("category-tab-all")).toBeInTheDocument();
      expect(screen.getByTestId("category-tab-fire")).toBeInTheDocument();
      expect(screen.getByTestId("category-tab-earthquake")).toBeInTheDocument();
      expect(screen.getByTestId("category-tab-flood")).toBeInTheDocument();
      expect(screen.getByTestId("category-tab-cyclone")).toBeInTheDocument();
      expect(screen.getByTestId("category-tab-general-safety")).toBeInTheDocument();
    });

    it("filters curriculum lessons when switching category tabs", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      // Initially, All Lessons shows lessons from multiple categories
      expect(screen.getByText("Understanding the Fire Triangle")).toBeInTheDocument();

      // Switch to Earthquake tab
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-earthquake"));
      });

      // Shaking & Drop-Cover lessons should appear
      expect(screen.getByText("The Golden Rule: Drop, Cover and Hold On")).toBeInTheDocument();
      expect(
        screen.getByText("Seismic Waves & Ground Acceleration (P & S Waves)"),
      ).toBeInTheDocument();

      // Switch to Flood tab
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-flood"));
      });

      expect(
        screen.getByText("'Turn Around, Don't Drown': Force of Moving Water"),
      ).toBeInTheDocument();

      // Switch to Cyclone tab
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-cyclone"));
      });

      expect(
        screen.getByText("The Deceptive 'Eye of the Storm' & Wind Direction Shift"),
      ).toBeInTheDocument();

      // Switch to First Aid tab
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-general-safety"));
      });

      expect(
        screen.getByText("The 'Check, Call, Care' Protocol & Scene Safety"),
      ).toBeInTheDocument();
    });

    it("searches curriculum lessons by keyword in search input", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      const searchInput = screen.getByPlaceholderText("Search curriculum...");
      await act(async () => {
        fireEvent.change(searchInput, { target: { value: "extinguisher" } });
      });

      expect(screen.getByText("Fire Extinguishers: The PASS Technique")).toBeInTheDocument();

      // Lessons not matching should be filtered out
      expect(
        screen.queryByText("Seismic Waves & Ground Acceleration (P & S Waves)"),
      ).not.toBeInTheDocument();
    });

    it("opens the interactive Lesson Reader Modal and displays rich educational content", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      // Filter to Fire
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-fire"));
      });

      // Find card for lesson 1 and click to read
      const lessonCard = screen.getByTestId("lesson-card-1");
      expect(lessonCard).toBeInTheDocument();

      const startOrReadBtn = lessonCard.querySelector("button");
      expect(startOrReadBtn).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(startOrReadBtn!);
      });

      // Verify modal content
      await waitFor(() => {
        expect(screen.getByTestId("lesson-reader-modal")).toBeInTheDocument();
      });

      const modal = screen.getByTestId("lesson-reader-modal");
      expect(within(modal).getByText("Essential Learning Objectives")).toBeInTheDocument();
      expect(within(modal).getByText("Campus Protocol & Practical Action")).toBeInTheDocument();
      expect(
        within(modal).getByText(/Removing any one element halts the exothermic reaction/i),
      ).toBeInTheDocument();
    });

    it("toggles lesson completion in the modal reader and updates progress", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      // Filter to Earthquake
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-earthquake"));
      });

      // Open Lesson 103 (Classroom & Lab Hazard Mitigation)
      const lessonCard = screen.getByTestId("lesson-card-103");
      const startBtn = lessonCard.querySelector("button");
      await act(async () => {
        fireEvent.click(startBtn!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("lesson-reader-modal")).toBeInTheDocument();
      });

      const modal = screen.getByTestId("lesson-reader-modal");
      const completeBtn = within(modal).getByTestId("complete-lesson-btn");
      expect(completeBtn).toBeInTheDocument();
      expect(completeBtn).toHaveTextContent(/Mark Complete & Earn/i);

      // Click to complete
      await act(async () => {
        fireEvent.click(completeBtn);
      });

      // Button should now show Completed status
      await waitFor(() => {
        expect(within(modal).getByTestId("complete-lesson-btn")).toHaveTextContent(/Completed/i);
      });
    });

    it("navigates forward and backward between lessons inside the modal reader", async () => {
      render(
        <AuthProvider>
          <StudentProgressProvider>
            <LearnComponent />
          </StudentProgressProvider>
        </AuthProvider>,
      );

      // Open Lesson 201 (Flood)
      await act(async () => {
        fireEvent.click(screen.getByTestId("category-tab-flood"));
      });

      const lesson201Card = screen.getByTestId("lesson-card-201");
      await act(async () => {
        fireEvent.click(lesson201Card.querySelector("button")!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("lesson-reader-modal")).toBeInTheDocument();
      });

      const modal = screen.getByTestId("lesson-reader-modal");
      expect(
        within(modal).getByText("Understanding Inundation & Cloudburst Meteorology"),
      ).toBeInTheDocument();

      // Click Next Lesson
      const nextBtn = within(modal).getByRole("button", { name: /^Next/i });
      await act(async () => {
        fireEvent.click(nextBtn);
      });

      // Should now show Lesson 202
      await waitFor(() => {
        expect(
          within(modal).getByText("Three-Tier Flood Alert Levels: Advisory, Warning, Inundation"),
        ).toBeInTheDocument();
      });

      // Click Previous Lesson
      const prevBtn = within(modal).getByRole("button", { name: /^Previous/i });
      await act(async () => {
        fireEvent.click(prevBtn);
      });

      // Should return to Lesson 201
      await waitFor(() => {
        expect(
          within(modal).getByText("Understanding Inundation & Cloudburst Meteorology"),
        ).toBeInTheDocument();
      });
    });
  });
});
