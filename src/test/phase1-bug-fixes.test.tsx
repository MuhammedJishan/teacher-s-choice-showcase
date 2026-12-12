import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth-context";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";
import { supabase } from "@/lib/supabase";
import {
  calculateSimulationXp,
  getScenarioXpReward,
} from "@/components/simulation-engine/scenario-data";
import { Route as StudentSimulationsRoute } from "@/routes/student.simulations";
import { Route as StudentProgressRoute } from "@/routes/student.progress";
import { Route as StudentModulesRoute } from "@/routes/student.modules.index";
import { Route as TeacherModulesRoute } from "@/routes/teacher.modules.index";
import { Route as TeacherModuleDetailRoute } from "@/routes/teacher.modules.$slug";

let mockLoaderSlug = "earthquake";

// Mock Supabase
vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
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

// Mock Recharts ResponsiveContainer for JSDOM
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="responsive-container" style={{ width: 500, height: 300 }}>
        {children}
      </div>
    ),
  };
});

// Mock @tanstack/react-router
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children: ReactNode;
    to: string;
    [key: string]: unknown;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/student/simulations" }),
  useNavigate: () => vi.fn(),
  notFound: () => new Error("Not found"),
  createFileRoute: () => (config: Record<string, unknown>) => ({
    ...config,
    options: config,
    useLoaderData: () => ({ slug: mockLoaderSlug }),
  }),
}));

const StudentSimulationsPage = (
  StudentSimulationsRoute as unknown as { component: React.ComponentType }
).component;
const StudentProgressPage = (StudentProgressRoute as unknown as { component: React.ComponentType })
  .component;
const StudentModulesPage = (StudentModulesRoute as unknown as { component: React.ComponentType })
  .component;
const TeacherModulesPage = (TeacherModulesRoute as unknown as { component: React.ComponentType })
  .component;
const TeacherModuleDetailPage = (
  TeacherModuleDetailRoute as unknown as { component: React.ComponentType }
).component;

function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <StudentProgressProvider>{children}</StudentProgressProvider>
    </AuthProvider>
  );
}

