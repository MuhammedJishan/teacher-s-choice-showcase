import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const authState = vi.hoisted(() => ({
  user: null as { id: string; email?: string } | null,
  profile: null as any,
  loading: false,
  isConfigured: true,
  diagnostics: { isConfigured: true, hasUrl: true, hasKey: true },
  activeInstitution: {
    id: "00000000-0000-0000-0000-000000000000",
    name: "No Institutional Affiliation",
    institution_type: "other_educational",
    country: "Unassigned",
    state_region: "Unassigned",
    city: "Unassigned",
    verification_status: "pending",
  } as any,
  activeCampus: {
    id: "00000000-0000-0000-0000-000000000000",
    institution_id: "00000000-0000-0000-0000-000000000000",
    name: "No Assigned Campus",
  } as any,
  memberships: [] as any[],
  isGuestDemo: true,
  isPlatformAdmin: false,
  isInstitutionAdmin: false,
  isPendingInstitutionAdmin: false,
  hasAnyInstitutionAdminRole: false,
  activeMembership: null as any,
  isSuspended: false,
  hasActiveMembership: false,
  refreshProfile: vi.fn().mockResolvedValue(null),
  registerInstitution: vi.fn(),
  signInWithPassword: vi.fn(),
  signUpStudent: vi.fn(),
  resetPassword: vi.fn(),
  signOut: vi.fn(),
  switchInstitution: vi.fn(),
  resolveWriteScope: vi.fn(),
  checkConnectivity: vi.fn(),
}));

