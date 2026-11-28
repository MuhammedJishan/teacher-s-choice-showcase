/**
 * ReadySphere – Milestone 7.0.1: Authentication and Tenant Authorization Consistency Audit
 * Test Suite: src/test/auth-tenant-authorization-audit.test.tsx
 *
 * NOTE ON TESTING METHODOLOGY & SECURITY AUDIT BOUNDARIES:
 * - Tests in this suite utilize mock Supabase client responses and isolated React component harnesses.
 * - Live PostgreSQL execution is NOT claimed; real multi-tenant database migrations remain safely unapplied.
 * - All tests evaluate client-side tenant isolation, role separation, context switching, and RPC failure handling.
 */

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import {
  RequireAuth,
  AccessDeniedScreen,
  SuspendedMembershipScreen,
} from "@/components/auth-guard";
import {
  supabase,
  ALLIANCE_DEMO_INSTITUTION_ID,
  DEFAULT_DEMO_INSTITUTION,
  UNASSIGNED_INSTITUTION_ID,
  UNASSIGNED_INSTITUTION,
  type Institution,
  type Campus,
  type InstitutionMembership,
} from "@/lib/supabase";
import { resetCampusSafetyState, useCampusSafety } from "@/lib/campus-safety-state";

// Mock Supabase client
vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    supabase: {
      auth: {
        getSession: vi.fn(),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
        resetPasswordForEmail: vi.fn(),
      },
      from: vi.fn(),
      rpc: vi.fn(),
    },
  };
});

// Mock TanStack router
const mockNavigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} data-testid="router-link" {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: "/admin" } }),
  createFileRoute: () => () => ({ component: () => null }),
}));

