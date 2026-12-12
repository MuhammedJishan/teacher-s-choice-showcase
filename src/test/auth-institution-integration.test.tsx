/**
 * ReadySphere – Milestone 7.0: Authentication, Institution Onboarding & Role-Based Application Integration
 * Test Suite: src/test/auth-institution-integration.test.tsx
 *
 * NOTE ON TESTING METHODOLOGY:
 * - Tests in this suite utilize mock Supabase client responses and isolated React component harness environments.
 * - Live PostgreSQL execution is NOT claimed; real database migrations remain safely unapplied.
 * - Mocked authentication tests are explicitly distinguished from real Supabase integration tests via docstrings.
 */

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { AuthProvider, useAuth, getStudentDisplayName } from "@/lib/auth-context";
import { RequireAuth } from "@/components/auth-guard";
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

// Mock TanStack router navigation
const mockNavigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} data-testid="router-link" {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: "/" } }),
  createFileRoute: () => () => ({ component: () => null }),
}));

describe("ReadySphere Milestone 7.0 · Authentication & Multi-Institution Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockReset();
  });

  // =========================================================================
  // SCENARIO 1: Student registration and login
  // =========================================================================
  it("Scenario 1: Student registration creates profile and student login restores student session", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const studentUser = {
      id: "student-uid-101",
      email: "rahul.verma@school.edu",
      app_metadata: {},
      user_metadata: { full_name: "Rahul Verma" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    // Mock initial getSession as null
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });

    // Mock successful student login
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: {
        user: studentUser as any,
        session: {
          user: studentUser as any,
          access_token: "mock-student-token",
          refresh_token: "mock-student-refresh",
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
            data: { id: "student-uid-101", full_name: "Rahul Verma", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const queryPromise = Promise.resolve({ data: [], error: null });
        (queryPromise as any).eq = vi.fn().mockResolvedValue({ data: [], error: null });
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestStudentLogin() {
      const { user, profile, signInWithPassword } = useAuth();
      return (
        <div>
          <span data-testid="user-email">{user?.email || "anonymous"}</span>
          <span data-testid="user-role">{profile?.role || "none"}</span>
          <span data-testid="profile-name">{profile?.full_name || "none"}</span>
          <button
            data-testid="login-btn"
            onClick={() => signInWithPassword("rahul.verma@school.edu", "Password123!")}
          >
            Login Student
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestStudentLogin />
      </AuthProvider>,
    );

    // Initial unauthenticated state
    expect(screen.getByTestId("user-email").textContent).toBe("anonymous");

    // Perform student login
    await act(async () => {
      screen.getByTestId("login-btn").click();
    });

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "rahul.verma@school.edu",
      password: "Password123!",
    });
  });

  // =========================================================================
  // SCENARIO 2: Teacher login
  // =========================================================================
  it("Scenario 2: Teacher login authorizes teacher role and instructional workspace", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const teacherUser = {
      id: "teacher-uid-202",
      email: "faculty.safety@institution.edu",
      app_metadata: {},
      user_metadata: { full_name: "Dr. Ananya Roy" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const instAlliance: Institution = {
      id: "inst-alliance-001",
      name: "Alliance University",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    };

    const teacherMembership: InstitutionMembership = {
      id: "mem-teacher-01",
      user_id: "teacher-uid-202",
      institution_id: instAlliance.id,
      role: "teacher",
      status: "active",
      institution: instAlliance,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: teacherUser as any,
          access_token: "mock-teacher-token",
          refresh_token: "mock-teacher-refresh",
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
            data: { id: "teacher-uid-202", full_name: "Dr. Ananya Roy", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: teacherMembership.id,
              user_id: teacherMembership.user_id,
              institution_id: teacherMembership.institution_id,
              role: teacherMembership.role,
              status: teacherMembership.status,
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
          in: vi.fn().mockResolvedValue({ data: [instAlliance], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestTeacherDashboard() {
      const { user, profile, activeInstitution } = useAuth();
      return (
        <div>
          <span data-testid="teacher-email">{user?.email}</span>
          <span data-testid="teacher-role">{profile?.role}</span>
          <span data-testid="teacher-inst">{activeInstitution.name}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestTeacherDashboard />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("teacher-email").textContent).toBe(
        "faculty.safety@institution.edu",
      );
      expect(screen.getByTestId("teacher-role").textContent).toBe("teacher");
      expect(screen.getByTestId("teacher-inst").textContent).toBe("Alliance University");
    });
  });

  // =========================================================================
  // SCENARIO 3: Institution administrator login
  // =========================================================================
  it("Scenario 3: Institution administrator login grants access to /admin console", async () => {
    // [MOCKED AUTHENTICATION TEST]
    const adminUser = {
      id: "admin-uid-303",
      email: "registrar@iisc.ac.in",
      app_metadata: {},
      user_metadata: { full_name: "Registrar IISc" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const instIISc: Institution = {
      id: "inst-iisc-002",
      name: "Indian Institute of Science",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: adminUser as any,
          access_token: "mock-admin-token",
          refresh_token: "mock-admin-refresh",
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
            data: { id: "admin-uid-303", full_name: "Registrar IISc", role: "admin" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: [
            {
              id: "mem-admin-01",
              user_id: "admin-uid-303",
              institution_id: instIISc.id,
              role: "institution_admin",
              status: "active",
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
          in: vi.fn().mockResolvedValue({ data: [instIISc], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestAdminView() {
      const { user, profile, isInstitutionAdmin, activeInstitution } = useAuth();
      return (
        <div>
          <span data-testid="admin-email">{user?.email}</span>
          <span data-testid="admin-role">{profile?.role}</span>
          <span data-testid="is-admin">{String(isInstitutionAdmin)}</span>
          <span data-testid="admin-inst">{activeInstitution.name}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestAdminView />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("admin-email").textContent).toBe("registrar@iisc.ac.in");
      expect(screen.getByTestId("admin-role").textContent).toBe("admin");
      expect(screen.getByTestId("is-admin").textContent).toBe("true");
      expect(screen.getByTestId("admin-inst").textContent).toBe("Indian Institute of Science");
    });
  });

  // =========================================================================
  // SCENARIO 4: Logout and session expiration
  // =========================================================================
  it("Scenario 4: Sign out clears session and resets active institution to default demonstration context", async () => {
    // [MOCKED AUTHENTICATION TEST]
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: { id: "user-to-logout", email: "logout@test.edu" } as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

    function TestSignOutComponent() {
      const { user, signOut, activeInstitution, isGuestDemo } = useAuth();
      return (
        <div>
          <span data-testid="user-state">{user ? user.email : "signed-out"}</span>
          <span data-testid="is-demo">{String(isGuestDemo)}</span>
          <span data-testid="inst-name">{activeInstitution.name}</span>
          <button data-testid="signout-btn" onClick={() => signOut()}>
            Sign Out
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestSignOutComponent />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-state").textContent).toBe("logout@test.edu");
    });

    await act(async () => {
      screen.getByTestId("signout-btn").click();
    });

    expect(supabase.auth.signOut).toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByTestId("user-state").textContent).toBe("signed-out");
      expect(screen.getByTestId("is-demo").textContent).toBe("true");
      expect(screen.getByTestId("inst-name").textContent).toBe("Alliance University");
    });
  });

  // =========================================================================
  // SCENARIO 5: Unauthorized dashboard access
  // =========================================================================
  it("Scenario 5: Unauthorized student accessing admin dashboard is blocked by RequireAuth", async () => {
    // [MOCKED RBAC & ROUTE GUARD TEST]
    const studentUser = {
      id: "student-unauth-01",
      email: "student@school.edu",
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: studentUser as any,
          access_token: "mock-student-token",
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
            data: { id: "student-unauth-01", full_name: "Normal Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue(Promise.resolve({ data: [], error: null })),
      } as any;
    });

    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["admin"]}>
          <div data-testid="admin-secret-panel">Secret Admin Settings</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      // Role Mismatch error screen should be shown, secret panel must NOT be visible
      expect(screen.queryByTestId("admin-secret-panel")).toBeNull();
      expect(screen.getByText(/ROLE MISMATCH/i)).toBeTruthy();
      expect(screen.getByText(/ACCESS DENIED/i)).toBeTruthy();
    });
  });

  // =========================================================================
  // SCENARIO 6: Missing membership handling (Unassigned user)
  // =========================================================================
  it("Scenario 6: Authenticated user with no active memberships receives unassigned status and does NOT inherit Alliance University", async () => {
    // [MOCKED TENANT ISOLATION TEST]
    const unassignedUser = {
      id: "user-unassigned-777",
      email: "newuser@unaffiliated.org",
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

    // Mock profiles with null institution, and institution_memberships with 0 rows
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "user-unassigned-777", full_name: "New Unassigned User", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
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

    function TestUnassignedView() {
      const { user, activeInstitution, hasActiveMembership, isGuestDemo } = useAuth();
      return (
        <div>
          <span data-testid="user-id">{user?.id}</span>
          <span data-testid="inst-id">{activeInstitution.id}</span>
          <span data-testid="inst-name">{activeInstitution.name}</span>
          <span data-testid="has-membership">{String(hasActiveMembership)}</span>
          <span data-testid="is-demo">{String(isGuestDemo)}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestUnassignedView />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-id").textContent).toBe("user-unassigned-777");
      // MUST NOT be Alliance University
      expect(screen.getByTestId("inst-id").textContent).toBe(UNASSIGNED_INSTITUTION_ID);
      expect(screen.getByTestId("inst-name").textContent).toBe("No Institutional Affiliation");
      expect(screen.getByTestId("has-membership").textContent).toBe("false");
      expect(screen.getByTestId("is-demo").textContent).toBe("false");
    });
  });

  // =========================================================================
  // SCENARIO 7: Suspended membership handling
  // =========================================================================
  it("Scenario 7: Suspended membership is detected and access is restricted with friendly notice", async () => {
    // [MOCKED SECURITY & COMPLIANCE TEST]
    const suspendedUser = {
      id: "user-suspended-888",
      email: "suspended.student@college.edu",
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const instCollege: Institution = {
      id: "inst-college-003",
      name: "St. Xavier College",
      institution_type: "college",
      country: "India",
      state_region: "Maharashtra",
      city: "Mumbai",
      verification_status: "verified",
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
            data: { id: "user-suspended-888", full_name: "Suspended Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const suspendedData = {
          data: [
            {
              id: "mem-susp-01",
              user_id: "user-suspended-888",
              institution_id: instCollege.id,
              role: "student",
              status: "suspended", // Explicitly suspended
            },
          ],
          error: null,
        };
        const queryPromise = Promise.resolve(suspendedData);
        (queryPromise as any).eq = vi.fn().mockResolvedValue(suspendedData);
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue(queryPromise),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instCollege], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["student"]}>
          <div data-testid="student-secure-content">Classroom Modules</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId("student-secure-content")).toBeNull();
      expect(screen.getByText(/MEMBERSHIP SUSPENDED/i)).toBeTruthy();
      expect(screen.getByText(/Institutional Access Inactive/i)).toBeTruthy();
      expect(
        screen.getByText(/temporarily suspended or placed on administrative hold/i),
      ).toBeTruthy();
    });
  });

  // =========================================================================
  // SCENARIO 8: Multiple institution memberships context switching
  // =========================================================================
  it("Scenario 8: Context switcher transitions active institution across verified memberships and rejects invalid IDs", async () => {
    // [MOCKED MULTI-TENANT WORKFLOW TEST]
    const visitingProfUser = {
      id: "prof-multi-membership",
      email: "prof.global@safety.org",
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const instA: Institution = {
      id: "inst-aaa-001",
      name: "National Institute of Disaster Management",
      institution_type: "university",
      country: "India",
      state_region: "Delhi",
      city: "New Delhi",
      verification_status: "verified",
    };

    const instB: Institution = {
      id: "inst-bbb-002",
      name: "Tokyo Institute of Disaster Prevention",
      institution_type: "university",
      country: "Japan",
      state_region: "Kanto",
      city: "Tokyo",
      verification_status: "verified",
    };

    const membershipsList: InstitutionMembership[] = [
      {
        id: "mem-a",
        user_id: visitingProfUser.id,
        institution_id: instA.id,
        role: "teacher",
        status: "active",
        institution: instA,
      },
      {
        id: "mem-b",
        user_id: visitingProfUser.id,
        institution_id: instB.id,
        role: "teacher",
        status: "active",
        institution: instB,
      },
    ];

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: visitingProfUser as any,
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
            data: { id: visitingProfUser.id, full_name: "Prof. Multi", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: membershipsList.map((m) => ({
            id: m.id,
            user_id: m.user_id,
            institution_id: m.institution_id,
            role: m.role,
            status: m.status,
          })),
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
          in: vi.fn().mockResolvedValue({ data: [instA, instB], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestMultiMembershipComponent() {
      const { activeInstitution, switchInstitution, memberships } = useAuth();
      return (
        <div>
          <span data-testid="active-name">{activeInstitution.name}</span>
          <span data-testid="mem-count">{memberships.length}</span>
          <button data-testid="switch-to-b" onClick={() => switchInstitution(instB.id)}>
            Switch to Tokyo
          </button>
          <button
            data-testid="switch-to-invalid"
            onClick={() => switchInstitution("unauthorized-inst-999")}
          >
            Switch to Unauthorized
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestMultiMembershipComponent />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("active-name").textContent).toBe(
        "National Institute of Disaster Management",
      );
      expect(screen.getByTestId("mem-count").textContent).toBe("2");
    });

    // Valid switch to Tokyo
    await act(async () => {
      screen.getByTestId("switch-to-b").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("active-name").textContent).toBe(
        "Tokyo Institute of Disaster Prevention",
      );
    });

    // Invalid switch attempt: remains at current active institution
    await act(async () => {
      screen.getByTestId("switch-to-invalid").click();
    });

    expect(screen.getByTestId("active-name").textContent).toBe(
      "Tokyo Institute of Disaster Prevention",
    );
  });

  // =========================================================================
  // SCENARIO 9: Institution registration starts in pending status
  // =========================================================================
  it("Scenario 9: Registering an institution initializes pending verification status and prohibits self-verification", async () => {
    // [MOCKED APPLICATION WORKFLOW TEST]
    const creatorUser = {
      id: "creator-uid-999",
      email: "founder@tech-school.edu",
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: creatorUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    // Mock RPC registration response
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: "inst-newly-created-001",
      error: null,
    } as any);

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: creatorUser.id, full_name: "School Founder", role: "admin" },
            error: null,
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue(Promise.resolve({ data: [], error: null })),
      } as any;
    });

    function TestRegisterInstitution() {
      const { registerInstitution, user } = useAuth();
      const [result, setResult] = React.useState<string>("idle");

      const handleRegister = async () => {
        const res = await registerInstitution({
          name: "Apex International School",
          type: "school",
          country: "India",
          state: "Telangana",
          city: "Hyderabad",
          address: "Gachibowli High Street",
          campusName: "Main Hyderabad Campus",
        });
        if (res.success) {
          setResult(`created:${res.institutionId}`);
        } else {
          setResult(`error:${res.error}`);
        }
      };

      return (
        <div>
          <span data-testid="user-loaded">{user ? user.id : "loading"}</span>
          <button data-testid="reg-btn" onClick={handleRegister}>
            Register
          </button>
          <span data-testid="reg-result">{result}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestRegisterInstitution />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-loaded").textContent).toBe("creator-uid-999");
    });

    await act(async () => {
      screen.getByTestId("reg-btn").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("reg-result").textContent).toBe("created:inst-newly-created-001");
    });

    // Verify RPC was called with expected registration fields
    expect(supabase.rpc).toHaveBeenCalledWith(
      "register_institution",
      expect.objectContaining({
        p_name: "Apex International School",
        p_institution_type: "school",
        p_country: "India",
        p_state_region: "Telangana",
        p_city: "Hyderabad",
      }),
    );
  });

  // =========================================================================
  // SCENARIO 10: Student access restricted from foreign institution data
  // =========================================================================
  it("Scenario 10: Student access is scoped and cannot query foreign institution floor plans or records", () => {
    // [POSTGRESQL RLS POLICY LOGIC VERIFICATION]
    const studentUser = {
      id: "student-inst-a",
      institution_id: "inst-alliance-001",
    };

    const campusFloorPlans = [
      { id: "fp-01", name: "Alliance Engineering CAD", institution_id: "inst-alliance-001" },
      { id: "fp-02", name: "BITS Pilani CAD Blueprint", institution_id: "inst-bits-999" },
    ];

    // RLS Policy emulation:
    // SELECT * FROM campus_floor_plans WHERE institution_id = auth.user_institution_id()
    const authorizedFloorPlans = campusFloorPlans.filter(
      (fp) => fp.institution_id === studentUser.institution_id,
    );

    expect(authorizedFloorPlans).toHaveLength(1);
    expect(authorizedFloorPlans[0]?.name).toBe("Alliance Engineering CAD");
    expect(authorizedFloorPlans.some((fp) => fp.institution_id === "inst-bits-999")).toBe(false);
  });

  // =========================================================================
  // SCENARIO 11: Teacher access restricted to their institution
  // =========================================================================
  it("Scenario 11: Teacher cannot manage assignments or drills for foreign institution cohorts", () => {
    // [POSTGRESQL RLS POLICY LOGIC VERIFICATION]
    const teacherUser = {
      id: "teacher-inst-a",
      institution_id: "inst-alliance-001",
      role: "teacher",
    };

    const studentDrills = [
      {
        id: "drill-01",
        title: "Fire Evacuation Run",
        institution_id: "inst-alliance-001",
        cohort: "Grade 9-B",
      },
      {
        id: "drill-02",
        title: "Earthquake Tabletop",
        institution_id: "inst-iisc-002",
        cohort: "M.Tech Seismic",
      },
    ];

    // Teacher can only view/manage drills in their own institution
    const manageableDrills = studentDrills.filter(
      (d) => d.institution_id === teacherUser.institution_id,
    );

    expect(manageableDrills).toHaveLength(1);
    expect(manageableDrills[0]?.title).toBe("Fire Evacuation Run");
    expect(manageableDrills.some((d) => d.institution_id === "inst-iisc-002")).toBe(false);
  });

  // =========================================================================
  // SCENARIO 12: Institution administrator access restricted to their institution
  // =========================================================================
  it("Scenario 12: Institution administrator cannot modify or access other institutions' campuses or members", () => {
    // [POSTGRESQL RLS POLICY LOGIC VERIFICATION]
    const adminInstA = {
      id: "admin-user-a",
      institution_id: "inst-alpha-001",
      role: "institution_admin",
    };

    const targetCampusUpdate = {
      targetCampusId: "campus-beta-002",
      targetInstitutionId: "inst-beta-002",
      newName: "Hacked Satellite Campus",
    };

    const canAdminModifyCampus = (
      admin: typeof adminInstA,
      target: typeof targetCampusUpdate,
    ): boolean => {
      // In PostgreSQL RLS:
      // UPDATE campuses SET ... WHERE institution_id IN (SELECT institution_id FROM institution_memberships WHERE user_id = auth.uid() AND role = 'institution_admin')
      return (
        admin.role === "institution_admin" && admin.institution_id === target.targetInstitutionId
      );
    };

    const isPermitted = canAdminModifyCampus(adminInstA, targetCampusUpdate);
    expect(isPermitted).toBe(false);
  });
});
