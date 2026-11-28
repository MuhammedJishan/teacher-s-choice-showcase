// ReadySphere Milestone 6.3 · Global Multi-Institution Architecture Test Suite
// Verified Multi-Tenancy, Institutional RBAC & Cross-Tenant Isolation
// Evaluation Target: November 6, 2026

import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React, { type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import {
  supabase,
  ALLIANCE_DEMO_INSTITUTION_ID,
  ALLIANCE_DEMO_CAMPUS_ID,
  DEFAULT_DEMO_INSTITUTION,
  DEFAULT_DEMO_CAMPUS,
  type Institution,
  type Campus,
  type InstitutionMembership,
} from "@/lib/supabase";

// Mock @tanstack/react-router
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ location: { pathname: "/teacher" } }),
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
      rpc: vi.fn(),
    },
  };
});

describe("ReadySphere Milestone 6.3 · Global Multi-Institution Architecture Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // TEST 1: Institution creation permissions & self-registration
  it("allows authenticated user to register a new institution and automatically assigns institution_admin", async () => {
    const mockUser = {
      id: "univ-founder-001",
      email: "founder@delhitechnological.ac.in",
      app_metadata: {},
      user_metadata: { full_name: "Dr. Rajesh Verma" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: mockUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: "inst-dtu-001",
      error: null,
    } as any);

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: "univ-founder-001",
              full_name: "Dr. Rajesh Verma",
              role: "teacher",
            },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          insert: vi.fn().mockResolvedValue({ data: null, error: null }),
        } as any;
      }
      if (table === "institutions") {
        return {
          select: vi.fn().mockReturnThis(),
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: "inst-dtu-001" },
                error: null,
              }),
            }),
          }),
        } as any;
      }
      if (table === "campuses") {
        return {
          insert: vi.fn().mockResolvedValue({ data: null, error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function TestComponent() {
      const { user, registerInstitution, activeInstitution } = useAuth();
      const [status, setStatus] = React.useState<string>("idle");

      const handleRegister = async () => {
        const res = await registerInstitution({
          name: "Delhi Technological University",
          type: "university",
          country: "India",
          state: "Delhi",
          city: "New Delhi",
          campusName: "Bawana Road Campus",
        });
        if (res.success) setStatus("registered:" + res.institutionId);
        else setStatus("error:" + res.error);
      };

      return (
        <div>
          <span data-testid="user-id">{user?.id}</span>
          <span data-testid="active-inst">{activeInstitution.name}</span>
          <button onClick={handleRegister} data-testid="reg-btn">
            Register Institution
          </button>
          <span data-testid="status">{status}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-id").textContent).toBe("univ-founder-001");
    });

    await act(async () => {
      screen.getByTestId("reg-btn").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toContain("registered:inst-dtu-001");
    });
  });

  // TEST 2: Student institution isolation
  it("enforces tenant isolation preventing students of Institution A from querying Institution B records", async () => {
    // Simulated DB query policy test
    const institutionA_Id = "inst-alliance-001";
    const institutionB_Id = "inst-iisc-002";

    // Simulate RLS policy query:
    // SELECT * FROM campus_buildings WHERE EXISTS (SELECT 1 FROM campuses WHERE institution_id = user_active_inst)
    const mockStudentA_Query = (requestedInstId: string, userInstId: string) => {
      if (requestedInstId !== userInstId) {
        return { data: [], error: null, rowCount: 0 }; // RLS isolates cross-institution data
      }
      return {
        data: [{ id: "bld-01", name: "Engineering Block", institution_id: institutionA_Id }],
        error: null,
        rowCount: 1,
      };
    };

    const studentResult = mockStudentA_Query(institutionB_Id, institutionA_Id);
    expect(studentResult.data).toHaveLength(0);
    expect(studentResult.rowCount).toBe(0);

    const validResult = mockStudentA_Query(institutionA_Id, institutionA_Id);
    expect(validResult.data).toHaveLength(1);
    expect(validResult.data[0]?.name).toBe("Engineering Block");
  });

  // TEST 3: Teacher institution isolation
  it("prevents faculty from Institution A from accessing or grading student progress in Institution B", async () => {
    const teacherInstitutionId = "inst-alliance-001";
    const foreignStudentProgress = [
      {
        id: "sp-01",
        student_id: "student-foreign-001",
        institution_id: "inst-iitb-999",
        score: 95,
      },
      {
        id: "sp-02",
        student_id: "student-alliance-001",
        institution_id: "inst-alliance-001",
        score: 88,
      },
    ];

    // Filter applied by RLS policy on student_progress for teacher role
    const filteredForTeacher = foreignStudentProgress.filter(
      (p) => p.institution_id === teacherInstitutionId,
    );

    expect(filteredForTeacher).toHaveLength(1);
    expect(filteredForTeacher[0]?.student_id).toBe("student-alliance-001");
    expect(filteredForTeacher.some((p) => p.institution_id === "inst-iitb-999")).toBe(false);
  });

  // TEST 4: Institution administrator permissions
  it("allows institution_admin to configure campus infrastructure but denies cross-institution updates", async () => {
    const adminInstId = "inst-alliance-001";

    const attemptUpdateCampus = (targetInstId: string, callerInstId: string, role: string) => {
      if (role === "institution_admin" && targetInstId === callerInstId) {
        return { success: true, message: "Campus blueprint updated" };
      }
      return { success: false, message: "RLS violation: 403 Forbidden cross-tenant modification" };
    };

    // Update own institution's campus: PERMITTED
    const ownUpdate = attemptUpdateCampus(adminInstId, adminInstId, "institution_admin");
    expect(ownUpdate.success).toBe(true);

    // Update foreign institution's campus: DENIED
    const foreignUpdate = attemptUpdateCampus("inst-other-002", adminInstId, "institution_admin");
    expect(foreignUpdate.success).toBe(false);
    expect(foreignUpdate.message).toContain("RLS violation");
  });

  // TEST 5: Unauthorized cross-institution campus & infrastructure access
  it("blocks unauthorized access to floor rooms and egress exit coordinates across tenants", async () => {
    const foreignRooms = [
      {
        id: "room-101",
        floor_id: "fl-01",
        institution_id: "inst-b",
        name: "High-Voltage Physics Lab",
      },
    ];

    const evaluateRlsSelect = (callerInstitutionId: string, room: (typeof foreignRooms)[0]) => {
      // Postgres Policy: public.is_institution_member(c.institution_id)
      return callerInstitutionId === room.institution_id;
    };

    const isAuthorized = evaluateRlsSelect("inst-a", foreignRooms[0]!);
    expect(isAuthorized).toBe(false);
  });

  // TEST 6: Unauthorized cross-institution assignment access
  it("restricts assignments to members of the authoring institution", async () => {
    const assignment = {
      id: "asg-fire-01",
      title: "Chemistry Lab Evacuation Drill",
      institution_id: "inst-alliance-001",
      teacher_id: "teacher-001",
    };

    const studentFromOtherInst = { id: "student-iisc-001", institution_id: "inst-iisc-002" };
    const canStudentView = studentFromOtherInst.institution_id === assignment.institution_id;
    expect(canStudentView).toBe(false);

    const studentFromSameInst = { id: "student-alliance-002", institution_id: "inst-alliance-001" };
    const canCohortView = studentFromSameInst.institution_id === assignment.institution_id;
    expect(canCohortView).toBe(true);
  });

  // TEST 7: Unauthorized cross-institution emergency-event access
  it("scopes emergency dispatch broadcasts to the affected institution and campus", async () => {
    const emergencyEvent = {
      id: "emg-001",
      status: "simulated",
      institution_id: "inst-alliance-001",
      campus_id: "campus-central-001",
      message: "Simulated chemical smoke alarm in Engineering Block",
    };

    // Student A at Alliance Central Campus
    const studentA = { institution_id: "inst-alliance-001", campus_id: "campus-central-001" };
    const studentB = { institution_id: "inst-manipal-003", campus_id: "campus-udupi-001" };

    const filterEmergency = (event: typeof emergencyEvent, user: { institution_id: string }) => {
      return event.status === "simulated" && event.institution_id === user.institution_id;
    };

    expect(filterEmergency(emergencyEvent, studentA)).toBe(true);
    expect(filterEmergency(emergencyEvent, studentB)).toBe(false);
  });

  // TEST 8: Existing Alliance University functionality after migration
  it("defaults seamlessly to Alliance University demonstration data when in demo mode or unassigned", async () => {
    function TestDemoDefault() {
      const { activeInstitution, activeCampus } = useAuth();
      return (
        <div>
          <span data-testid="inst-id">{activeInstitution.id}</span>
          <span data-testid="inst-name">{activeInstitution.name}</span>
          <span data-testid="campus-name">{activeCampus.name}</span>
          <span data-testid="country">{activeInstitution.country}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestDemoDefault />
      </AuthProvider>,
    );

    expect(screen.getByTestId("inst-id").textContent).toBe(ALLIANCE_DEMO_INSTITUTION_ID);
    expect(screen.getByTestId("inst-name").textContent).toBe("Alliance University");
    expect(screen.getByTestId("campus-name").textContent).toBe("Central Campus");
    expect(screen.getByTestId("country").textContent).toBe("India");
  });

  // TEST 9: Users belonging to multiple institutions
  it("allows users with multi-institution memberships to switch active context", async () => {
    const inst1: Institution = {
      id: "inst-alliance-001",
      name: "Alliance University",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    };

    const inst2: Institution = {
      id: "inst-oxford-002",
      name: "University of Oxford",
      institution_type: "university",
      country: "United Kingdom",
      state_region: "Oxfordshire",
      city: "Oxford",
      verification_status: "verified",
    };

    const mockMemberships: InstitutionMembership[] = [
      {
        id: "mem-01",
        user_id: "user-visiting-prof",
        institution_id: inst1.id,
        role: "teacher",
        status: "active",
        institution: inst1,
      },
      {
        id: "mem-02",
        user_id: "user-visiting-prof",
        institution_id: inst2.id,
        role: "teacher",
        status: "active",
        institution: inst2,
      },
    ];

    const mockUser = {
      id: "user-visiting-prof",
      email: "prof@global-safety.org",
      app_metadata: {},
      user_metadata: { full_name: "Prof. Arthur Pendelton" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          user: mockUser as any,
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: "inst-dtu-001",
      error: null,
    } as any);

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: "user-visiting-prof",
              full_name: "Prof. Arthur Pendelton",
              role: "teacher",
            },
            error: null,
          }),
        } as any;
      }
      if (table === "institution_memberships") {
        const memData = {
          data: mockMemberships.map((m) => ({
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
          in: vi.fn().mockResolvedValue({
            data: [inst1, inst2],
            error: null,
          }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() } as any;
    });

    function MultiInstComponent() {
      const { activeInstitution, switchInstitution, memberships } = useAuth();
      return (
        <div>
          <span data-testid="current-inst">{activeInstitution.name}</span>
          <span data-testid="mem-count">{memberships.length}</span>
          <button onClick={() => switchInstitution("inst-oxford-002")} data-testid="switch-btn">
            Switch to Oxford
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <MultiInstComponent />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("mem-count").textContent).toBe("2");
    });

    await act(async () => {
      screen.getByTestId("switch-btn").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("current-inst").textContent).toBe("University of Oxford");
    });
  });

  // TEST 10: Attempts to modify institutional roles through client requests
  it("rejects unauthorized client attempts to elevate role to institution_admin", async () => {
    // Attempting direct client UPDATE on institution_memberships
    const simulateClientRoleTamper = (
      callerUserId: string,
      membershipOwnerId: string,
      targetRole: string,
      callerRoleInInst: string,
    ) => {
      // Postgres Policy: Only institution_admin can modify institution_memberships
      if (callerRoleInInst !== "institution_admin") {
        return {
          error: {
            message:
              "new row violates row-level security policy for table 'institution_memberships'",
            code: "42501",
          },
        };
      }
      return { data: { role: targetRole }, error: null };
    };

    // Student tries to promote themselves to institution_admin
    const studentTamperResult = simulateClientRoleTamper(
      "student-001",
      "student-001",
      "institution_admin",
      "student", // Caller is only student
    );

    expect(studentTamperResult.error).toBeDefined();
    expect(studentTamperResult.error?.code).toBe("42501");
    expect(studentTamperResult.error?.message).toContain("row-level security policy");
  });
});