const dbMock = vi.hoisted(() => {
  const institutions: any[] = [];
  const campuses: any[] = [];
  const memberships: any[] = [];
  const profiles: any[] = [];
  const emailsByUserId = new Map<string, string>();
  let callerUserId: string | null = null;
  let callerIsPlatformAdmin = false;

  const isInstAdmin = (uid: string | null, instId: string) =>
    Boolean(
      uid &&
      memberships.some(
        (m) =>
          m.user_id === uid &&
          m.institution_id === instId &&
          m.role === "institution_admin" &&
          m.status === "active" &&
          institutions.find((i) => i.id === instId)?.verification_status === "verified",
      ),
    );

  return {
    reset() {
      institutions.length = 0;
      campuses.length = 0;
      memberships.length = 0;
      profiles.length = 0;
      emailsByUserId.clear();
      callerUserId = null;
      callerIsPlatformAdmin = false;
    },
    setCaller(uid: string | null, platformAdmin = false) {
      callerUserId = uid;
      callerIsPlatformAdmin = platformAdmin;
    },
    institutions,
    campuses,
    memberships,
    profiles,
    emailsByUserId,
    async handleRpc(fnName: string, args: Record<string, any> = {}) {
      if (!callerUserId) {
        return { data: null, error: { message: "Authentication required" } };
      }

      if (fnName === "request_institution_membership") {
        const inst = institutions.find((i) => i.id === args["p_institution_id"]);
        if (!inst) return { data: null, error: { message: "Institution does not exist" } };
        if (inst.verification_status !== "verified") {
          return {
            data: null,
            error: { message: "Membership requests can only be submitted to verified institutions" },
          };
        }
        const campusId = args["p_campus_id"] ?? null;
        if (campusId) {
          const camp = campuses.find((c) => c.id === campusId);
          if (!camp || camp.institution_id !== inst.id || camp.archived_at) {
            return { data: null, error: { message: "Invalid campus for institution" } };
          }
        }
        const existing = memberships.find(
          (m) =>
            m.user_id === callerUserId &&
            m.institution_id === inst.id &&
            m.role === "student",
        );
        if (existing) {
          if (existing.status === "active") {
            return { data: null, error: { message: "Already an active student" } };
          }
          if (existing.status === "suspended") {
            return { data: null, error: { message: "Membership is suspended" } };
          }
          if (existing.status === "pending" || existing.status === "invited") {
            return { data: existing.id, error: null };
          }
          const effectiveCampusId = campusId ?? existing.campus_id ?? null;
          if (effectiveCampusId) {
            const effCamp = campuses.find((c) => c.id === effectiveCampusId);
            if (!effCamp || effCamp.institution_id !== inst.id || effCamp.archived_at) {
              return {
                data: null,
                error: {
                  message:
                    "Previously assigned campus is archived or invalid. Select an active campus before re-submitting.",
                },
              };
            }
          }
          existing.status = "pending";
          existing.campus_id = effectiveCampusId;
          return { data: existing.id, error: null };
        }
        const id = `mem-${memberships.length + 1}`;
        memberships.push({
          id,
          user_id: callerUserId,
          institution_id: inst.id,
          campus_id: campusId,
          role: "student",
          status: "pending",
          created_at: "2026-12-14T10:00:00Z",
          updated_at: "2026-12-14T10:00:00Z",
        });
        return { data: id, error: null };
      }

      if (fnName === "list_institution_members") {
        const instId = args["p_institution_id"];
        if (!isInstAdmin(callerUserId, instId) && !callerIsPlatformAdmin) {
          return {
            data: null,
            error: { message: "Unauthorized: Institution administrator privileges required" },
          };
        }
        const rows = memberships
          .filter((m) => m.institution_id === instId)
          .map((m) => ({
            membership_id: m.id,
            user_id: m.user_id,
            institution_id: m.institution_id,
            campus_id: m.campus_id,
            campus_name: campuses.find((c) => c.id === m.campus_id)?.name ?? null,
            full_name: profiles.find((p) => p.id === m.user_id)?.full_name ?? "Registered Member",
            email: emailsByUserId.get(m.user_id) ?? "",
            role: m.role,
            status: m.status,
            created_at: m.created_at,
            updated_at: m.updated_at,
          }));
        return { data: rows, error: null };
      }

      if (fnName === "review_institution_membership") {
        const target = memberships.find((m) => m.id === args["p_membership_id"]);
        if (!target) return { data: null, error: { message: "Membership record not found" } };
        if (!isInstAdmin(callerUserId, target.institution_id) && !callerIsPlatformAdmin) {
          return {
            data: null,
            error: { message: "Unauthorized: Cannot review memberships of another institution" },
          };
        }
        if (
          target.user_id === callerUserId &&
          target.role === "institution_admin" &&
          args["p_status"] !== "active"
        ) {
          return {
            data: null,
            error: {
              message: "Primary institution administrator cannot suspend or deactivate themselves",
            },
          };
        }
        if (target.role === "institution_admin" && !callerIsPlatformAdmin) {
          return {
            data: null,
            error: {
              message:
                "Unauthorized: Only platform administrators can modify existing institution_admin memberships",
            },
          };
        }
        if (
          args["p_role"] === "institution_admin" &&
          target.role !== "institution_admin" &&
          !callerIsPlatformAdmin
        ) {
          return {
            data: null,
            error: {
              message:
                "Unauthorized: Only platform administrators can elevate a membership to institution_admin",
            },
          };
        }
        const effectiveCampusId = args["p_campus_id"] ?? target.campus_id ?? null;
        if (effectiveCampusId) {
          const effCamp = campuses.find((c) => c.id === effectiveCampusId);
          if (!effCamp || effCamp.institution_id !== target.institution_id) {
            return {
              data: null,
              error: {
                message: "Unauthorized: Membership campus does not belong to the target institution",
              },
            };
          }
          if (args["p_status"] === "active" && effCamp.archived_at) {
            return {
              data: null,
              error: {
                message:
                  "Cannot approve or activate membership for an archived campus. Assign an active campus first.",
              },
            };
          }
        }
        target.status = args["p_status"];
        target.campus_id = effectiveCampusId;
        if (args["p_role"]) target.role = args["p_role"];
        target.updated_at = "2026-12-14T10:05:00Z";
        return { data: target.id, error: null };
      }

      if (fnName === "invite_institution_member") {
        const instId = args["p_institution_id"];
        if (!isInstAdmin(callerUserId, instId) && !callerIsPlatformAdmin) {
          return { data: null, error: { message: "Unauthorized" } };
        }
        const cleanEmail = String(args["p_email"] ?? "").toLowerCase();
        const targetUid = Array.from(emailsByUserId.entries()).find(
          ([, em]) => em.toLowerCase() === cleanEmail,
        )?.[0];
        if (!targetUid) {
          return { data: null, error: { message: `No ReadySphere account exists for "${cleanEmail}".` } };
        }
        const id = `mem-${memberships.length + 1}`;
        memberships.push({
          id,
          user_id: targetUid,
          institution_id: instId,
          campus_id: args["p_campus_id"] ?? null,
          role: args["p_role"] ?? "student",
          status: "active",
          created_at: "2026-12-14T10:10:00Z",
          updated_at: "2026-12-14T10:10:00Z",
        });
        return { data: id, error: null };
      }

      if (fnName === "review_institution_registration") {
        if (!callerIsPlatformAdmin) {
          return {
            data: null,
            error: { message: "Unauthorized: Platform administrator privileges required" },
          };
        }
        const inst = institutions.find((i) => i.id === args["p_institution_id"]);
        if (!inst) return { data: null, error: { message: "Institution record not found" } };
        inst.verification_status = args["p_decision"];
        return { data: inst.id, error: null };
      }

      return { data: null, error: { message: `Unknown RPC ${fnName}` } };
    },
    queryTable(table: string) {
      const filters: Array<(row: any) => boolean> = [];
      let isNullCol: string | null = null;
      let updatePatch: Record<string, any> | null = null;
      let isDeleteOp = false;
      const runSelect = () => {
        let base: any[] = [];
        if (table === "institutions") base = [...institutions];
        else if (table === "campuses") base = [...campuses];
        else if (table === "institution_memberships") base = [...memberships];
        else if (table === "profiles") base = [...profiles];
        const filtered = base.filter((row) => {
          if (isNullCol && row[isNullCol] !== null && row[isNullCol] !== undefined) return false;
          return filters.every((fn) => fn(row));
        });
        if (isDeleteOp && table === "institution_memberships") {
          for (const row of filtered) {
            if (!callerUserId) {
              return { data: null, error: { message: "Authentication required" } };
            }
            if (row.role === "institution_admin" && !callerIsPlatformAdmin) {
              return {
                data: null,
                error: {
                  message:
                    "Unauthorized: Only platform administrators can delete institution_admin memberships",
                },
              };
            }
            if (!isInstAdmin(callerUserId, row.institution_id) && !callerIsPlatformAdmin) {
              return {
                data: null,
                error: { message: "Unauthorized: Only institution administrators can delete memberships" },
              };
            }
            const idx = memberships.findIndex((m) => m.id === row.id);
            if (idx >= 0) memberships.splice(idx, 1);
          }
          return { data: filtered, error: null };
        }
        if (updatePatch && table === "institution_memberships") {
          for (const row of filtered) {
            if (!callerUserId) {
              return { data: null, error: { message: "Authentication required" } };
            }
            if (!isInstAdmin(callerUserId, row.institution_id) && !callerIsPlatformAdmin) {
              return { data: null, error: { message: "Unauthorized: Only institution administrators can alter memberships" } };
            }
            if (row.role === "institution_admin" && !callerIsPlatformAdmin) {
              return {
                data: null,
                error: {
                  message:
                    "Unauthorized: Only platform administrators can modify existing institution_admin memberships",
                },
              };
            }
            const nextRole = updatePatch["role"] ?? row.role;
            const nextStatus = updatePatch["status"] ?? row.status;
            const nextCampusId =
              "campus_id" in updatePatch ? updatePatch["campus_id"] : row.campus_id;
            if (nextCampusId) {
              const camp = campuses.find((c) => c.id === nextCampusId);
              if (!camp || camp.institution_id !== row.institution_id) {
                return {
                  data: null,
                  error: {
                    message:
                      "Unauthorized: Membership campus does not belong to the specified institution",
                  },
                };
              }
              if (nextCampusId !== row.campus_id && camp.archived_at) {
                return {
                  data: null,
                  error: { message: "Unauthorized: Cannot assign membership onto an archived campus" },
                };
              }
              if (nextStatus === "active" && row.status !== "active" && camp.archived_at) {
                return {
                  data: null,
                  error: {
                    message:
                      "Unauthorized: Cannot approve or activate membership assigned to an archived campus",
                  },
                };
              }
            }
            if (nextRole === "institution_admin" && row.role !== "institution_admin" && !callerIsPlatformAdmin) {
              return {
                data: null,
                error: {
                  message:
                    "Unauthorized: Only platform administrators can elevate a membership to institution_admin",
                },
              };
            }
            Object.assign(row, updatePatch);
          }
          return { data: filtered, error: null };
        }
        return { data: filtered, error: null };
      };
      const builder: any = {
        select() {
          return builder;
        },
        insert(payload: Record<string, any>) {
          if (table !== "institution_memberships") {
            return Promise.resolve({ data: null, error: { message: "Unsupported table insert in mock" } });
          }
          if (!callerUserId) {
            return Promise.resolve({ data: null, error: { message: "Authentication required" } });
          }
          const instId = payload["institution_id"];
          const role = payload["role"] ?? "student";
          const status = payload["status"] ?? "active";
          const targetUid = payload["user_id"];
          const inst = institutions.find((i) => i.id === instId);
          // Mirror enforce_membership_integrity INSERT trigger:
          if (isInstAdmin(callerUserId, instId) || callerIsPlatformAdmin) {
            if (role === "institution_admin" && !callerIsPlatformAdmin) {
              return Promise.resolve({
                data: null,
                error: {
                  message:
                    "Unauthorized: Only platform administrators can provision institution_admin memberships",
                },
              });
            }
            const id = `mem-${memberships.length + 1}`;
            const created = { id, ...payload };
            memberships.push(created);
            return Promise.resolve({ data: created, error: null });
          }
          // Narrow founder self-provisioning exception (register_institution Step 3)
          if (
            targetUid === callerUserId &&
            role === "institution_admin" &&
            status === "active" &&
            inst &&
            inst.created_by === callerUserId &&
            inst.verification_status === "pending" &&
            !memberships.some((m) => m.institution_id === instId)
          ) {
            const id = `mem-${memberships.length + 1}`;
            const created = { id, ...payload };
            memberships.push(created);
            return Promise.resolve({ data: created, error: null });
          }
          return Promise.resolve({
            data: null,
            error: { message: "Unauthorized: Only institution administrators can provision memberships" },
          });
        },
        update(patch: Record<string, any>) {
          updatePatch = patch;
          return builder;
        },
        delete() {
          isDeleteOp = true;
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return builder;
        },
        is(col: string, val: unknown) {
          if (val === null) isNullCol = col;
          return builder;
        },
        order() {
          return Promise.resolve(runSelect());
        },
        maybeSingle() {
          const res = runSelect();
          return Promise.resolve({
            data: Array.isArray(res.data) ? (res.data[0] ?? null) : null,
            error: res.error,
          });
        },
        then(resolve: any, reject?: any) {
          return Promise.resolve(runSelect()).then(resolve, reject);
        },
      };
      return builder;
    },
  };
});