describe("Phase 1 Critical Bug Fixes Regression Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    mockLoaderSlug = "earthquake";

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });

  // Task 2: Guest simulation scores
  it("shows honest zero simulation progress for guests with no static mock clearance scores", async () => {
    render(
      <Providers>
        <StudentSimulationsPage />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("Classroom Evacuation")).toBeInTheDocument();
    });

    // Must NOT leak static mock best scores (92% for sim-1, 74% for sim-2)
    expect(screen.queryByText("92%")).not.toBeInTheDocument();
    expect(screen.queryByText("74%")).not.toBeInTheDocument();
    expect(screen.queryByText(/Best Clearance:/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Not Attempted")).toHaveLength(12);
    expect(screen.getAllByRole("button", { name: "Launch Drill" })).toHaveLength(12);
  });

  // Task 2 & Task 3: Guest completion updates real score + XP uses scenario xpReward
  it("calculates simulation XP from each scenario's configured xpReward rather than raw score percentage", async () => {
    expect(getScenarioXpReward("Science Lab Fire")).toBe(180);
    expect(calculateSimulationXp("Science Lab Fire", 85)).toBe(153);
    expect(calculateSimulationXp("Library Smoke Escape", 80)).toBe(200);
    expect(calculateSimulationXp("Earthquake Classroom Drill", 100)).toBe(140);

    function CompleteSimHarness() {
      const { stats, recentActivities, saveSimulationResult } = useStudentProgress();
      return (
        <div>
          <span data-testid="total-xp">{stats.totalXp}</span>
          <span data-testid="recent-xp">{recentActivities[0]?.xp ?? 0}</span>
          <button onClick={() => saveSimulationResult("Science Lab Fire", 85)}>
            Complete Science Lab
          </button>
          <StudentSimulationsPage />
        </div>
      );
    }

    render(
      <Providers>
        <CompleteSimHarness />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("total-xp")).toHaveTextContent("0");
    });

    await act(async () => {
      screen.getByText("Complete Science Lab").click();
    });

    await waitFor(() => {
      // 85% of xpReward 180 = 153 XP (NOT 85 XP)
      expect(screen.getByTestId("total-xp")).toHaveTextContent("153");
      expect(screen.getByTestId("recent-xp")).toHaveTextContent("153");
      expect(screen.getByText("+153 XP")).toBeInTheDocument();
      expect(screen.getByText("85%")).toBeInTheDocument();
      expect(screen.getByText("85% Clearance")).toBeInTheDocument();
    });

    // Other 11 unattempted scenarios remain "Not Attempted"
    expect(screen.getAllByText("Not Attempted")).toHaveLength(11);
  });

  // Task 4: Student progress uses real per-hazard stats and never fabricates progress
  it("displays real per-hazard progress in StudentProgressPage without hardcoded zero or stale development labels", async () => {
    function ProgressHarness() {
      const { completeLesson } = useStudentProgress();
      return (
        <div>
          <button onClick={() => completeLesson(1, true)}>Finish Fire 1</button>
          <button onClick={() => completeLesson(101, true)}>Finish Quake 1</button>
          <StudentProgressPage />
        </div>
      );
    }

    render(
      <Providers>
        <ProgressHarness />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("Hazard Curriculum Progress")).toBeInTheDocument();
    });

    // Initially honest 0% across all 5 hazards, without stale Phase 2/3/4 placeholders
    expect(screen.queryByText(/Phase 2 · In Development/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Phase 3 · In Development/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Phase 4 · Planned/i)).not.toBeInTheDocument();
    expect(screen.getByText("0% · 0/12 lessons")).toBeInTheDocument();
    expect(screen.getAllByText("0% · 0/7 lessons")).toHaveLength(4);

    // Complete 1 Fire lesson and 1 Earthquake lesson
    await act(async () => {
      screen.getByText("Finish Fire 1").click();
    });
    await act(async () => {
      screen.getByText("Finish Quake 1").click();
    });

    await waitFor(() => {
      // Fire: round((1/12) * 80) = 7%, Earthquake: round((1/7) * 80) = 11%
      expect(screen.getByText("7% · 1/12 lessons")).toBeInTheDocument();
      expect(screen.getByText("11% · 1/7 lessons")).toBeInTheDocument();
      // Unstarted hazards remain honestly at 0%
      expect(screen.getAllByText("0% · 0/7 lessons")).toHaveLength(3);
    });
  });

  // Task 5: Teacher module detail renders canonical lessons per hazard slug
  it("renders module-specific canonical lessons on teacher module detail pages instead of fireLessons", () => {
    mockLoaderSlug = "earthquake";
    const { unmount } = render(<TeacherModuleDetailPage />);
    expect(screen.getByText("Curriculum Lessons (7 units)")).toBeInTheDocument();
    expect(
      screen.getByText("Seismic Waves & Ground Acceleration (P & S Waves)"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Understanding the Fire Triangle")).not.toBeInTheDocument();
    unmount();

    mockLoaderSlug = "flood";
    const floodView = render(<TeacherModuleDetailPage />);
    expect(screen.getByText("Curriculum Lessons (7 units)")).toBeInTheDocument();
    expect(
      screen.getByText("Understanding Inundation & Cloudburst Meteorology"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Understanding the Fire Triangle")).not.toBeInTheDocument();
    floodView.unmount();

    mockLoaderSlug = "cyclone";
    const cycloneView = render(<TeacherModuleDetailPage />);
    expect(screen.getByText("Curriculum Lessons (7 units)")).toBeInTheDocument();
    expect(
      screen.getByText("Tropical Cyclone Physics: Low Pressure & Wind Velocity"),
    ).toBeInTheDocument();
    cycloneView.unmount();

    mockLoaderSlug = "general-safety";
    const generalView = render(<TeacherModuleDetailPage />);
    expect(screen.getByText("Curriculum Lessons (7 units)")).toBeInTheDocument();
    expect(screen.getByText("The 'Check, Call, Care' Protocol & Scene Safety")).toBeInTheDocument();
    generalView.unmount();

    mockLoaderSlug = "fire";
    const fireView = render(<TeacherModuleDetailPage />);
    expect(screen.getByText("Curriculum Lessons (12 units)")).toBeInTheDocument();
    expect(screen.getByText("Understanding the Fire Triangle")).toBeInTheDocument();
    fireView.unmount();
  });

  // Task 6: Remove outdated text claiming only Fire Safety is active
  it("does not display outdated Fire-Safety-only claims on student or teacher modules pages", async () => {
    const studentView = render(
      <Providers>
        <StudentModulesPage />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("Disaster preparedness modules")).toBeInTheDocument();
    });

    expect(screen.queryByText(/Fire Safety is fully active/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/follow the academic roadmap/i)).not.toBeInTheDocument();
    studentView.unmount();

    render(<TeacherModulesPage />);
    expect(screen.queryByText(/follow in subsequent phases/i)).not.toBeInTheDocument();
    expect(screen.getByText(/All 5 multi-hazard modules/i)).toBeInTheDocument();
  });
});
