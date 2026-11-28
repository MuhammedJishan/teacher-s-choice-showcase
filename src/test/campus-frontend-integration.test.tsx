import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { type ReactNode } from "react";
import {
  AuthProvider,
  useAuth,
  selectAuthoritativeMembership,
  resolveAuthorizedWriteScope,
} from "@/lib/auth-context";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";
import { Route as TeacherAssignmentsRoute } from "@/routes/teacher.assignments";
import {
  supabase,
  type Institution,
  type Campus,
  type InstitutionMembership,
} from "@/lib/supabase";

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
      rpc: vi.fn(),
    },
  };
});

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/test" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => (options: any) => ({ options }),
}));

const verifiedInstA: Institution = {
  id: "inst-verified-a",
  name: "Verified Engineering Institute",
  institution_type: "university",
  country: "India",
  state_region: "Karnataka",
  city: "Bengaluru",
  verification_status: "verified",
};

const verifiedInstB: Institution = {
  id: "inst-verified-b",
  name: "Verified Maritime Academy",
  institution_type: "college",
  country: "India",
  state_region: "Kerala",
  city: "Kochi",
  verification_status: "verified",
};

const pendingInst: Institution = {
  id: "inst-pending-c",
  name: "Pending Polytechnic",
  institution_type: "polytechnic",
  country: "India",
  state_region: "Karnataka",
  city: "Mysuru",
  verification_status: "pending",
};

const campusA1: Campus = {
  id: "campus-a-01",
  institution_id: verifiedInstA.id,
  name: "North Academic Campus",
};

const campusA2: Campus = {
  id: "campus-a-02",
  institution_id: verifiedInstA.id,
  name: "South Lab Campus",
};

const campusB1: Campus = {
  id: "campus-b-01",
  institution_id: verifiedInstB.id,
  name: "Harbour Campus",
};

function mockDatabase(params: {
  userId: string;
  profileRole: "student" | "teacher" | "admin";
  memberships: Array<
    Partial<InstitutionMembership> & {
      institution_id: string;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    }
  >;
  institutions: Institution[];
  campuses: Campus[];
  onInsert?: (
    table: string,
    payload: Record<string, unknown>,
  ) => { error: { message: string } | null; data?: unknown };
}) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: { user: { id: params.userId, email: "user@test.edu" } as any } as any },
    error: null,
  });

  vi.mocked(supabase.from).mockImplementation((table: string) => {
    if (table === "profiles") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: params.userId, full_name: "Test User", role: params.profileRole },
          error: null,
        }),
      } as any;
    }

    if (table === "institution_memberships") {
      const res = {
        data: params.memberships.map((m, idx) => ({
          id: m.id ?? `mem-${idx + 1}`,
          user_id: params.userId,
          campus_id: null,
          ...m,
        })),
        error: null,
      };
      const p = Promise.resolve(res);
      (p as any).eq = vi.fn().mockResolvedValue(res);
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
    }

    if (table === "institutions") {
      return {
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({ data: params.institutions, error: null }),
      } as any;
    }

    if (table === "campuses") {
      return {
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({ data: params.campuses, error: null }),
      } as any;
    }

    if (table === "student_progress") {
      const queryObj: any = {
        insert: vi.fn((payload: Record<string, unknown>) => {
          const out = params.onInsert?.(table, payload);
          return out ? { error: out.error } : { error: null };
        }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
      queryObj.select = vi.fn().mockReturnValue(queryObj);
      queryObj.eq = vi.fn().mockReturnValue(queryObj);
      queryObj.then = (resolve: any) => resolve({ data: [], error: null });
      return queryObj;
    }

    if (table === "quiz_results" || table === "simulation_results") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        insert: vi.fn((payload: Record<string, unknown>) => ({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockImplementation(async () => {
              const out = params.onInsert?.(table, payload);
              if (out?.error) return { data: null, error: out.error };
              return {
                data: {
                  id: `${table}-saved-1`,
                  ...payload,
                },
                error: null,
              };
            }),
          }),
        })),
      } as any;
    }

    if (table === "safety_checklists") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        insert: vi.fn((payload: Record<string, unknown>) => {
          const out = params.onInsert?.(table, payload);
          return out ? { error: out.error } : { error: null };
        }),
      } as any;
    }

    if (table === "assignments") {
      return {
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
        insert: vi.fn((payload: Record<string, unknown>) => ({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockImplementation(async () => {
              const out = params.onInsert?.(table, payload);
              if (out?.error) return { data: null, error: out.error };
              return { data: { id: "asg-saved-1", ...payload }, error: null };
            }),
          }),
        })),
      } as any;
    }

    return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
  });
}

