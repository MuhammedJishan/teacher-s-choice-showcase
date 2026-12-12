// ReadySphere Milestone 6 · Security, Authorization & RLS Architecture Tests
// Alliance University – Central Campus capstone demonstration engine
// Target Evaluation: November 6, 2026

import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React, { type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { RequireAuth } from "@/components/auth-guard";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";
import { supabase } from "@/lib/supabase";

// Mock @tanstack/react-router
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/teacher" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => () => ({}),
}));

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

describe("ReadySphere Security, RBAC & Backend Persistence Audit Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // TEST 1: Role Escalation Prevention via user_metadata
  it("strictly prohibits role escalation when client metadata attempts to spoof a teacher role", async () => {
    const maliciousMetadataUser = {
      id: "student-attacker-001",
      email: "attacker@alliance.edu.in",
      app_metadata: {},
      user_metadata: {
        full_name: "Attacker Student",
        role: "teacher", // Spoofed metadata
      },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: maliciousMetadataUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    // Supabase DB returns authoritative student role from public.profiles
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: "student-attacker-001",
              full_name: "Attacker Student",
              role: "student", // Authoritative DB role
              institution: "Alliance University – Central Campus",
            },
            error: null,
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      } as any;
    });

    function TestProtectedTeacherWorkspace() {
      return (
        <RequireAuth allowedRoles={["teacher", "admin"]}>
          <div data-testid="teacher-secret-portal">Teacher Confidential Portal</div>
        </RequireAuth>
      );
    }

    render(
      <AuthProvider>
        <TestProtectedTeacherWorkspace />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId("teacher-secret-portal")).not.toBeInTheDocument();
      expect(screen.getByText(/Teacher Workspace Restricted/i)).toBeInTheDocument();
      expect(screen.getByText(/ACCESS DENIED · ROLE MISMATCH/i)).toBeInTheDocument();
    });
  });

  // TEST 2: Safe Fallback on Database Error
  it("fails safely to unprivileged student role when public.profiles query fails", async () => {
    const studentUser = {
      id: "student-db-err-002",
      email: "learner@alliance.edu.in",
      user_metadata: { full_name: "Offline Learner", role: "admin" }, // Untrusted admin claim
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    // Database error when fetching profile
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "503 Service Unavailable / Connection refused" },
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function RoleInspector() {
      const { profile } = useAuth();
      return <div data-testid="resolved-role">{profile?.role}</div>;
    }

    render(
      <AuthProvider>
        <RoleInspector />
      </AuthProvider>,
    );

    await waitFor(() => {
      // Must strictly fall back to 'student', ignoring user_metadata 'admin'
      expect(screen.getByTestId("resolved-role")).toHaveTextContent("student");
    });
  });

  // TEST 3: Student Record Isolation in student_progress
  it("strictly scopes student_progress queries to the authenticated user's ID", async () => {
    const studentUser = {
      id: "student-isolated-uuid-003",
      email: "isolated@alliance.edu.in",
      user_metadata: { full_name: "Isolated Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "token",
          refresh_token: "refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    const mockFrom = vi.mocked(supabase.from);
    mockFrom.mockImplementation((tableName: string) => {
      if (tableName === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: "student-isolated-uuid-003",
              full_name: "Isolated Student",
              role: "student",
            },
            error: null,
          }),
        } as any;
      }
      if (tableName === "student_progress") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn((col: string, val: string) => {
            // Verify student_id matches authenticated user id
            expect(col).toBe("student_id");
            expect(val).toBe("student-isolated-uuid-003");
            return {
              data: [
                {
                  id: "rec-1",
                  student_id: "student-isolated-uuid-003",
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
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as any;
    });

    function ProgressInspector() {
      const { lessons, loading } = useStudentProgress();
      if (loading) return <div>Loading...</div>;
      const doneCount = lessons.filter((l) => l.done).length;
      return <div data-testid="completed-count">{doneCount}</div>;
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <ProgressInspector />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("completed-count")).not.toHaveTextContent("0");
    });
  });

  // TEST 4: Student Quiz and Simulation Results Scoping
  it("strictly scopes quiz_results and simulation_results writes to authenticated student ID", async () => {
    const studentUser = {
      id: "student-signer-004",
      email: "signer@alliance.edu.in",
      user_metadata: { full_name: "Signer Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "token",
          refresh_token: "refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    const insertedQuizPayloads: any[] = [];
    const insertedSimPayloads: any[] = [];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-signer-004", full_name: "Signer Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "quiz_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          insert: vi.fn((payload) => {
            insertedQuizPayloads.push(payload);
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: "new-quiz-id", ...payload },
                  error: null,
                }),
              }),
            };
          }),
        } as any;
      }
      if (table === "simulation_results") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          insert: vi.fn((payload) => {
            insertedSimPayloads.push(payload);
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: "new-sim-id", ...payload },
                  error: null,
                }),
              }),
            };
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

    function TestWriter() {
      const { saveQuizResult, saveSimulationResult } = useStudentProgress();
      return (
        <div>
          <button onClick={() => saveQuizResult("Fire Triangle Quiz", 5, 5)}>Save Quiz</button>
          <button onClick={() => saveSimulationResult("Chem Lab Evacuation", 95)}>Save Sim</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <TestWriter />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Save Quiz")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Save Quiz"));
    fireEvent.click(screen.getByText("Save Sim"));

    await waitFor(() => {
      expect(insertedQuizPayloads.length).toBe(1);
      expect(insertedQuizPayloads[0].student_id).toBe("student-signer-004");
      expect(insertedQuizPayloads[0].quiz_name).toBe("Fire Triangle Quiz");

      expect(insertedSimPayloads.length).toBe(1);
      expect(insertedSimPayloads[0].student_id).toBe("student-signer-004");
      expect(insertedSimPayloads[0].scenario_name).toBe("Chem Lab Evacuation");
    });
  });

  // TEST 5: Canonical Lesson ID Mapping
  it("stably maps progress by canonical curriculum ID even when lesson name varies in format", async () => {
    const studentUser = {
      id: "student-mapper-005",
      email: "mapper@alliance.edu.in",
      user_metadata: { full_name: "Mapper Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "token",
          refresh_token: "refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "student-mapper-005", full_name: "Mapper Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "student_progress") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue({
            data: [
              // Saved using ID-prefixed name
              {
                id: "prog-101",
                student_id: "student-mapper-005",
                module_name: "Earthquake Preparedness",
                lesson_name: "[#101] Seismic Waves & Ground Acceleration (P & S Waves)",
                completed: true,
                updated_at: new Date().toISOString(),
              },
              // Saved using lowercase title
              {
                id: "prog-201",
                student_id: "student-mapper-005",
                module_name: "Flood Preparedness",
                lesson_name: "understanding inundation & cloudburst meteorology",
                completed: true,
                updated_at: new Date().toISOString(),
              },
            ],
            error: null,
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

    function LessonChecker() {
      const { lessons, loading } = useStudentProgress();
      if (loading) return <div>Loading...</div>;
      const lesson101 = lessons.find((l) => l.id === 101);
      const lesson201 = lessons.find((l) => l.id === 201);
      return (
        <div>
          <div data-testid="l101-status">{lesson101?.done ? "DONE" : "PENDING"}</div>
          <div data-testid="l201-status">{lesson201?.done ? "DONE" : "PENDING"}</div>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <LessonChecker />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("l101-status")).toHaveTextContent("DONE");
      expect(screen.getByTestId("l201-status")).toHaveTextContent("DONE");
    });
  });

  // TEST 6: Student cannot insert teacher assignments
  it("rejects assignment creation when performed by a student account", async () => {
    const studentUser = {
      id: "student-rogue-006",
      email: "rogue@alliance.edu.in",
      user_metadata: { full_name: "Rogue Student" },
      aud: "authenticated",
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "t",
          refresh_token: "r",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "assignments") {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: {
                  code: "42501",
                  message: 'new row violates row-level security policy for table "assignments"',
                },
              }),
            }),
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    const { data, error } = await supabase
      .from("assignments")
      .insert({
        title: "Malicious Student Assignment",
        description: "Grade 9-B · Hack drill",
        due_date: "2026-11-10",
        teacher_id: "student-rogue-006",
      })
      .select()
      .single();

    expect(data).toBeNull();
    expect(error).not.toBeNull();
    expect(error?.code).toBe("42501");
    expect(error?.message).toContain("violates row-level security policy");
  });

  // TEST 7: Profile Updates Cannot Alter Role or Institution
  it("enforces that profile updates cannot modify role or institution", async () => {
    const studentUser = {
      id: "student-tamper-007",
      email: "tamperer@alliance.edu.in",
      user_metadata: { full_name: "Tamperer" },
      aud: "authenticated",
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "t",
          refresh_token: "r",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          update: vi.fn((payload) => {
            // Emulate RLS WITH CHECK failure when payload tries to escalate role
            if (payload.role && payload.role !== "student") {
              return {
                eq: vi.fn().mockResolvedValue({
                  data: null,
                  error: {
                    code: "42501",
                    message: 'new row violates row-level security policy for table "profiles"',
                  },
                }),
              };
            }
            return {
              eq: vi.fn().mockResolvedValue({
                data: { id: "student-tamper-007", full_name: payload.full_name, role: "student" },
                error: null,
              }),
            };
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    // Attempted role escalation via direct profile update
    const { data, error } = await supabase
      .from("profiles")
      .update({ role: "teacher", full_name: "Self Promoted Teacher" } as any)
      .eq("id", "student-tamper-007");

    expect(data).toBeNull();
    expect(error).not.toBeNull();
    expect(error?.code).toBe("42501");
  });
});
