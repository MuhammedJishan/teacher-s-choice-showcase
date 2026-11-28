import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { AuthProvider, useAuth, sanitizeRedirectPath } from "@/lib/auth-context";
import { RequireAuth } from "@/components/auth-guard";
import {
  supabase,
  UNASSIGNED_CAMPUS_ID,
  UNASSIGNED_INSTITUTION_ID,
  type Campus,
  type Institution,
} from "@/lib/supabase";
import { Route as OnboardingRoute } from "@/routes/onboarding";
import { Route as LoginRoute } from "@/routes/login";
import { Route as TeacherAssignmentsRoute } from "@/routes/teacher.assignments";

vi.mock("sonner", () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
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
        resetPasswordForEmail: vi.fn(),
      },
      from: vi.fn(),
      rpc: vi.fn(),
    },
  };
});

const mockNavigate = vi.fn();
let mockLoginSearch: { redirect?: string | undefined } = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search, ...props }: any) => {
    const query =
      search && typeof search === "object" && search.redirect
        ? `?redirect=${encodeURIComponent(String(search.redirect))}`
        : "";
    return (
      <a
        href={`${to}${query}`}
        data-to={to}
        data-search={JSON.stringify(search ?? null)}
        {...props}
      >
        {children}
      </a>
    );
  },
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: "/admin" } }),
  createFileRoute: () => (options: any) => ({
    options,
    useSearch: () => mockLoginSearch,
  }),
}));