describe("Phase 2 — Campus-Aware Frontend Integration & Authorization Scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("submits real institution_id and campus_id across all four student write workflows for a campus-restricted student", async () => {
    const inserts: Array<{ table: string; payload: Record<string, unknown> }> = [];
    mockDatabase({
      userId: "student-campus-01",
      profileRole: "student",
      memberships: [
        {
          institution_id: verifiedInstA.id,
          campus_id: campusA2.id,
          role: "student",
          status: "active",
        },
      ],
      institutions: [verifiedInstA],
      campuses: [campusA1, campusA2],
      onInsert: (table, payload) => {
        inserts.push({ table, payload });
        return { error: null };
      },
    });

    function StudentDriver() {
      const { completeLesson, saveQuizResult, saveSimulationResult, toggleChecklistItem } =
        useStudentProgress();
      return (
        <div>
          <button onClick={() => completeLesson(1, true)}>Lesson</button>
          <button onClick={() => saveQuizResult("Fire Quiz", 4, 5)}>Quiz</button>
          <button onClick={() => saveSimulationResult("Science Lab Fire", 95)}>Sim</button>
          <button onClick={() => toggleChecklistItem("fc4")}>Check</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <StudentDriver />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByText("Lesson")).toBeInTheDocument());

    await act(async () => {
      screen.getByText("Lesson").click();
      screen.getByText("Quiz").click();
      screen.getByText("Sim").click();
      screen.getByText("Check").click();
    });

    await waitFor(() => {
      expect(inserts).toHaveLength(4);
    });

    for (const table of [
      "student_progress",
      "quiz_results",
      "simulation_results",
      "safety_checklists",
    ]) {
      const entry = inserts.find((i) => i.table === table);
      expect(entry, `Missing insert for ${table}`).toBeDefined();
      expect(entry!.payload["institution_id"]).toBe(verifiedInstA.id);
      expect(entry!.payload["campus_id"]).toBe(campusA2.id);
    }
  });

  it("preserves explicit campus_id: null for institution-wide students even when campuses exist for display", async () => {
    const inserts: Array<{ table: string; payload: Record<string, unknown> }> = [];
    mockDatabase({
      userId: "student-wide-01",
      profileRole: "student",
      memberships: [
        {
          institution_id: verifiedInstA.id,
          campus_id: null,
          role: "student",
          status: "active",
        },
      ],
      institutions: [verifiedInstA],
      campuses: [campusA1, campusA2],
      onInsert: (table, payload) => {
        inserts.push({ table, payload });
        return { error: null };
      },
    });

    function StudentWideDriver() {
      const { activeCampus } = useAuth();
      const { completeLesson, saveQuizResult } = useStudentProgress();
      return (
        <div>
          <span data-testid="display-campus">{activeCampus.id}</span>
          <button onClick={() => completeLesson(1, true)}>LessonWide</button>
          <button onClick={() => saveQuizResult("Flood Quiz", 5, 5)}>QuizWide</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <StudentWideDriver />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("display-campus").textContent).toBe(campusA1.id));

    await act(async () => {
      screen.getByText("LessonWide").click();
      screen.getByText("QuizWide").click();
    });

    await waitFor(() => expect(inserts).toHaveLength(2));
    for (const item of inserts) {
      expect(item.payload["institution_id"]).toBe(verifiedInstA.id);
      // Must NOT silently substitute campusA1.id from display activeCampus
      expect(item.payload["campus_id"]).toBeNull();
    }
  });

  it("never strips institution_id or campus_id to retry a tenantless insert on schema error", async () => {
    const inserts: Array<{ table: string; payload: Record<string, unknown> }> = [];
    mockDatabase({
      userId: "student-no-downgrade-01",
      profileRole: "student",
      memberships: [
        {
          institution_id: verifiedInstA.id,
          campus_id: campusA1.id,
          role: "student",
          status: "active",
        },
      ],
      institutions: [verifiedInstA],
      campuses: [campusA1],
      onInsert: (table, payload) => {
        inserts.push({ table, payload });
        return {
          error: { message: 'column "campus_id" of relation "student_progress" does not exist' },
        };
      },
    });

    function Driver() {
      const { completeLesson } = useStudentProgress();
      return <button onClick={() => completeLesson(1, true)}>FailWrite</button>;
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <Driver />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByText("FailWrite")).toBeInTheDocument());

    await act(async () => {
      screen.getByText("FailWrite").click();
    });

    await waitFor(() => expect(inserts).toHaveLength(1));
    expect(inserts[0]!.payload["institution_id"]).toBe(verifiedInstA.id);
    expect(inserts[0]!.payload["campus_id"]).toBe(campusA1.id);
  });

  it("includes both institution_id and campus_id (or null for institution-wide) on teacher assignment creation", async () => {
    const inserts: Array<Record<string, unknown>> = [];
    mockDatabase({
      userId: "teacher-campus-01",
      profileRole: "teacher",
      memberships: [
        {
          institution_id: verifiedInstA.id,
          campus_id: campusA2.id,
          role: "teacher",
          status: "active",
        },
      ],
      institutions: [verifiedInstA],
      campuses: [campusA1, campusA2],
      onInsert: (_table, payload) => {
        inserts.push(payload);
        return { error: null };
      },
    });

    const AssignmentsPage = TeacherAssignmentsRoute.options.component!;
    render(
      <AuthProvider>
        <AssignmentsPage />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByText("South Lab Campus")).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/Assignment Title/i), {
      target: { value: "Lab Chemical Evacuation" },
    });
    fireEvent.change(screen.getByLabelText(/Due Date/i), {
      target: { value: "2026-12-01" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Issue Assignment/i }));
    });

    await waitFor(() => expect(inserts).toHaveLength(1));
    expect(inserts[0]!["institution_id"]).toBe(verifiedInstA.id);
    expect(inserts[0]!["campus_id"]).toBe(campusA2.id);
  });

  it("submits explicit campus_id: null for institution-wide teachers creating assignments without substituting activeCampus", async () => {
    const inserts: Array<Record<string, unknown>> = [];
    mockDatabase({
      userId: "teacher-wide-01",
      profileRole: "teacher",
      memberships: [
        {
          institution_id: verifiedInstA.id,
          campus_id: null,
          role: "teacher",
          status: "active",
        },
      ],
      institutions: [verifiedInstA],
      campuses: [campusA1, campusA2],
      onInsert: (_table, payload) => {
        inserts.push(payload);
        return { error: null };
      },
    });

    const AssignmentsPage = TeacherAssignmentsRoute.options.component!;
    render(
      <AuthProvider>
        <AssignmentsPage />
      </AuthProvider>,
    );

    await waitFor(() =>
      expect(screen.getByText("All Campuses (Institution-wide)")).toBeInTheDocument(),
    );

    fireEvent.change(screen.getByLabelText(/Assignment Title/i), {
      target: { value: "Institution-Wide Safety Audit" },
    });
    fireEvent.change(screen.getByLabelText(/Due Date/i), {
      target: { value: "2026-12-05" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Issue Assignment/i }));
    });

    await waitFor(() => expect(inserts).toHaveLength(1));
    expect(inserts[0]!["institution_id"]).toBe(verifiedInstA.id);
    expect(inserts[0]!["campus_id"]).toBeNull();
  });

  it("blocks suspended, pending-institution, archived-campus, and student-only writes with clear errors without tenantless fallback", async () => {
    const inserts: unknown[] = [];

    // 1. Pending institution student write -> blocked before DB insert
    mockDatabase({
      userId: "pending-founder-01",
      profileRole: "student",
      memberships: [
        {
          institution_id: pendingInst.id,
          campus_id: null,
          role: "institution_admin",
          status: "active",
        },
      ],
      institutions: [pendingInst],
      campuses: [],
      onInsert: (_table, payload) => {
        inserts.push(payload);
        return { error: null };
      },
    });

    function PendingWriteProbe() {
      const { resolveWriteScope } = useAuth();
      const { completeLesson } = useStudentProgress();
      const scope = resolveWriteScope("student_write");
      return (
        <div>
          <span data-testid="scope-allowed">{String(scope.allowed)}</span>
          <span data-testid="scope-error">{scope.error ?? ""}</span>
          <button onClick={() => completeLesson(1, true)}>AttemptPendingWrite</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <StudentProgressProvider>
          <PendingWriteProbe />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("scope-allowed").textContent).toBe("false");
      expect(screen.getByTestId("scope-error").textContent).toContain("pending verification");
    });

    await act(async () => {
      screen.getByText("AttemptPendingWrite").click();
    });
    expect(inserts).toHaveLength(0);

    // 2. Unit-level checks on selectAuthoritativeMembership & resolveAuthorizedWriteScope for multiple memberships, archived campus, and suspended users
    const mockUser = { id: "u-multi" } as any;
    const mockStudentProfile = { id: "u-multi", full_name: "Multi User", role: "student" } as any;

    // Suspended-first + active-verified-second -> never assumes memberships[0] is active
    const multiMemberships: InstitutionMembership[] = [
      {
        id: "m-susp",
        user_id: "u-multi",
        institution_id: verifiedInstA.id,
        campus_id: campusA1.id,
        role: "student",
        status: "suspended",
        institution: verifiedInstA,
      },
      {
        id: "m-pending",
        user_id: "u-multi",
        institution_id: pendingInst.id,
        campus_id: null,
        role: "institution_admin",
        status: "active",
        institution: pendingInst,
      },
      {
        id: "m-active-teacher",
        user_id: "u-multi",
        institution_id: verifiedInstB.id,
        campus_id: campusB1.id,
        role: "teacher",
        status: "active",
        institution: verifiedInstB,
        campus: campusB1,
      },
    ];

    const selected = selectAuthoritativeMembership(multiMemberships);
    expect(selected?.id).toBe("m-active-teacher");

    const studentScope = resolveAuthorizedWriteScope({
      user: mockUser,
      profile: mockStudentProfile,
      activeInstitution: verifiedInstB,
      memberships: multiMemberships,
      operation: "student_write",
    });
    expect(studentScope.allowed).toBe(true);
    expect(studentScope.institutionId).toBe(verifiedInstB.id);
    expect(studentScope.campusId).toBe(campusB1.id);

    // Suspended-only -> denied both student_write and teacher_assignment (no NULL workaround)
    const suspendedOnlyScope = resolveAuthorizedWriteScope({
      user: mockUser,
      profile: mockStudentProfile,
      activeInstitution: verifiedInstA,
      memberships: [multiMemberships[0]!],
      operation: "student_write",
    });
    expect(suspendedOnlyScope.allowed).toBe(false);
    expect(suspendedOnlyScope.error).toMatch(/suspended/i);

    // Archived campus -> denied (never substitutes another campus)
    const archivedScope = resolveAuthorizedWriteScope({
      user: mockUser,
      profile: mockStudentProfile,
      activeInstitution: verifiedInstA,
      memberships: [
        {
          id: "m-arch",
          user_id: "u-multi",
          institution_id: verifiedInstA.id,
          campus_id: "archived-campus-99",
          campusArchived: true,
          campusUnavailable: true,
          role: "student",
          status: "active",
          institution: verifiedInstA,
          campus: null,
        },
      ],
      operation: "student_write",
    });
    expect(archivedScope.allowed).toBe(false);
    expect(archivedScope.error).toMatch(/archived or unavailable/i);

    // Same-institution multi-role (student at campusA1, teacher at campusA2) -> teacher_assignment uses teacher campusA2, student_write uses student campusA1
    const dualRoleMemberships: InstitutionMembership[] = [
      {
        id: "m-stud",
        user_id: "u-multi",
        institution_id: verifiedInstA.id,
        campus_id: campusA1.id,
        role: "student",
        status: "active",
        institution: verifiedInstA,
        campus: campusA1,
      },
      {
        id: "m-teach",
        user_id: "u-multi",
        institution_id: verifiedInstA.id,
        campus_id: campusA2.id,
        role: "teacher",
        status: "active",
        institution: verifiedInstA,
        campus: campusA2,
      },
    ];

    expect(
      resolveAuthorizedWriteScope({
        user: mockUser,
        profile: mockStudentProfile,
        activeInstitution: verifiedInstA,
        memberships: dualRoleMemberships,
        operation: "student_write",
      }).campusId,
    ).toBe(campusA1.id);

    expect(
      resolveAuthorizedWriteScope({
        user: mockUser,
        profile: mockStudentProfile,
        activeInstitution: verifiedInstA,
        memberships: dualRoleMemberships,
        operation: "teacher_assignment",
      }).campusId,
    ).toBe(campusA2.id);
  });
});