vi.mock("@tanstack/react-router", async () => {
  const React = await import("react");
  return {
    createFileRoute: () => (opts: any) => ({
      ...opts,
      useSearch: () => ({}),
    }),
    Link: ({ children, to, ...rest }: any) =>
      React.createElement("a", { href: typeof to === "string" ? to : "#", ...rest }, children),
    useNavigate: () => vi.fn(),
  };
});

vi.mock("@/lib/auth-context", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth-context")>("@/lib/auth-context");
  return {
    ...actual,
    useAuth: () => authState,
  };
});

vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    getSupabaseDiagnostics: () => ({ isConfigured: true, hasUrl: true, hasKey: true }),
    supabase: {
      rpc: (name: string, args: Record<string, any>) => dbMock.handleRpc(name, args),
      from: (table: string) => dbMock.queryTable(table),
    },
  };
});

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

import { AdminDashboard } from "@/routes/admin.index";
import { PlatformInstitutionReviewPanel } from "@/components/admin/PlatformInstitutionReviewPanel";
import { resolveAuthorizedWriteScope } from "@/lib/auth-context";
import {
  inviteInstitutionMemberByEmail,
  listInstitutionMembersForAdmin,
  requestStudentInstitutionMembership,
  reviewInstitutionByPlatformAdmin,
  reviewInstitutionMembership,
  type InstitutionalMemberRecord,
} from "@/lib/egress/membership-repository";
import { applyUniversityToScenarioConfig } from "@/lib/egress/scenario-bindings";
import { roomLabelsFor } from "@/lib/egress/runtime/plan-renderer";
import {
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
  ACHARYA_UNIVERSITY_BLUEPRINT,
  compileBlueprint,
} from "@/lib/egress/university-blueprints";
import { getInteractiveScenario } from "@/components/simulation-engine/scenario-data";

const INST_ACHARYA_ID = "11111111-1111-1111-1111-111111111111";
const INST_NORTHBRIDGE_ID = "22222222-2222-2222-2222-222222222222";
const INST_PENDING_ID = "33333333-3333-3333-3333-333333333333";
const CAMPUS_ACHARYA_ID = "c1111111-1111-1111-1111-111111111111";
const CAMPUS_NORTHBRIDGE_ID = "c2222222-2222-2222-2222-222222222222";

