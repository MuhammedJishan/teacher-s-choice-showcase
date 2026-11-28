import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { type ReactNode } from "react";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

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
  id: "student-uuid-456",
  email: "student.aarav@alliance.edu.in",
  app_metadata: {},
  user_metadata: { full_name: "Aarav Sharma" },
  aud: "authenticated",
  created_at: new Date().toISOString(),
};

describe("ReadySphere Persistent Student Progress Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    // Authenticated student session
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: mockStudentUser as any,
          access_token: "mock-jwt",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });
  });

  it("loads existing progress from student_progress table restricted to user.id", async () => {
    const mockFrom = vi.mocked(supabase.from);

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-456", full_name: "Aarav Sharma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "student_progress") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn((col: string, val: string) => {
            expect(col).toBe("student_id");
            expect(val).toBe("student-uuid-456");
            return {
              data: [
                {
                  id: "prog-1",
                  student_id: "student-uuid-456",
                  module_name: "Fire Safety",
                  lesson_name: "Understanding the Fire Triangle",
                  completed: true,
                  updated_at: new Date().toISOString(),
                },
              ],
              error: null,
            };
          }),
        } as any;
      }

      if (tableName === "quiz_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        } as any;
      }

      if (tableName === "simulation_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        } as any;
      }

      if (tableName === "safety_checklists") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        } as any;
      }

      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      } as any;
    });

    function TestComponent() {
      const { lessons, loading } = useStudentProgress();
      if (loading) return <div>Loading...</div>;
      const lesson1 = lessons.find((l) => l.title === "Understanding the Fire Triangle");
      return <div>Lesson 1 Done: {lesson1?.done ? "YES" : "NO"}</div>;
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Lesson 1 Done: YES")).toBeInTheDocument();
    });
  });

  it("updates lesson progress without creating duplicate records (updates existing record when found)", async () => {
    const mockFrom = vi.mocked(supabase.from);
    const updateSpy = vi.fn().mockReturnThis();

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-456", full_name: "Aarav Sharma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "student_progress") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "existing-prog-123" },
            error: null,
          }),
          update: updateSpy.mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ data: {}, error: null }),
            }),
          }),
        } as any;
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
      return <button onClick={() => completeLesson(1, true)}>Complete Lesson 1</button>;
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Complete Lesson 1")).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText("Complete Lesson 1").click();
    });

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          completed: true,
        }),
      );
    });
  });

  it("saves quiz results to quiz_results table and preserves attempt history", async () => {
    const mockFrom = vi.mocked(supabase.from);
    const insertSpy = vi.fn().mockReturnThis();

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-456", full_name: "Aarav Sharma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "quiz_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: [
              {
                id: "quiz-attempt-1",
                student_id: "student-uuid-456",
                quiz_name: "Scenario Quiz · Evacuation Choices",
                score: 3,
                total_questions: 3,
                attempted_at: "2026-10-30T10:00:00Z",
              },
            ],
            error: null,
          }),
          insert: insertSpy.mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "quiz-attempt-2",
                  student_id: "student-uuid-456",
                  quiz_name: "Scenario Quiz · Evacuation Choices",
                  score: 2,
                  total_questions: 3,
                  attempted_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
          }),
        } as any;
      }

      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as any;
    });

    function TestComponent() {
      const { quizResults, saveQuizResult } = useStudentProgress();
      return (
        <div>
          <button onClick={() => saveQuizResult("Scenario Quiz · Evacuation Choices", 2, 3)}>
            Submit Quiz
          </button>
          <div data-testid="quiz-count">Attempts: {quizResults.length}</div>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("quiz-count")).toHaveTextContent("Attempts: 1");
    });

    await act(async () => {
      screen.getByText("Submit Quiz").click();
    });

    await waitFor(() => {
      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: "student-uuid-456",
          quiz_name: "Scenario Quiz · Evacuation Choices",
          score: 2,
          total_questions: 3,
        }),
      );
    });
  });

  it("saves simulation results and updates the student workspace", async () => {
    const mockFrom = vi.mocked(supabase.from);
    const insertSpy = vi.fn().mockReturnThis();

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-456", full_name: "Aarav Sharma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "simulation_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
          insert: insertSpy.mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "sim-run-1",
                  student_id: "student-uuid-456",
                  scenario_name: "Classroom Evacuation",
                  score: 94,
                  completed_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
          }),
        } as any;
      }

      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as any;
    });

    function TestComponent() {
      const { user } = useAuth();
      const { simulationResults, saveSimulationResult } = useStudentProgress();
      if (!user) return <div>Auth Loading...</div>;
      return (
        <div>
          <button onClick={() => saveSimulationResult("Classroom Evacuation", 94)}>
            Record Drill
          </button>
          <div data-testid="sim-count">Simulations: {simulationResults.length}</div>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Record Drill")).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText("Record Drill").click();
    });

    await waitFor(() => {
      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: "student-uuid-456",
          scenario_name: "Classroom Evacuation",
          score: 94,
        }),
      );
    });
  });

  it("persists checklist changes to safety_checklists table and restores items", async () => {
    const mockFrom = vi.mocked(supabase.from);
    const updateSpy = vi.fn().mockReturnThis();

    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-uuid-456", full_name: "Aarav Sharma", role: "student" },
            error: null,
          }),
        } as any;
      }

      if (tableName === "safety_checklists") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: "chk-1",
              student_id: "student-uuid-456",
              checklist_name: "Fire Safety Lab & Facility Checklist",
              items: [{ id: "fc1", label: "Inspect valve", done: false }],
            },
            error: null,
          }),
          update: updateSpy.mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ data: {}, error: null }),
            }),
          }),
        } as any;
      }

      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as any;
    });

    function TestComponent() {
      const { checklist, toggleChecklistItem, loading } = useStudentProgress();
      if (loading) return <div>Loading...</div>;
      const item1 = checklist.find((i) => i.id === "fc1");
      return (
        <div>
          <button onClick={() => toggleChecklistItem("fc1")}>Toggle Valve</button>
          <div data-testid="item-status">{item1?.done ? "DONE" : "PENDING"}</div>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestComponent />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("item-status")).toHaveTextContent("PENDING");
    });

    await act(async () => {
      screen.getByText("Toggle Valve").click();
    });

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          items: expect.arrayContaining([expect.objectContaining({ id: "fc1", done: true })]),
        }),
      );
    });
  });
});