describe("ReadySphere Milestone 7.0.1 · Authentication & Tenant Authorization Consistency Audit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockReset();
    resetCampusSafetyState();
  });

  // Sample institutions
  const instDelhi: Institution = {
    id: "inst-delhi-001",
    name: "Delhi Public Safety College",
    institution_type: "college",
    country: "India",
    state_region: "Delhi",
    city: "New Delhi",
    verification_status: "verified",
  };

  const instMumbai: Institution = {
    id: "inst-mumbai-002",
    name: "Mumbai Institute of Technology",
    institution_type: "college",
    country: "India",
    state_region: "Maharashtra",
    city: "Mumbai",
    verification_status: "verified",
  };

  // =========================================================================
  // SCENARIO 1: Institution administrator with institution_admin membership can access their own admin workspace
  // =========================================================================
  it("Scenario 1: Institution administrator with institution_admin membership can access their own admin workspace", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const adminUser = {
      id: "admin-user-001",
      email: "principal@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Principal Sharma" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const adminMembership: InstitutionMembership = {
      id: "mem-delhi-admin",
      user_id: adminUser.id,
      institution_id: instDelhi.id,
      role: "institution_admin",
      status: "active",
      institution: instDelhi,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: adminUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: adminUser.id, full_name: "Principal Sharma", role: "teacher" }, // Note: profile.role is NOT admin
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: adminMembership.id,
              user_id: adminMembership.user_id,
              institution_id: adminMembership.institution_id,
              role: adminMembership.role,
              status: adminMembership.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestAdminRoute() {
      const { isInstitutionAdmin, activeInstitution } = useAuth();
      return (
        <RequireAuth requireInstitutionAdmin>
          <div data-testid="admin-panel">
            <span data-testid="active-inst">{activeInstitution.name}</span>
            <span data-testid="is-admin">{String(isInstitutionAdmin)}</span>
          </div>
        </RequireAuth>
      );
    }

    render(
      <AuthProvider>
        <TestAdminRoute />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("admin-panel")).toBeDefined();
      expect(screen.getByTestId("active-inst").textContent).toBe("Delhi Public Safety College");
      expect(screen.getByTestId("is-admin").textContent).toBe("true");
    });
  });

  // =========================================================================
  // SCENARIO 2: Institution administrator cannot access another institution's administration workspace
  // =========================================================================
  it("Scenario 2: Institution administrator cannot access another institution's administration workspace", async () => {
    // [MOCKED AUTHENTICATION TEST]
    // User is an institution_admin for Delhi College, but only a regular teacher (or non-admin) in Mumbai Institute
    const multiMemberUser = {
      id: "multi-user-002",
      email: "prof.patel@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Prof. Patel" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const delhiAdminMem: InstitutionMembership = {
      id: "mem-delhi-adm",
      user_id: multiMemberUser.id,
      institution_id: instDelhi.id,
      role: "institution_admin",
      status: "active",
      institution: instDelhi,
    };

    const mumbaiTeacherMem: InstitutionMembership = {
      id: "mem-mumbai-tch",
      user_id: multiMemberUser.id,
      institution_id: instMumbai.id,
      role: "teacher", // Not admin in Mumbai!
      status: "active",
      institution: instMumbai,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: multiMemberUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: multiMemberUser.id, full_name: "Prof. Patel", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: delhiAdminMem.id,
              user_id: delhiAdminMem.user_id,
              institution_id: delhiAdminMem.institution_id,
              role: delhiAdminMem.role,
              status: delhiAdminMem.status,
            },
            {
              id: mumbaiTeacherMem.id,
              user_id: mumbaiTeacherMem.user_id,
              institution_id: mumbaiTeacherMem.institution_id,
              role: mumbaiTeacherMem.role,
              status: mumbaiTeacherMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi, instMumbai], error: null }),
        } as any;
      }
      if (table === "campuses") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              {
                id: "campus-delhi-001",
                institution_id: instDelhi.id,
                name: "Delhi Public Safety College - Central Campus",
                address: "New Delhi",
              },
              {
                id: "campus-mumbai-002",
                institution_id: instMumbai.id,
                name: "Mumbai Institute of Technology - Main Campus",
                address: "Mumbai",
              },
            ],
            error: null,
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestCrossTenantAdminSwitch() {
      const { switchInstitution, activeInstitution, isInstitutionAdmin } = useAuth();
      return (
        <div>
          <span data-testid="current-inst">{activeInstitution.name}</span>
          <span data-testid="current-is-admin">{String(isInstitutionAdmin)}</span>
          <button data-testid="switch-to-mumbai" onClick={() => switchInstitution(instMumbai.id)}>
            Switch to Mumbai
          </button>
          <RequireAuth requireInstitutionAdmin>
            <div data-testid="admin-secret-console">Admin Secret Console</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestCrossTenantAdminSwitch />
      </AuthProvider>,
    );

    // Initial context: Delhi Public Safety College -> Allowed
    await waitFor(() => {
      expect(screen.getByTestId("current-inst").textContent).toBe("Delhi Public Safety College");
      expect(screen.getByTestId("current-is-admin").textContent).toBe("true");
      expect(screen.getByTestId("admin-secret-console")).toBeDefined();
    });

    // Switch context to Mumbai Institute where role is "teacher"
    await act(async () => {
      screen.getByTestId("switch-to-mumbai").click();
    });

    // In Mumbai context, user is NOT institution_admin; RequireAuth blocks access!
    await waitFor(() => {
      expect(screen.getByTestId("current-inst").textContent).toBe("Mumbai Institute of Technology");
      expect(screen.getByTestId("current-is-admin").textContent).toBe("false");
      expect(screen.queryByTestId("admin-secret-console")).toBeNull();
      expect(screen.getByText(/ACCESS DENIED · ROLE MISMATCH/i)).toBeDefined();
    });
  });

  // =========================================================================
  // SCENARIO 3: Institution administrator does not receive platform administrator privileges
  // =========================================================================
  it("Scenario 3: Institution administrator does not receive platform administrator privileges", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const instAdminUser = {
      id: "inst-admin-003",
      email: "registrar@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Registrar Delhi" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const delhiAdminMem: InstitutionMembership = {
      id: "mem-delhi-003",
      user_id: instAdminUser.id,
      institution_id: instDelhi.id,
      role: "institution_admin",
      status: "active",
      institution: instDelhi,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: instAdminUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: instAdminUser.id, full_name: "Registrar Delhi", role: "teacher" }, // profiles.role != admin
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: delhiAdminMem.id,
              user_id: delhiAdminMem.user_id,
              institution_id: delhiAdminMem.institution_id,
              role: delhiAdminMem.role,
              status: delhiAdminMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestPlatformAdminRoute() {
      const { isPlatformAdmin, isInstitutionAdmin } = useAuth();
      return (
        <div>
          <span data-testid="is-platform-admin">{String(isPlatformAdmin)}</span>
          <span data-testid="is-inst-admin">{String(isInstitutionAdmin)}</span>
          <RequireAuth requirePlatformAdmin>
            <div data-testid="platform-control-centre">Global Platform Control Centre</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestPlatformAdminRoute />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("is-platform-admin").textContent).toBe("false");
      expect(screen.getByTestId("is-inst-admin").textContent).toBe("true");
      // Access to platform admin route is blocked!
      expect(screen.queryByTestId("platform-control-centre")).toBeNull();
      expect(screen.getByText(/Platform Administrator Restricted/i)).toBeDefined();
    });
  });

  // =========================================================================
  // SCENARIO 4: Teacher cannot access institution administration functions
  // =========================================================================
  it("Scenario 4: Teacher cannot access institution administration functions", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const teacherUser = {
      id: "teacher-user-004",
      email: "faculty.physics@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Dr. Physics" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const teacherMem: InstitutionMembership = {
      id: "mem-teacher-004",
      user_id: teacherUser.id,
      institution_id: instDelhi.id,
      role: "teacher", // Teacher, NOT institution_admin
      status: "active",
      institution: instDelhi,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: teacherUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: teacherUser.id, full_name: "Dr. Physics", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: teacherMem.id,
              user_id: teacherMem.user_id,
              institution_id: teacherMem.institution_id,
              role: teacherMem.role,
              status: teacherMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestTeacherAdminAttempt() {
      const { isInstitutionAdmin, profile } = useAuth();
      return (
        <div>
          <span data-testid="profile-role">{profile?.role}</span>
          <span data-testid="is-inst-admin">{String(isInstitutionAdmin)}</span>
          <RequireAuth requireInstitutionAdmin>
            <div data-testid="admin-governance-hub">Admin Governance Hub</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestTeacherAdminAttempt />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("profile-role").textContent).toBe("teacher");
      expect(screen.getByTestId("is-inst-admin").textContent).toBe("false");
      expect(screen.queryByTestId("admin-governance-hub")).toBeNull();
      expect(screen.getByText(/Institution Administrator Restricted/i)).toBeDefined();
    });
  });

  // =========================================================================
  // SCENARIO 5: Student cannot access teacher or admin workspaces
  // =========================================================================
  it("Scenario 5: Student cannot access teacher or admin workspaces", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const studentUser = {
      id: "student-user-005",
      email: "student.anita@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Anita Roy" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const studentMem: InstitutionMembership = {
      id: "mem-student-005",
      user_id: studentUser.id,
      institution_id: instDelhi.id,
      role: "student",
      status: "active",
      institution: instDelhi,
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

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: studentUser.id, full_name: "Anita Roy", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: studentMem.id,
              user_id: studentMem.user_id,
              institution_id: studentMem.institution_id,
              role: studentMem.role,
              status: studentMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestStudentWorkspaces() {
      return (
        <div>
          <RequireAuth allowedRoles={["teacher", "admin"]}>
            <div data-testid="faculty-portal">Faculty Portal Content</div>
          </RequireAuth>
          <RequireAuth requireInstitutionAdmin>
            <div data-testid="admin-portal">Admin Portal Content</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestStudentWorkspaces />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId("faculty-portal")).toBeNull();
      expect(screen.queryByTestId("admin-portal")).toBeNull();
      expect(screen.getByText(/Teacher Workspace Restricted/i)).toBeDefined();
    });
  });

  // =========================================================================
  // SCENARIO 6: Suspended membership cannot authorize access
  // =========================================================================
  it("Scenario 6: Suspended membership cannot authorize access", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const suspendedUser = {
      id: "suspended-user-006",
      email: "suspended.student@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Suspended Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const suspendedMem: InstitutionMembership = {
      id: "mem-suspended-006",
      user_id: suspendedUser.id,
      institution_id: instDelhi.id,
      role: "student",
      status: "suspended", // Membership is suspended!
      institution: instDelhi,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: suspendedUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: suspendedUser.id, full_name: "Suspended Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: suspendedMem.id,
              user_id: suspendedMem.user_id,
              institution_id: suspendedMem.institution_id,
              role: suspendedMem.role,
              status: suspendedMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestSuspendedGuard() {
      const { isSuspended } = useAuth();
      return (
        <div>
          <span data-testid="is-suspended-flag">{String(isSuspended)}</span>
          <RequireAuth allowedRoles={["student"]}>
            <div data-testid="student-dashboard">Student Dashboard Protected Area</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestSuspendedGuard />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("is-suspended-flag").textContent).toBe("true");
      expect(screen.queryByTestId("student-dashboard")).toBeNull();
      expect(screen.getByText(/MEMBERSHIP SUSPENDED/i)).toBeDefined();
      expect(screen.getByText(/Institutional Access Inactive/i)).toBeDefined();
    });
  });

  // =========================================================================
  // SCENARIO 7: Missing register_institution() RPC produces a clear failure
  // =========================================================================
  it("Scenario 7: Missing register_institution() RPC produces a clear failure", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const userForReg = {
      id: "user-for-reg-007",
      email: "registrar@newacademy.org",
      app_metadata: {},
      user_metadata: { full_name: "Registrar New" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: userForReg as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation(
      () =>
        ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }) as any,
    );

    // Mock RPC returning error that procedure does not exist (PostgreSQL code 42883)
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: {
        message: "function register_institution() does not exist (code 42883)",
        details: "No function matches the given name and argument types.",
        hint: "You might need to add explicit type casts.",
        code: "42883",
      } as any,
    } as any);

    function TestRegisterRPCFailure() {
      const { user, registerInstitution } = useAuth();
      const [errorResult, setErrorResult] = React.useState<string | null>(null);

      const triggerRegister = async () => {
        const res = await registerInstitution({
          name: "National Academy of Disaster Resilience",
          type: "college",
          country: "India",
          state: "Gujarat",
          city: "Gandhinagar",
        });
        if (!res.success) {
          setErrorResult(res.error || "Unknown error");
        }
      };

      return (
        <div>
          <span data-testid="user-loaded">{user ? user.email : "loading"}</span>
          <button data-testid="reg-fail-btn" onClick={triggerRegister}>
            Register
          </button>
          {errorResult && <span data-testid="rpc-error-msg">{errorResult}</span>}
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestRegisterRPCFailure />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-loaded").textContent).toBe("registrar@newacademy.org");
    });

    await act(async () => {
      screen.getByTestId("reg-fail-btn").click();
    });

    await waitFor(() => {
      const msg = screen.getByTestId("rpc-error-msg").textContent;
      expect(msg).toContain("register_institution is not installed");
      expect(msg).toContain("20261102000001_multi_institution_architecture.sql");
    });
  });

  // =========================================================================
  // SCENARIO 8: Failed onboarding is not displayed as successful
  // =========================================================================
  it("Scenario 8: Failed onboarding is not displayed as successful", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const userForReg = {
      id: "user-for-reg-008",
      email: "admin@failed-school.edu",
      app_metadata: {},
      user_metadata: { full_name: "Failed Admin" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: userForReg as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation(
      () =>
        ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }) as any,
    );

    // Mock network failure or DB constraint failure
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: {
        message: "duplicate key value violates unique constraint institutions_name_key",
        details: "Key (name)=(Existing School) already exists.",
        code: "23505",
      } as any,
    } as any);

    function TestFailedOnboardingUI() {
      const { user, registerInstitution } = useAuth();
      const [isSuccess, setIsSuccess] = React.useState<boolean | null>(null);
      const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

      const handleFormSubmit = async () => {
        const res = await registerInstitution({
          name: "Existing School",
          type: "school",
          country: "India",
          state: "Delhi",
          city: "New Delhi",
        });
        if (res.success) {
          setIsSuccess(true);
        } else {
          setIsSuccess(false);
          setErrorMessage(res.error || "Registration error");
        }
      };

      return (
        <div>
          <span data-testid="user-loaded">{user ? user.email : "loading"}</span>
          <button data-testid="submit-duplicate-btn" onClick={handleFormSubmit}>
            Submit Registration
          </button>
          {isSuccess === true && (
            <div data-testid="success-banner">Registration Completed Successfully</div>
          )}
          {isSuccess === false && <div data-testid="error-banner">{errorMessage}</div>}
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestFailedOnboardingUI />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-loaded").textContent).toBe("admin@failed-school.edu");
    });

    await act(async () => {
      screen.getByTestId("submit-duplicate-btn").click();
    });

    await waitFor(() => {
      expect(screen.queryByTestId("success-banner")).toBeNull();
      expect(screen.getByTestId("error-banner")).toBeDefined();
      expect(screen.getByTestId("error-banner").textContent).toContain("duplicate key value");
    });
  });

  // =========================================================================
  // SCENARIO 9: Invalid institution switching is rejected
  // =========================================================================
  it("Scenario 9: Invalid institution switching is rejected", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const singleInstUser = {
      id: "single-inst-user-009",
      email: "student.ravi@delhicollege.edu",
      app_metadata: {},
      user_metadata: { full_name: "Ravi Kumar" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const delhiMem: InstitutionMembership = {
      id: "mem-delhi-009",
      user_id: singleInstUser.id,
      institution_id: instDelhi.id,
      role: "student",
      status: "active",
      institution: instDelhi,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: singleInstUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: singleInstUser.id, full_name: "Ravi Kumar", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: delhiMem.id,
              user_id: delhiMem.user_id,
              institution_id: delhiMem.institution_id,
              role: delhiMem.role,
              status: delhiMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestInvalidSwitch() {
      const { switchInstitution, activeInstitution } = useAuth();
      const [switchStatus, setSwitchStatus] = React.useState<string>("idle");

      const attemptInvalidSwitch = async () => {
        const ok = await switchInstitution("arbitrary-unjoined-inst-id");
        setSwitchStatus(ok ? "switched" : "rejected");
      };

      return (
        <div>
          <span data-testid="inst-current">{activeInstitution.name}</span>
          <span data-testid="switch-status">{switchStatus}</span>
          <button data-testid="btn-invalid-switch" onClick={attemptInvalidSwitch}>
            Switch Invalid
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestInvalidSwitch />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("inst-current").textContent).toBe("Delhi Public Safety College");
    });

    await act(async () => {
      screen.getByTestId("btn-invalid-switch").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("switch-status").textContent).toBe("rejected");
      // Institution context MUST NOT change to unauthorized ID!
      expect(screen.getByTestId("inst-current").textContent).toBe("Delhi Public Safety College");
    });
  });

  // =========================================================================
  // SCENARIO 10: Context switching clears previous tenant data
  // =========================================================================
  it("Scenario 10: Context switching clears previous tenant data", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const multiMemberUser = {
      id: "multi-member-010",
      email: "safety.officer@multicampus.edu",
      app_metadata: {},
      user_metadata: { full_name: "Safety Officer" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const delhiMem: InstitutionMembership = {
      id: "mem-delhi-010",
      user_id: multiMemberUser.id,
      institution_id: instDelhi.id,
      role: "teacher",
      status: "active",
      institution: instDelhi,
    };

    const mumbaiMem: InstitutionMembership = {
      id: "mem-mumbai-010",
      user_id: multiMemberUser.id,
      institution_id: instMumbai.id,
      role: "teacher",
      status: "active",
      institution: instMumbai,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: multiMemberUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: multiMemberUser.id, full_name: "Safety Officer", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: delhiMem.id,
              user_id: delhiMem.user_id,
              institution_id: delhiMem.institution_id,
              role: delhiMem.role,
              status: delhiMem.status,
            },
            {
              id: mumbaiMem.id,
              user_id: mumbaiMem.user_id,
              institution_id: mumbaiMem.institution_id,
              role: mumbaiMem.role,
              status: mumbaiMem.status,
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(memData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(memData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instDelhi, instMumbai], error: null }),
        } as any;
      }
      if (table === "campuses") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              {
                id: "campus-delhi-001",
                institution_id: instDelhi.id,
                name: "Delhi Public Safety College - Central Campus",
                address: "New Delhi",
              },
              {
                id: "campus-mumbai-002",
                institution_id: instMumbai.id,
                name: "Mumbai Institute of Technology - Main Campus",
                address: "Mumbai",
              },
            ],
            error: null,
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestDataClearingComponent() {
      const { switchInstitution, activeInstitution, activeCampus } = useAuth();
      const { drillActive, setDrillActive, fire, setFireTelemetry } = useCampusSafety();

      return (
        <div>
          <span data-testid="inst-name">{activeInstitution.name}</span>
          <span data-testid="campus-name">{activeCampus.name}</span>
          <span data-testid="drill-status">{String(drillActive)}</span>
          <span data-testid="smoke-ppm">{fire.smokePpm}</span>

          <button
            data-testid="trigger-drill-btn"
            onClick={() => {
              setDrillActive(true);
              setFireTelemetry({ smokePpm: 350 });
            }}
          >
            Trigger Tenant Drill
          </button>

          <button data-testid="switch-tenant-btn" onClick={() => switchInstitution(instMumbai.id)}>
            Switch to Mumbai
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestDataClearingComponent />
      </AuthProvider>,
    );

    // Initial tenant: Delhi
    await waitFor(() => {
      expect(screen.getByTestId("inst-name").textContent).toBe("Delhi Public Safety College");
      expect(screen.getByTestId("campus-name").textContent).toContain(
        "Delhi Public Safety College",
      );
    });

    // Trigger local drill on Delhi campus
    await act(async () => {
      screen.getByTestId("trigger-drill-btn").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("drill-status").textContent).toBe("true");
      expect(screen.getByTestId("smoke-ppm").textContent).toBe("350");
    });

    // Now switch institution context to Mumbai
    await act(async () => {
      screen.getByTestId("switch-tenant-btn").click();
    });

    // Verify context updated AND previous tenant alarm/drill data cleared!
    await waitFor(() => {
      expect(screen.getByTestId("inst-name").textContent).toBe("Mumbai Institute of Technology");
      expect(screen.getByTestId("campus-name").textContent).toContain(
        "Mumbai Institute of Technology",
      );
      expect(screen.getByTestId("drill-status").textContent).toBe("false");
      expect(screen.getByTestId("smoke-ppm").textContent).toBe("35"); // Back to nominal baseline
    });
  });

  // =========================================================================
  // SCENARIO 11: Authenticated unassigned users do not inherit the Alliance demo tenant
  // =========================================================================
  it("Scenario 11: Authenticated unassigned users do not inherit the Alliance demo tenant", async () => {
    // [MOCKED AUTHENTICATION TEST]
    // A newly registered student who has authenticated credentials but no institutional memberships
    const unassignedUser = {
      id: "unassigned-user-011",
      email: "new.student@independent.edu",
      app_metadata: {},
      user_metadata: { full_name: "Independent Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: unassignedUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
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
            data: { id: unassignedUser.id, full_name: "Independent Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        // Empty memberships array
        const emptyData = { data: [], error: null };
        const queryPromise = Promise.resolve(emptyData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(emptyData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestUnassignedTenantDisplay() {
      const { activeInstitution, activeCampus, hasActiveMembership, isGuestDemo } = useAuth();
      return (
        <div>
          <span data-testid="inst-id">{activeInstitution.id}</span>
          <span data-testid="inst-name">{activeInstitution.name}</span>
          <span data-testid="campus-name">{activeCampus.name}</span>
          <span data-testid="has-membership">{String(hasActiveMembership)}</span>
          <span data-testid="is-guest-demo">{String(isGuestDemo)}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestUnassignedTenantDisplay />
      </AuthProvider>,
    );

    await waitFor(() => {
      // Must NOT be Alliance demo institution ID
      expect(screen.getByTestId("inst-id").textContent).not.toBe(ALLIANCE_DEMO_INSTITUTION_ID);
      expect(screen.getByTestId("inst-id").textContent).toBe(UNASSIGNED_INSTITUTION_ID);
      expect(screen.getByTestId("inst-name").textContent).toBe("No Institutional Affiliation");
      expect(screen.getByTestId("campus-name").textContent).toBe("Unassigned Campus");
      expect(screen.getByTestId("has-membership").textContent).toBe("false");
      expect(screen.getByTestId("is-guest-demo").textContent).toBe("false");
    });
  });

  // =========================================================================
  // SCENARIO 12: Guest demo mode remains visibly separate from authenticated mode
  // =========================================================================
  it("Scenario 12: Guest demo mode remains visibly separate from authenticated mode", async () => {
    // [MOCKED AUTHENTICATION TEST]
    // Unauthenticated visitor browsing in offline demonstration mode
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });

    function TestGuestDemoDisplay() {
      const { user, isGuestDemo, activeInstitution, activeCampus } = useAuth();
      return (
        <div>
          <span data-testid="user-state">{user ? "authenticated" : "guest"}</span>
          <span data-testid="guest-demo-mode">{String(isGuestDemo)}</span>
          <span data-testid="demo-institution-id">{activeInstitution.id}</span>
          <span data-testid="demo-institution-name">{activeInstitution.name}</span>
          <span data-testid="demo-campus-name">{activeCampus.name}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestGuestDemoDisplay />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-state").textContent).toBe("guest");
      expect(screen.getByTestId("guest-demo-mode").textContent).toBe("true");
      // Guest demo correctly defaults to Alliance University demonstration tenant
      expect(screen.getByTestId("demo-institution-id").textContent).toBe(
        ALLIANCE_DEMO_INSTITUTION_ID,
      );
      expect(screen.getByTestId("demo-institution-name").textContent).toBe("Alliance University");
      expect(screen.getByTestId("demo-campus-name").textContent).toBe("Central Campus");
    });
  });
});