function seedTwoInstitutions() {
  dbMock.reset();
  dbMock.institutions.push(
    {
      id: INST_ACHARYA_ID,
      name: "Acharya Private Tenant",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      verification_status: "verified",
    },
    {
      id: INST_NORTHBRIDGE_ID,
      name: "Northbridge Private Tenant",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Mysuru",
      verification_status: "verified",
    },
    {
      id: INST_PENDING_ID,
      name: "Sunrise Polytechnic",
      institution_type: "polytechnic",
      country: "India",
      state_region: "Tamil Nadu",
      city: "Chennai",
      verification_status: "pending",
    },
  );
  dbMock.campuses.push(
    { id: CAMPUS_ACHARYA_ID, institution_id: INST_ACHARYA_ID, name: "Acharya Main", archived_at: null },
    { id: CAMPUS_NORTHBRIDGE_ID, institution_id: INST_NORTHBRIDGE_ID, name: "Northbridge Quad", archived_at: null },
  );
  dbMock.profiles.push(
    { id: "admin-acharya", full_name: "Acharya Admin" },
    { id: "admin-northbridge", full_name: "Northbridge Admin" },
    { id: "student-1", full_name: "Meera Student" },
    { id: "student-2", full_name: "Rohan Learner" },
    { id: "platform-admin", full_name: "Global Safety Auditor" },
  );
  dbMock.emailsByUserId.set("admin-acharya", "admin@acharya.edu");
  dbMock.emailsByUserId.set("admin-northbridge", "admin@northbridge.edu");
  dbMock.emailsByUserId.set("student-1", "meera@student.edu");
  dbMock.emailsByUserId.set("student-2", "rohan@student.edu");
  dbMock.emailsByUserId.set("platform-admin", "auditor@readysphere.org");

  dbMock.memberships.push(
    {
      id: "mem-adm-a",
      user_id: "admin-acharya",
      institution_id: INST_ACHARYA_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-12-10T00:00:00Z",
    },
    {
      id: "mem-adm-b",
      user_id: "admin-northbridge",
      institution_id: INST_NORTHBRIDGE_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-12-10T00:00:00Z",
    },
    {
      id: "mem-stu-b-pending",
      user_id: "student-2",
      institution_id: INST_NORTHBRIDGE_ID,
      campus_id: CAMPUS_NORTHBRIDGE_ID,
      role: "student",
      status: "pending",
      created_at: "2026-12-11T00:00:00Z",
    },
  );
}