describe("ReadySphere Pre-Deployment Onboarding & Multi-Institution Integration Fixes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockReset();
    mockLoginSearch = {};
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });

  // -------------------------------------------------------------------------
  // 1. Assignment creation guard for UNASSIGNED_INSTITUTION_ID
  // -------------------------------------------------------------------------
  it("1A: prevents assignment creation for UNASSIGNED_INSTITUTION_ID without falling back to legacy single-tenant table", async () => {
    const unassignedTeacher = {
      id: "teacher-unassigned-01",
      email: "unassigned.teacher@school.edu",
      user_metadata: { full_name: "Unassigned Teacher" },
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: unassignedTeacher as any } as any },
      error: null,
    });

    const assignmentInsertMock = vi.fn();

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: unassignedTeacher.id, full_name: "Unassigned Teacher", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = { data: [], error: null };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      if (table === "assignments") {
        return {
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
          insert: assignmentInsertMock,
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    const AssignmentsPage = TeacherAssignmentsRoute.options.component!;
    render(
      <AuthProvider>
        <AssignmentsPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/no active institutional assignment/i)).toBeDefined();
    });

    fireEvent.change(screen.getByLabelText(/Assignment Title/i), {
      target: { value: "Blocked Drill" },
    });
    fireEvent.change(screen.getByLabelText(/Due Date/i), {
      target: { value: "2026-11-20" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Issue Assignment/i }));
    });

    expect(assignmentInsertMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("no assigned institution");
    expect(screen.queryByText("Blocked Drill")).toBeNull();
  });

  it("1B: never strips institution_id on assignments insert failure to fall back to legacy single-tenant table", async () => {
    const instVerified: Institution = {
      id: "inst-verified-001",
      name: "Verified Tech",
      institution_type: "college",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    };

    const assignedTeacher = {
      id: "teacher-assigned-01",
      email: "assigned.teacher@tech.edu",
      user_metadata: { full_name: "Assigned Teacher" },
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: assignedTeacher as any } as any },
      error: null,
    });

    const insertSpy = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'column "institution_id" of relation "assignments" does not exist' },
        }),
      }),
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: assignedTeacher.id, full_name: "Assigned Teacher", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = {
          data: [
            {
              id: "mem-1",
              user_id: assignedTeacher.id,
              institution_id: instVerified.id,
              campus_id: "campus-real-01",
              role: "teacher",
              status: "active",
            },
          ],
          error: null,
        };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instVerified], error: null }),
        } as any;
      }
      if (table === "campuses") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [{ id: "campus-real-01", institution_id: instVerified.id, name: "South Block" }],
            error: null,
          }),
        } as any;
      }
      if (table === "assignments") {
        return {
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
          insert: insertSpy,
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    const AssignmentsPage = TeacherAssignmentsRoute.options.component!;
    render(
      <AuthProvider>
        <AssignmentsPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Verified Tech")).toBeDefined();
    });

    fireEvent.change(screen.getByLabelText(/Assignment Title/i), {
      target: { value: "Scoped Drill" },
    });
    fireEvent.change(screen.getByLabelText(/Due Date/i), {
      target: { value: "2026-11-22" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Issue Assignment/i }));
    });

    // Only one insert attempt with institution_id intact; NO second stripped retry
    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        institution_id: instVerified.id,
      }),
    );
    expect(screen.getByRole("alert").textContent).toContain("multi-institution database migration");
  });

  // -------------------------------------------------------------------------
  // 2. Real campus context resolution (no fabricated campus-${id.slice(0,8)})
  // -------------------------------------------------------------------------
  it("2: fetches actual campus records from campuses table without inventing synthetic IDs or unrelated campuses", async () => {
    const instA: Institution = {
      id: "11111111-2222-3333-4444-555555555555",
      name: "Alpha Engineering College",
      institution_type: "college",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    };
    const instB: Institution = {
      id: "99999999-8888-7777-6666-555555555555",
      name: "Beta Medical Institute",
      institution_type: "college",
      country: "India",
      state_region: "Kerala",
      city: "Kochi",
      verification_status: "verified",
    };

    const realCampusA: Campus = {
      id: "aaaaaaaa-0000-0000-0000-000000000001",
      institution_id: instA.id,
      name: "Yelahanka North Campus",
      address: "Bengaluru North",
    };

    const testUser = { id: "user-campus-01", email: "faculty@alpha.edu" };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: testUser as any } as any },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: testUser.id, full_name: "Campus User", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = {
          data: [
            {
              id: "m-a",
              user_id: testUser.id,
              institution_id: instA.id,
              campus_id: realCampusA.id,
              role: "teacher",
              status: "active",
            },
            {
              id: "m-b",
              user_id: testUser.id,
              institution_id: instB.id,
              campus_id: "missing-or-archived-campus",
              role: "teacher",
              status: "active",
            },
          ],
          error: null,
        };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [instA, instB], error: null }),
        } as any;
      }
      if (table === "campuses") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              realCampusA,
              // Belongs to instB with matching ID omitted; plus archived campus that must be ignored
              {
                id: "missing-or-archived-campus",
                institution_id: instB.id,
                name: "Archived Campus",
                archived_at: "2026-10-01T00:00:00Z",
              },
            ],
            error: null,
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function CampusProbe() {
      const { activeInstitution, activeCampus, switchInstitution } = useAuth();
      return (
        <div>
          <span data-testid="inst-id">{activeInstitution.id}</span>
          <span data-testid="campus-id">{activeCampus.id}</span>
          <span data-testid="campus-name">{activeCampus.name}</span>
          <button data-testid="switch-b" onClick={() => switchInstitution(instB.id)}>
            Switch B
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <CampusProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("campus-id").textContent).toBe(realCampusA.id);
      expect(screen.getByTestId("campus-name").textContent).toBe("Yelahanka North Campus");
      expect(screen.getByTestId("campus-id").textContent).not.toMatch(/^campus-11111111/);
    });

    // Switch to instB whose campus is archived/missing -> must NOT invent campus-99999999 or assign Alpha's campus
    await act(async () => {
      screen.getByTestId("switch-b").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("inst-id").textContent).toBe(instB.id);
      expect(screen.getByTestId("campus-id").textContent).toBe(UNASSIGNED_CAMPUS_ID);
      expect(screen.getByTestId("campus-id").textContent).not.toMatch(/^campus-99999999/);
    });
  });

  // -------------------------------------------------------------------------
  // 3. Pending institution restrictions
  // -------------------------------------------------------------------------
  it("3: denies active administrative privileges for pending institution admins while keeping pending-status info accessible", async () => {
    const pendingInst: Institution = {
      id: "inst-pending-001",
      name: "Pending Polytechnic",
      institution_type: "polytechnic",
      country: "India",
      state_region: "Karnataka",
      city: "Mysuru",
      verification_status: "pending",
    };

    const founderUser = { id: "founder-pending-01", email: "founder@pending.edu" };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: founderUser as any } as any },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: founderUser.id, full_name: "Pending Founder", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = {
          data: [
            {
              id: "mem-pending-admin",
              user_id: founderUser.id,
              institution_id: pendingInst.id,
              campus_id: null,
              role: "institution_admin",
              status: "active",
            },
          ],
          error: null,
        };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [pendingInst], error: null }),
        } as any;
      }
      if (table === "campuses") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              { id: "campus-pending-01", institution_id: pendingInst.id, name: "Mysuru Main" },
            ],
            error: null,
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function PendingAdminProbe() {
      const { isInstitutionAdmin, isPlatformAdmin, isPendingInstitutionAdmin } = useAuth();
      return (
        <div>
          <span data-testid="is-inst-admin">{String(isInstitutionAdmin)}</span>
          <span data-testid="is-platform-admin">{String(isPlatformAdmin)}</span>
          <span data-testid="is-pending-admin">{String(isPendingInstitutionAdmin)}</span>
          <RequireAuth requireInstitutionAdmin>
            <div data-testid="active-admin-controls">Active Admin Controls</div>
          </RequireAuth>
        </div>
      );
    }

    render(
      <AuthProvider>
        <PendingAdminProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("is-inst-admin").textContent).toBe("false");
      expect(screen.getByTestId("is-platform-admin").textContent).toBe("false");
      expect(screen.getByTestId("is-pending-admin").textContent).toBe("true");
      expect(screen.queryByTestId("active-admin-controls")).toBeNull();
      expect(screen.getByText(/Institution Awaiting Verification/i)).toBeDefined();
      expect(screen.getByText(/cannot self-verify/i)).toBeDefined();
      expect(screen.queryByRole("button", { name: /approve|verify/i })).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // 4. Login redirects & open-redirect prevention
  // -------------------------------------------------------------------------
  it("4A: sanitizeRedirectPath permits safe internal routes and blocks unsafe external destinations", () => {
    expect(sanitizeRedirectPath("/onboarding")).toBe("/onboarding");
    expect(sanitizeRedirectPath("/teacher/assignments")).toBe("/teacher/assignments");
    expect(sanitizeRedirectPath("https://evil.example/phish")).toBeUndefined();
    expect(sanitizeRedirectPath("//evil.example")).toBeUndefined();
    expect(sanitizeRedirectPath("/\\evil.example")).toBeUndefined();
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeRedirectPath("/unknown-external")).toBeUndefined();
  });

  it("4B: preserves /onboarding across every onboarding sign-in link and honors validated redirect after student registration", async () => {
    const OnboardingPage = OnboardingRoute.options.component!;
    render(
      <AuthProvider>
        <OnboardingPage />
      </AuthProvider>,
    );

    const signInLinks = screen.getAllByRole("link", { name: /Sign In/i });
    expect(signInLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of signInLinks) {
      expect(link.getAttribute("href")).toBe("/login?redirect=%2Fonboarding");
    }
  });

  it("4C: student registration redirects to validated /onboarding and rejects external redirects", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "new-student-01", email: "student@test.edu" } as any,
        session: { user: { id: "new-student-01", email: "student@test.edu" } } as any,
      },
      error: null,
    });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: "new-student-01", full_name: "New Student", role: "student" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = { data: [], error: null };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    mockLoginSearch = { redirect: "/onboarding" };
    const LoginPage = LoginRoute.options.component!;
    const { unmount } = render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Register$/i }));
    });

    fireEvent.change(screen.getByPlaceholderText(/Aarav Sharma/i), {
      target: { value: "Riya Verma" },
    });
    fireEvent.change(screen.getByPlaceholderText(/aarav\.sharma@student/i), {
      target: { value: "riya@school.edu" },
    });
    const passwordInputs = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(passwordInputs[0]!, { target: { value: "Password123!" } });
    fireEvent.change(passwordInputs[1]!, { target: { value: "Password123!" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Create Student Account/i }));
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/onboarding" });
    });

    unmount();
    mockNavigate.mockReset();

    // Unsafe external redirect falls back safely to /student
    mockLoginSearch = { redirect: "https://evil.example/steal" };
    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Register$/i }));
    });

    fireEvent.change(screen.getByPlaceholderText(/Aarav Sharma/i), {
      target: { value: "Riya Verma" },
    });
    fireEvent.change(screen.getByPlaceholderText(/aarav\.sharma@student/i), {
      target: { value: "riya@school.edu" },
    });
    const passwordInputs2 = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(passwordInputs2[0]!, { target: { value: "Password123!" } });
    fireEvent.change(passwordInputs2[1]!, { target: { value: "Password123!" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Create Student Account/i }));
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/student" });
    });
  });

  // -------------------------------------------------------------------------
  // 5. Onboarding status messaging accuracy
  // -------------------------------------------------------------------------
  it("5: distinguishes guest mode, authenticated RPC persistence, and unavailable migration states cleanly", async () => {
    const OnboardingPage = OnboardingRoute.options.component!;

    // Guest state
    const { unmount } = render(
      <AuthProvider>
        <OnboardingPage />
      </AuthProvider>,
    );

    expect(screen.getByText(/Guest Demonstration Mode · Sign In Required/i)).toBeDefined();
    expect(
      screen.queryByText(/without modifying unmigrated single-tenant production tables/i),
    ).toBeNull();
    expect(
      screen.getByText(
        (_content, element) =>
          element?.tagName === "P" &&
          /authenticated\s+register_institution\s+RPC/i.test(element.textContent || ""),
      ),
    ).toBeDefined();
    unmount();

    // Authenticated state -> missing migration error triggers migration-unavailable banner
    const authUser = { id: "auth-onboard-01", email: "registrar@college.edu" };
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: authUser as any } as any },
      error: null,
    });
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: authUser.id, full_name: "Registrar", role: "teacher" },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const res = { data: [], error: null };
        const p = Promise.resolve(res);
        (p as any).eq = vi.fn().mockResolvedValue(res);
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnValue(p) } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { message: "function public.register_institution does not exist", code: "42883" },
    } as any);

    render(
      <AuthProvider>
        <OnboardingPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Authenticated Registration Active · Multi-Institution RPC/i),
      ).toBeDefined();
    });

    fireEvent.change(screen.getByPlaceholderText(/St\. Jude Polytechnic/i), {
      target: { value: "Test Polytechnic" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Submit Institutional Registration/i }));
    });

    await waitFor(() => {
      expect(
        screen.getByText(/Persistent Registration Unavailable · Migration or Database Required/i),
      ).toBeDefined();
    });
  });
});