describe("Phase 7 · Institutional Membership, Onboarding Approval & Visual Fixes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    seedTwoInstitutions();
  });

  it("handles student membership request -> pending block -> admin approval -> active access via Supabase", async () => {
    // 1. Guest is blocked from requesting membership
    const guestResp = await requestStudentInstitutionMembership({
      userId: null,
      institutionId: INST_ACHARYA_ID,
      campusId: CAMPUS_ACHARYA_ID,
    });
    expect(guestResp.ok).toBe(false);

    // 2. Pending institution cannot accept student join requests
    dbMock.setCaller("student-1", false);
    const unapprovedInstResp = await requestStudentInstitutionMembership({
      userId: "student-1",
      institutionId: INST_PENDING_ID,
    });
    expect(unapprovedInstResp.ok).toBe(false);

    // 3. Student submits valid request -> persisted strictly as pending (never auto-active)
    const joinResp = await requestStudentInstitutionMembership({
      userId: "student-1",
      institutionId: INST_ACHARYA_ID,
      campusId: CAMPUS_ACHARYA_ID,
    });
    expect(joinResp.ok).toBe(true);
    const createdReq = dbMock.memberships.find((m) => m.id === joinResp.data?.membershipId);
    expect(createdReq?.status).toBe("pending");
    expect(createdReq?.role).toBe("student");

    // 4. Student cannot approve their own membership
    const selfApproveResp = await reviewInstitutionMembership(
      {
        userId: "student-1",
        institutionId: INST_ACHARYA_ID,
        campusId: CAMPUS_ACHARYA_ID,
        institutionVerificationStatus: "verified",
        memberships: [createdReq],
        isPlatformAdmin: false,
      },
      {
        membershipId: createdReq.id,
        institutionId: INST_ACHARYA_ID,
        nextStatus: "active",
      },
    );
    expect(selfApproveResp.ok).toBe(false);

    // 5. Render AdminDashboard as Acharya Admin -> sees Acharya members ONLY, approves student-1
    dbMock.setCaller("admin-acharya", false);
    authState.user = { id: "admin-acharya", email: "admin@acharya.edu" };
    authState.profile = { id: "admin-acharya", full_name: "Acharya Admin", role: "student" };
    authState.isGuestDemo = false;
    authState.isPlatformAdmin = false;
    authState.isInstitutionAdmin = true;
    authState.activeInstitution = dbMock.institutions[0];
    authState.activeCampus = dbMock.campuses[0];
    authState.memberships = dbMock.memberships.filter((m) => m.user_id === "admin-acharya");

    render(<AdminDashboard />);
    fireEvent.click(screen.getByTestId("admin-tab-members"));

    await waitFor(() => {
      expect(screen.getByText("Meera Student")).toBeInTheDocument();
    });
    // Cross-tenant isolation: Northbridge pending student is NOT rendered in Acharya roster
    expect(screen.queryByText("Rohan Learner")).not.toBeInTheDocument();
    // Ordinary institution_admin MUST NOT see Platform Verification tab
    expect(screen.queryByTestId("admin-tab-platform")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`approve-member-${createdReq.id}`));
    await waitFor(() => {
      expect(screen.getByTestId(`member-status-${createdReq.id}`).textContent).toBe("active");
    });

    // Suspend & reactivate verification
    fireEvent.click(screen.getByTestId(`suspend-member-${createdReq.id}`));
    await waitFor(() => {
      expect(screen.getByTestId(`member-status-${createdReq.id}`).textContent).toBe("suspended");
    });
    fireEvent.click(screen.getByTestId(`reactivate-member-${createdReq.id}`));
    await waitFor(() => {
      expect(screen.getByTestId(`member-status-${createdReq.id}`).textContent).toBe("active");
    });

    // Reject a pending request inside Northbridge AdminDashboard
    dbMock.setCaller("admin-northbridge", false);
    authState.user = { id: "admin-northbridge", email: "admin@northbridge.edu" };
    authState.activeInstitution = dbMock.institutions[1];
    authState.activeCampus = dbMock.campuses[1];
    authState.memberships = dbMock.memberships.filter((m) => m.user_id === "admin-northbridge");

    const nbRender = render(<AdminDashboard />);
    fireEvent.click(nbRender.getAllByTestId("admin-tab-members")[1]!);
    await waitFor(() => {
      expect(nbRender.getByTestId("reject-member-mem-stu-b-pending")).toBeInTheDocument();
    });
    fireEvent.click(nbRender.getByTestId("reject-member-mem-stu-b-pending"));
    await waitFor(() => {
      expect(nbRender.getByTestId("member-status-mem-stu-b-pending").textContent).toBe("rejected");
    });
  });

  it("blocks pending students and unapproved institutions from gaining verified student write or building access", () => {
    // 1. Pending student membership cannot submit institutional records
    const pendingStudentScope = resolveAuthorizedWriteScope({
      user: { id: "student-1", email: "meera@student.edu" } as any,
      profile: { id: "student-1", full_name: "Meera Student", role: "student" },
      activeInstitution: dbMock.institutions[0],
      memberships: [
        {
          id: "mem-p1",
          user_id: "student-1",
          institution_id: INST_ACHARYA_ID,
          campus_id: CAMPUS_ACHARYA_ID,
          role: "student",
          status: "pending",
          institution: dbMock.institutions[0],
        },
      ],
      operation: "student_write",
    });
    expect(pendingStudentScope.allowed).toBe(false);
    expect(pendingStudentScope.error).toMatch(/pending/i);

    // 2. Unapproved (pending) institution denies verified access even with an active membership row
    const pendingInstScope = resolveAuthorizedWriteScope({
      user: { id: "student-2", email: "rohan@student.edu" } as any,
      profile: { id: "student-2", full_name: "Rohan Learner", role: "student" },
      activeInstitution: dbMock.institutions[2],
      memberships: [
        {
          id: "mem-unapproved",
          user_id: "student-2",
          institution_id: INST_PENDING_ID,
          campus_id: null,
          role: "student",
          status: "active",
          institution: dbMock.institutions[2],
        },
      ],
      operation: "student_write",
    });
    expect(pendingInstScope.allowed).toBe(false);
    expect(pendingInstScope.error).toMatch(/pending verification/i);
  });

  it("enforces strict cross-tenant isolation between Acharya and Northbridge administrators", async () => {
    dbMock.setCaller("admin-acharya", false);
    const acharyaCtx = {
      userId: "admin-acharya",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: dbMock.memberships
        .filter((m) => m.user_id === "admin-acharya")
        .map((m) => ({ ...m, institution: dbMock.institutions[0] })),
      isPlatformAdmin: false,
    };

    // Acharya admin cannot list Northbridge members
    const crossList = await listInstitutionMembersForAdmin(acharyaCtx, INST_NORTHBRIDGE_ID);
    expect(crossList.ok).toBe(false);

    // Acharya admin cannot approve/reject Northbridge pending request even knowing its membership UUID
    const crossReview = await reviewInstitutionMembership(acharyaCtx, {
      membershipId: "mem-stu-b-pending",
      institutionId: INST_NORTHBRIDGE_ID,
      nextStatus: "active",
    });
    expect(crossReview.ok).toBe(false);

    // Northbridge admin sees ONLY Northbridge pending request
    dbMock.setCaller("admin-northbridge", false);
    const northbridgeCtx = {
      userId: "admin-northbridge",
      institutionId: INST_NORTHBRIDGE_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: dbMock.memberships
        .filter((m) => m.user_id === "admin-northbridge")
        .map((m) => ({ ...m, institution: dbMock.institutions[1] })),
      isPlatformAdmin: false,
    };
    const nbList = await listInstitutionMembersForAdmin(northbridgeCtx, INST_NORTHBRIDGE_ID);
    expect(nbList.ok).toBe(true);
    expect(nbList.data?.some((m: InstitutionalMemberRecord) => m.fullName === "Rohan Learner")).toBe(true);
    expect(nbList.data?.some((m: InstitutionalMemberRecord) => m.fullName === "Meera Student")).toBe(false);

    // Direct email provisioning requires an existing ReadySphere user account
    const missingInvite = await inviteInstitutionMemberByEmail(northbridgeCtx, {
      institutionId: INST_NORTHBRIDGE_ID,
      email: "nonexistent@university.edu",
      role: "teacher",
    });
    expect(missingInvite.ok).toBe(false);
  });

  it("gates Platform Admin institution review strictly to platform admins and supports approve/reject", async () => {
    // Normal institution_admin sees restriction banner & fails API check
    dbMock.setCaller("admin-acharya", false);
    authState.user = { id: "admin-acharya", email: "admin@acharya.edu" };
    authState.isPlatformAdmin = false;
    authState.isInstitutionAdmin = true;

    const { rerender } = render(<PlatformInstitutionReviewPanel />);
    expect(screen.getByTestId("platform-admin-restricted")).toBeInTheDocument();

    const illegalReview = await reviewInstitutionByPlatformAdmin(false, {
      institutionId: INST_PENDING_ID,
      decision: "verified",
    });
    expect(illegalReview.ok).toBe(false);

    // Switch to authenticated Platform Admin
    dbMock.setCaller("platform-admin", true);
    authState.user = { id: "platform-admin", email: "auditor@readysphere.org" };
    authState.profile = { id: "platform-admin", full_name: "Global Safety Auditor", role: "admin" };
    authState.isPlatformAdmin = true;

    rerender(<PlatformInstitutionReviewPanel />);

    await waitFor(() => {
      expect(screen.getByText("Sunrise Polytechnic")).toBeInTheDocument();
      expect(screen.getByTestId(`platform-institution-status-${INST_PENDING_ID}`).textContent).toContain(
        "pending",
      );
    });

    fireEvent.click(screen.getByTestId(`platform-approve-${INST_PENDING_ID}`));
    await waitFor(() => {
      expect(screen.getByTestId(`platform-institution-status-${INST_PENDING_ID}`).textContent).toContain(
        "verified",
      );
    });
  });

  it("fixes Phase 6 visual defects: dynamic non-Acharya assembly references and compact non-overlapping stair labels", () => {
    // 1. Switching sim-2 to Northbridge replaces static Acharya assembly-zone text cleanly
    const sim2 = getInteractiveScenario("sim-2");
    const hydratedNb = applyUniversityToScenarioConfig(sim2, NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    expect(hydratedNb.musterPointName).toBe("West Quad Safe Plaza");
    expect(hydratedNb.briefingSummary).not.toMatch(/Central Lawn/i);
    for (const obj of hydratedNb.objectives) {
      expect(obj.description).not.toMatch(/Central Lawn|North Stairwell A/i);
      expect(obj.hint).not.toMatch(/Central Lawn/i);
    }
    expect(hydratedNb.objectives.some((o) => o.description.includes("West Quad Safe Plaza"))).toBe(
      true,
    );

    // Acharya remains consistent with its own Central Lawn muster zone
    const hydratedAch = applyUniversityToScenarioConfig(sim2, ACHARYA_UNIVERSITY_BLUEPRINT);
    expect(hydratedAch.musterPointName).toBe("Central Lawn Muster Area");

    // 2. Northbridge B1 stair labels carry bounded box width + compact labels so they never collide across corridor walls
    const compiledNb = compileBlueprint(NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const b1Labels = roomLabelsFor(compiledNb.model, "nt-floor-b1");
    const westStairLabel = b1Labels.find((l) => l.text.includes("West Innovation Fire Stair"));
    const centerStairLabel = b1Labels.find((l) => l.text.includes("Central Atrium Enclosed Stair"));
    expect(westStairLabel?.maxWidthM).toBeLessThanOrEqual(6 * 0.25 + 0.01);
    expect(westStairLabel?.compactText).toBe("Stair W");
    expect(centerStairLabel?.compactText).toBe("Stair C");
  });

  it("validates Phase 7 additive SQL migration split structure and security guards statically", () => {
    const enumSqlPath = path.join(
      process.cwd(),
      "supabase/proposals/20261214000000_phase7_membership_status_enum.sql",
    );
    const enumSql = fs.readFileSync(enumSqlPath, "utf8");
    const nonCommentEnumStatements = enumSql
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "" && !line.trim().startsWith("--"));
    expect(nonCommentEnumStatements).toEqual([
      "ALTER TYPE public.membership_status ADD VALUE IF NOT EXISTS 'pending';",
      "ALTER TYPE public.membership_status ADD VALUE IF NOT EXISTS 'rejected';",
    ]);

    const sqlPath = path.join(
      process.cwd(),
      "supabase/proposals/20261214000001_phase7_membership_onboarding.sql",
    );
    const sql = fs.readFileSync(sqlPath, "utf8");
    expect(sql).not.toContain("ALTER TYPE public.membership_status");
    expect(sql).toContain("DROP POLICY IF EXISTS \"Platform admins update institution verification\"");
    expect(sql).toContain("CREATE POLICY \"Platform admins update institution verification\"");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.can_view_profile(UUID) FROM PUBLIC, anon;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.can_view_profile(UUID) TO authenticated, service_role;");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.request_institution_membership");
    expect(sql).toContain("v_effective_campus_id := COALESCE(p_campus_id, v_existing.campus_id);");
    expect(sql).toContain("Cannot resubmit membership request onto an archived campus");
    expect(sql).toContain("Cannot approve or activate membership assigned to an archived campus");
    expect(sql).toContain("Cannot approve or activate membership for an archived campus");
    expect(sql).toContain("Only platform administrators can provision institution_admin memberships");
    expect(sql).toContain("Only platform administrators can elevate a membership to institution_admin");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.review_institution_registration");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.review_institution_registration");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.request_institution_membership");
    expect(sql).toContain("NOT public.is_platform_admin()");
  });

  // Note: Contract & mock-mirror verification only — live PostgreSQL execution must still be tested against staging.
  it("prevents ordinary institution_admins from granting institution_admin via RPC, direct INSERT, or direct UPDATE while preserving platform-admin and founder provisioning", async () => {
    const supabaseClient = await import("@/lib/supabase");
    // Seed an active teacher row at Acharya
    dbMock.memberships.push({
      id: "mem-teacher-a",
      user_id: "student-1",
      institution_id: INST_ACHARYA_ID,
      campus_id: CAMPUS_ACHARYA_ID,
      role: "teacher",
      status: "active",
      created_at: "2026-12-12T00:00:00Z",
    });

    dbMock.setCaller("admin-acharya", false);
    const acharyaAdminCtx = {
      userId: "admin-acharya",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: dbMock.memberships.filter((m) => m.user_id === "admin-acharya"),
      isPlatformAdmin: false,
    };

    // 1. RPC review_institution_membership cannot promote teacher -> institution_admin for ordinary admin
    const rpcEscalation = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-teacher-a",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
      role: "institution_admin",
    });
    expect(rpcEscalation.ok).toBe(false);
    expect(rpcEscalation.error).toMatch(/platform administrators/i);

    // 2. Direct table INSERT cannot bypass trigger guard
    const directInsert = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .insert({
        user_id: "student-2",
        institution_id: INST_ACHARYA_ID,
        campus_id: CAMPUS_ACHARYA_ID,
        role: "institution_admin",
        status: "active",
      });
    expect(directInsert.error?.message).toMatch(/platform administrators/i);

    // 3. Direct table UPDATE cannot bypass trigger guard
    const directUpdate = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .update({ role: "institution_admin" })
      .eq("id", "mem-teacher-a");
    expect(directUpdate.error?.message).toMatch(/platform administrators/i);
    expect(dbMock.memberships.find((m) => m.id === "mem-teacher-a")?.role).toBe("teacher");

    // 4. Verified Platform Admin CAN promote member -> institution_admin
    dbMock.setCaller("platform-admin", true);
    const platformCtx = {
      userId: "platform-admin",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: [],
      isPlatformAdmin: true,
    };
    const platformGrant = await reviewInstitutionMembership(platformCtx, {
      membershipId: "mem-teacher-a",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
      role: "institution_admin",
    });
    expect(platformGrant.ok).toBe(true);
    expect(dbMock.memberships.find((m) => m.id === "mem-teacher-a")?.role).toBe("institution_admin");

    // 5. Founder register_institution() self-provisioning exception still succeeds on a new pending institution
    const newInstId = "44444444-4444-4444-4444-444444444444";
    dbMock.institutions.push({
      id: newInstId,
      name: "Coastal Safety Institute",
      institution_type: "college",
      country: "India",
      state_region: "Goa",
      city: "Panaji",
      verification_status: "pending",
      created_by: "founder-1",
    });
    dbMock.setCaller("founder-1", false);
    const founderInsert = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .insert({
        user_id: "founder-1",
        institution_id: newInstId,
        campus_id: null,
        role: "institution_admin",
        status: "active",
      });
    expect(founderInsert.error).toBeNull();
    expect(founderInsert.data?.role).toBe("institution_admin");
  });

  it("blocks rejected re-submission onto an archived campus and allows valid replacement or institution-wide re-submission", async () => {
    const CAMPUS_ACHARYA_ALT_ID = "c1111111-2222-2222-2222-222222222222";
    dbMock.campuses.push({
      id: CAMPUS_ACHARYA_ALT_ID,
      institution_id: INST_ACHARYA_ID,
      name: "Acharya East Campus",
      archived_at: null,
    });

    // Seed a rejected student bound to CAMPUS_ACHARYA_ID, then archive that campus
    dbMock.memberships.push({
      id: "mem-stu-rejected",
      user_id: "student-1",
      institution_id: INST_ACHARYA_ID,
      campus_id: CAMPUS_ACHARYA_ID,
      role: "student",
      status: "rejected",
      created_at: "2026-12-12T00:00:00Z",
    });
    dbMock.campuses[0].archived_at = "2026-12-15T00:00:00Z";

    dbMock.setCaller("student-1", false);

    // 1. Omitting campusId (retaining archived previous campus via COALESCE) MUST be rejected
    const retainedArchived = await requestStudentInstitutionMembership({
      userId: "student-1",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
    });
    expect(retainedArchived.ok).toBe(false);
    expect(retainedArchived.error).toMatch(/archived/i);

    // 2. Passing mismatched Northbridge campus MUST be rejected
    const mismatched = await requestStudentInstitutionMembership({
      userId: "student-1",
      institutionId: INST_ACHARYA_ID,
      campusId: CAMPUS_NORTHBRIDGE_ID,
    });
    expect(mismatched.ok).toBe(false);

    // 3. Passing valid active replacement campus MUST succeed cleanly
    const replacementOk = await requestStudentInstitutionMembership({
      userId: "student-1",
      institutionId: INST_ACHARYA_ID,
      campusId: CAMPUS_ACHARYA_ALT_ID,
    });
    expect(replacementOk.ok).toBe(true);
    const updatedRow = dbMock.memberships.find((m) => m.id === "mem-stu-rejected");
    expect(updatedRow?.status).toBe("pending");
    expect(updatedRow?.campus_id).toBe(CAMPUS_ACHARYA_ALT_ID);

    // 4. Institution-wide rejected request (campus_id IS NULL) re-submission succeeds cleanly
    dbMock.memberships.push({
      id: "mem-stu-wide-rejected",
      user_id: "student-2",
      institution_id: INST_ACHARYA_ID,
      campus_id: null,
      role: "student",
      status: "rejected",
      created_at: "2026-12-12T00:00:00Z",
    });
    dbMock.setCaller("student-2", false);
    const wideOk = await requestStudentInstitutionMembership({
      userId: "student-2",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
    });
    expect(wideOk.ok).toBe(true);
    expect(dbMock.memberships.find((m) => m.id === "mem-stu-wide-rejected")?.status).toBe("pending");
  });

  it("blocks approving a pending membership whose campus was archived after submission while preserving institution-wide and replacement approvals", async () => {
    const supabaseClient = await import("@/lib/supabase");
    const CAMPUS_ACHARYA_ACTIVE_ID = "c1111111-3333-3333-3333-333333333333";
    dbMock.campuses.push({
      id: CAMPUS_ACHARYA_ACTIVE_ID,
      institution_id: INST_ACHARYA_ID,
      name: "Acharya New Block",
      archived_at: null,
    });

    // Pending student originally applied to CAMPUS_ACHARYA_ID while active; admin then archives that campus
    dbMock.memberships.push(
      {
        id: "mem-pending-archived-camp",
        user_id: "student-1",
        institution_id: INST_ACHARYA_ID,
        campus_id: CAMPUS_ACHARYA_ID,
        role: "student",
        status: "pending",
        created_at: "2026-12-13T00:00:00Z",
      },
      {
        id: "mem-pending-wide",
        user_id: "student-2",
        institution_id: INST_ACHARYA_ID,
        campus_id: null,
        role: "student",
        status: "pending",
        created_at: "2026-12-13T00:00:00Z",
      },
    );
    dbMock.campuses[0].archived_at = "2026-12-15T12:00:00Z";

    dbMock.setCaller("admin-acharya", false);
    const acharyaAdminCtx = {
      userId: "admin-acharya",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: dbMock.memberships.filter((m) => m.user_id === "admin-acharya"),
      isPlatformAdmin: false,
    };

    // 1. Approving via RPC without reassigning archived campus MUST fail
    const approveStaleArchived = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-pending-archived-camp",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
    });
    expect(approveStaleArchived.ok).toBe(false);
    expect(approveStaleArchived.error).toMatch(/archived campus/i);

    // 2. Direct table UPDATE activating stale archived campus without changing campus_id MUST fail at trigger
    const directActivate = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .update({ status: "active" })
      .eq("id", "mem-pending-archived-camp");
    expect(directActivate.error?.message).toMatch(/archived campus/i);
    expect(dbMock.memberships.find((m) => m.id === "mem-pending-archived-camp")?.status).toBe("pending");

    // 3. Approving while reassigning to an active campus MUST succeed
    const approveWithReplacement = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-pending-archived-camp",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
      campusId: CAMPUS_ACHARYA_ACTIVE_ID,
    });
    expect(approveWithReplacement.ok).toBe(true);
    const approvedRow = dbMock.memberships.find((m) => m.id === "mem-pending-archived-camp");
    expect(approvedRow?.status).toBe("active");
    expect(approvedRow?.campus_id).toBe(CAMPUS_ACHARYA_ACTIVE_ID);

    // 4. Institution-wide pending membership (campus_id IS NULL) approval MUST succeed
    const approveWide = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-pending-wide",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
    });
    expect(approveWide.ok).toBe(true);
    expect(dbMock.memberships.find((m) => m.id === "mem-pending-wide")?.status).toBe("active");
  });

  it("validates Phase 7 post-migration verification SQL proposal structure statically", () => {
    const verifySqlPath = path.join(
      process.cwd(),
      "supabase/proposals/20261214000002_phase7_post_migration_verification.sql",
    );
    const verifySql = fs.readFileSync(verifySqlPath, "utf8");
    const strippedSql = verifySql
      .replace(/--.*$/gm, "")
      .replace(/'(?:''|[^'])*'/g, "''");
    expect(strippedSql).not.toMatch(/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE|GRANT|REVOKE)\b/i);
    expect(verifySql).toContain("'pending'");
    expect(verifySql).toContain("'rejected'");
    expect(verifySql).toContain("Platform admins update institution verification");
    expect(verifySql).toContain("Authenticated users list verified institution campuses");
    expect(verifySql).toContain("is_student_membership_request_rpc");
    expect(verifySql).toContain("trg_enforce_membership_integrity");
    expect(verifySql).toContain("can_view_profile");
    expect(verifySql).toContain("Only platform administrators can delete institution_admin memberships");
    expect(verifySql).toContain("Only platform administrators can modify existing institution_admin memberships");
  });

  // Note: Contract & mock-mirror tests only — live PostgreSQL execution must still verify real RLS & triggers.
  it("enforces Option B governance: only Platform Admin may modify or delete existing institution_admin memberships", async () => {
    const supabaseClient = await import("@/lib/supabase");

    // Seed second institution_admin (Admin B) and an ordinary member (Student 1) at Acharya
    dbMock.memberships.push(
      {
        id: "mem-adm-a2",
        user_id: "teacher-co-admin",
        institution_id: INST_ACHARYA_ID,
        campus_id: null,
        role: "institution_admin",
        status: "active",
        created_at: "2026-12-12T00:00:00Z",
      },
      {
        id: "mem-ord-student-a",
        user_id: "student-1",
        institution_id: INST_ACHARYA_ID,
        campus_id: CAMPUS_ACHARYA_ID,
        role: "student",
        status: "pending",
        created_at: "2026-12-12T00:00:00Z",
      },
    );

    dbMock.setCaller("admin-acharya", false);
    const acharyaAdminCtx = {
      userId: "admin-acharya",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: dbMock.memberships.filter((m) => m.user_id === "admin-acharya"),
      isPlatformAdmin: false,
    };

    // 1. Admin A cannot suspend Admin B via RPC or direct UPDATE
    const suspendPeerRpc = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-adm-a2",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "suspended",
    });
    expect(suspendPeerRpc.ok).toBe(false);
    expect(suspendPeerRpc.error).toMatch(/platform administrators/i);

    const suspendPeerDirect = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .update({ status: "suspended" })
      .eq("id", "mem-adm-a2");
    expect(suspendPeerDirect.error?.message).toMatch(/platform administrators/i);

    // 2. Admin A cannot demote Admin B via RPC or direct UPDATE
    const demotePeerRpc = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-adm-a2",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
      role: "teacher",
    });
    expect(demotePeerRpc.ok).toBe(false);

    const demotePeerDirect = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .update({ role: "teacher" })
      .eq("id", "mem-adm-a2");
    expect(demotePeerDirect.error?.message).toMatch(/platform administrators/i);

    // 3. Admin A cannot reject Admin B
    const rejectPeerRpc = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-adm-a2",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "rejected",
    });
    expect(rejectPeerRpc.ok).toBe(false);

    // 4. Admin A cannot bypass by changing role & status together in the same UPDATE
    const combinedBypassDirect = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .update({ role: "student", status: "suspended" })
      .eq("id", "mem-adm-a2");
    expect(combinedBypassDirect.error?.message).toMatch(/platform administrators/i);

    const combinedBypassRpc = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-adm-a2",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "rejected",
      role: "teacher",
    });
    expect(combinedBypassRpc.ok).toBe(false);

    // 5. Admin A cannot delete Admin B via direct table DELETE
    const deletePeerDirect = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .delete()
      .eq("id", "mem-adm-a2");
    expect(deletePeerDirect.error?.message).toMatch(/platform administrators/i);
    expect(dbMock.memberships.find((m) => m.id === "mem-adm-a2")?.status).toBe("active");

    // 6. Self-lockout protection stays intact (Admin A cannot suspend self via RPC)
    const selfLockout = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-adm-a",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "suspended",
    });
    expect(selfLockout.ok).toBe(false);
    expect(selfLockout.error).toMatch(/cannot suspend or deactivate themselves/i);

    // 7. Admin A can still approve/suspend/delete ordinary members in Acharya, NOT in Northbridge
    const approveOrd = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-ord-student-a",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "active",
    });
    expect(approveOrd.ok).toBe(true);
    const suspendOrd = await reviewInstitutionMembership(acharyaAdminCtx, {
      membershipId: "mem-ord-student-a",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "suspended",
    });
    expect(suspendOrd.ok).toBe(true);
    const deleteOrd = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .delete()
      .eq("id", "mem-ord-student-a");
    expect(deleteOrd.error).toBeNull();
    expect(dbMock.memberships.find((m) => m.id === "mem-ord-student-a")).toBeUndefined();

    // Cross-institution ordinary member remains denied
    const crossDeleteOrd = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .delete()
      .eq("id", "mem-stu-b-pending");
    expect(crossDeleteOrd.error?.message).toMatch(/institution administrators/i);

    // 8. Platform Admin CAN modify (suspend/demote) and delete Admin B
    dbMock.setCaller("platform-admin", true);
    const platformAdminCtx = {
      userId: "platform-admin",
      institutionId: INST_ACHARYA_ID,
      campusId: null,
      institutionVerificationStatus: "verified" as const,
      memberships: [],
      isPlatformAdmin: true,
    };
    const platformModify = await reviewInstitutionMembership(platformAdminCtx, {
      membershipId: "mem-adm-a2",
      institutionId: INST_ACHARYA_ID,
      nextStatus: "suspended",
      role: "teacher",
    });
    expect(platformModify.ok).toBe(true);
    expect(dbMock.memberships.find((m) => m.id === "mem-adm-a2")?.role).toBe("teacher");
    expect(dbMock.memberships.find((m) => m.id === "mem-adm-a2")?.status).toBe("suspended");

    // Seed another peer admin to verify Platform Admin DELETE on OLD.role === 'institution_admin'
    dbMock.memberships.push({
      id: "mem-adm-a3",
      user_id: "teacher-co-admin-2",
      institution_id: INST_ACHARYA_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-12-12T00:00:00Z",
    });
    const platformDelete = await (supabaseClient.supabase as any)
      .from("institution_memberships")
      .delete()
      .eq("id", "mem-adm-a3");
    expect(platformDelete.error).toBeNull();
    expect(dbMock.memberships.find((m) => m.id === "mem-adm-a3")).toBeUndefined();
  });
});
