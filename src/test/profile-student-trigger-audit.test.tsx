// ReadySphere Milestone 6.7 · Profile, Student Data and Trigger Authorization Audit
// NOTE: These tests verify RLS policy logic, immutability triggers, and permission boundaries
// through deterministic unit/integration mocks.
// [MOCKED TEST SUITE · DOES NOT PROVE LIVE POSTGRESQL RLS BEHAVIOR]

import { describe, expect, it } from "vitest";

// ============================================================================
// Types for Multi-Institution Security Simulation
// ============================================================================

interface UserContext {
  uid: string;
  globalRole: "student" | "teacher" | "admin";
  memberships: Array<{
    institution_id: string;
    role: "student" | "teacher" | "institution_admin";
    status: "active" | "invited" | "suspended";
  }>;
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: "student" | "teacher" | "admin";
}

interface StudentProgressRow {
  id: string;
  student_id: string;
  module_id: string;
  completed: boolean;
  institution_id: string | null;
}

interface QuizResultRow {
  id: string;
  student_id: string;
  module_id: string;
  score: number;
  passed: boolean;
  institution_id: string | null;
}

interface AssignmentRow {
  id: string;
  title: string;
  teacher_id: string;
  institution_id: string | null;
}

interface EmergencyEventRow {
  id: string;
  hazard_type: string;
  status: "simulated" | "resolved" | "cancelled";
  created_by: string;
  institution_id: string | null;
}

// ============================================================================
// Simulated PostgreSQL Helper Functions (Matching exact SQL definitions)
// ============================================================================

function is_platform_admin(user: UserContext): boolean {
  return user.globalRole === "admin";
}

function is_institution_member(user: UserContext, instId: string): boolean {
  if (is_platform_admin(user)) return true;
  return user.memberships.some((m) => m.institution_id === instId && m.status === "active");
}

function is_institution_teacher_or_admin(user: UserContext, instId: string): boolean {
  if (is_platform_admin(user)) return true;
  return user.memberships.some(
    (m) =>
      m.institution_id === instId &&
      (m.role === "teacher" || m.role === "institution_admin") &&
      m.status === "active",
  );
}

function is_institution_admin(user: UserContext, instId: string): boolean {
  if (is_platform_admin(user)) return true;
  return user.memberships.some(
    (m) => m.institution_id === instId && m.role === "institution_admin" && m.status === "active",
  );
}

// ----------------------------------------------------------------------------
// Simulated Function: public.can_view_profile(p_target_id UUID)
// ----------------------------------------------------------------------------
function can_view_profile(
  user: UserContext,
  targetUserId: string,
  allUsers: UserContext[],
): boolean {
  // 1. Self profile access
  if (user.uid === targetUserId) return true;

  // 2. Platform superadmin
  if (is_platform_admin(user)) return true;

  // 3. Institutional faculty or admin viewing a member of the same institution
  const targetUser = allUsers.find((u) => u.uid === targetUserId);
  if (!targetUser) return false;

  return user.memberships.some((mViewer) => {
    if (mViewer.status !== "active") return false;
    if (mViewer.role !== "teacher" && mViewer.role !== "institution_admin") return false;

    return targetUser.memberships.some(
      (mTarget) => mTarget.institution_id === mViewer.institution_id && mTarget.status === "active",
    );
  });
}

// ----------------------------------------------------------------------------
// Simulated Student Progress INSERT & UPDATE Policy Evaluators
// ----------------------------------------------------------------------------

function canInsertStudentProgress(
  user: UserContext,
  row: StudentProgressRow,
): { allowed: boolean; error?: string } {
  // RLS WITH CHECK:
  // auth.uid() = student_id AND (
  //   institution_id IS NULL
  //   OR public.is_institution_member(institution_id)
  //   OR public.is_platform_admin()
  // )
  if (user.uid !== row.student_id) {
    return {
      allowed: false,
      error: "Unauthorized: student_id must match authenticated user",
    };
  }

  const instValid =
    row.institution_id === null ||
    is_institution_member(user, row.institution_id) ||
    is_platform_admin(user);

  if (!instValid) {
    return {
      allowed: false,
      error: "Unauthorized: student is not an active member of the specified institution",
    };
  }

  return { allowed: true };
}

function canUpdateStudentProgress(
  user: UserContext,
  oldRow: StudentProgressRow,
  newRow: StudentProgressRow,
): { allowed: boolean; error?: string } {
  // Trigger check: trg_enforce_student_progress_immutability
  if (newRow.student_id !== oldRow.student_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Record ownership cannot be transferred to another student",
    };
  }

  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Record institution affiliation cannot be changed",
    };
  }

  // RLS Policy USING (auth.uid() = student_id)
  if (user.uid !== oldRow.student_id && !is_platform_admin(user)) {
    return { allowed: false, error: "Unauthorized: cannot modify other students' records" };
  }

  // RLS Policy WITH CHECK
  if (
    user.uid !== newRow.student_id ||
    (newRow.institution_id !== null &&
      !is_institution_member(user, newRow.institution_id) &&
      !is_platform_admin(user))
  ) {
    return { allowed: false, error: "Unauthorized: policy WITH CHECK failed" };
  }

  return { allowed: true };
}

// ----------------------------------------------------------------------------
// Simulated Quiz SELECT Policy Evaluator
// ----------------------------------------------------------------------------
function canSelectQuizResults(user: UserContext, row: QuizResultRow): boolean {
  // USING:
  // auth.uid() = student_id
  // OR (institution_id IS NOT NULL AND is_institution_teacher_or_admin(institution_id))
  // OR is_platform_admin()
  if (user.uid === row.student_id) return true;
  if (is_platform_admin(user)) return true;
  if (row.institution_id !== null && is_institution_teacher_or_admin(user, row.institution_id)) {
    return true;
  }
  return false;
}

// ----------------------------------------------------------------------------
// Simulated Assignment UPDATE Evaluator (with updated 6.7 reassignment rules)
// ----------------------------------------------------------------------------
function canUpdateAssignment(
  user: UserContext,
  oldRow: AssignmentRow,
  newRow: AssignmentRow,
): { allowed: boolean; error?: string } {
  // Trigger check 1: Transfer across institutions
  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Assignment cannot be transferred to another institution",
    };
  }

  // Trigger check 2: Authorship (teacher_id) reassignment
  // Allowed if: platform_admin OR (oldRow.institution_id IS NOT NULL AND is_institution_admin(oldRow.institution_id))
  if (newRow.teacher_id !== oldRow.teacher_id) {
    const canReassign =
      is_platform_admin(user) ||
      (oldRow.institution_id !== null && is_institution_admin(user, oldRow.institution_id));

    if (!canReassign) {
      return {
        allowed: false,
        error: "Unauthorized: Assignment authorship cannot be transferred by ordinary teachers",
      };
    }
  }

  // RLS Policy USING evaluation
  const isAuthorized =
    is_platform_admin(user) ||
    (oldRow.institution_id !== null &&
      ((oldRow.teacher_id === user.uid &&
        is_institution_teacher_or_admin(user, oldRow.institution_id)) ||
        is_institution_admin(user, oldRow.institution_id))) ||
    (oldRow.institution_id === null && oldRow.teacher_id === user.uid);

  return { allowed: isAuthorized };
}

// ----------------------------------------------------------------------------
// Simulated Emergency Event UPDATE Evaluator
// ----------------------------------------------------------------------------
function canUpdateEmergencyEvent(
  user: UserContext,
  oldRow: EmergencyEventRow,
  newRow: EmergencyEventRow,
): { allowed: boolean; error?: string } {
  // Trigger check: trg_enforce_emergency_event_immutability
  if (newRow.created_by !== oldRow.created_by && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Emergency event authorship cannot be transferred",
    };
  }
  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Emergency event cannot be transferred to another institution",
    };
  }

  // RLS Policy USING evaluation:
  // (institution_id IS NOT NULL AND is_institution_teacher_or_admin(institution_id))
  // OR (institution_id IS NULL AND (created_by = auth.uid() OR is_platform_admin()))
  // OR is_platform_admin()
  const isAuthorized =
    is_platform_admin(user) ||
    (oldRow.institution_id !== null &&
      is_institution_teacher_or_admin(user, oldRow.institution_id)) ||
    (oldRow.institution_id === null && oldRow.created_by === user.uid);

  return { allowed: isAuthorized };
}

// ============================================================================
// Test Suite: Milestone 6.7 Profile, Student Data & Trigger Authorization Audit
// ============================================================================

describe("ReadySphere Milestone 6.7 · Profile, Student Data and Trigger Authorization Audit", () => {
  const instAlliance = "inst-alliance-001";
  const instDelhiTech = "inst-delhi-tech-002";

  // Test Actors
  const teacherAlliance: UserContext = {
    uid: "teacher-alliance-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "teacher", status: "active" }],
  };

  const teacherAlliance2: UserContext = {
    uid: "teacher-alliance-2-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "teacher", status: "active" }],
  };

  const adminAlliance: UserContext = {
    uid: "admin-alliance-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "institution_admin", status: "active" }],
  };

  const studentAlliance: UserContext = {
    uid: "student-alliance-id",
    globalRole: "student",
    memberships: [{ institution_id: instAlliance, role: "student", status: "active" }],
  };

  const studentAlliance2: UserContext = {
    uid: "student-alliance-2-id",
    globalRole: "student",
    memberships: [{ institution_id: instAlliance, role: "student", status: "active" }],
  };

  const teacherDelhi: UserContext = {
    uid: "teacher-delhi-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instDelhiTech, role: "teacher", status: "active" }],
  };

  const adminDelhi: UserContext = {
    uid: "admin-delhi-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instDelhiTech, role: "institution_admin", status: "active" }],
  };

  const studentDelhi: UserContext = {
    uid: "student-delhi-id",
    globalRole: "student",
    memberships: [{ institution_id: instDelhiTech, role: "student", status: "active" }],
  };

  const platformAdmin: UserContext = {
    uid: "platform-superadmin-id",
    globalRole: "admin",
    memberships: [],
  };

  const allUsers: UserContext[] = [
    teacherAlliance,
    teacherAlliance2,
    adminAlliance,
    studentAlliance,
    studentAlliance2,
    teacherDelhi,
    adminDelhi,
    studentDelhi,
    platformAdmin,
  ];

  // --------------------------------------------------------------------------
  // Audit Scenario 1: Institution A teacher cannot view Institution B student profiles
  // --------------------------------------------------------------------------
  it("Scenario 1: Institution A teacher cannot view Institution B student profiles", () => {
    // Teacher Alliance views Student Alliance (same institution -> allowed)
    expect(can_view_profile(teacherAlliance, studentAlliance.uid, allUsers)).toBe(true);

    // Teacher Alliance views Student Delhi (cross-institution -> DENIED)
    expect(can_view_profile(teacherAlliance, studentDelhi.uid, allUsers)).toBe(false);
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 2: Institution A administrator cannot view Institution B private profiles
  // --------------------------------------------------------------------------
  it("Scenario 2: Institution A administrator cannot view Institution B private profiles", () => {
    // Admin Alliance views Student Alliance (same institution -> allowed)
    expect(can_view_profile(adminAlliance, studentAlliance.uid, allUsers)).toBe(true);

    // Admin Alliance views Student Delhi (foreign institution -> DENIED)
    expect(can_view_profile(adminAlliance, studentDelhi.uid, allUsers)).toBe(false);

    // Admin Alliance views Teacher Delhi (foreign institution -> DENIED)
    expect(can_view_profile(adminAlliance, teacherDelhi.uid, allUsers)).toBe(false);
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 3: Student cannot insert progress for another institution
  // --------------------------------------------------------------------------
  it("Scenario 3: Student cannot insert progress for another institution", () => {
    // Legitimate insert: Student Alliance submits progress for Alliance
    const validProgress: StudentProgressRow = {
      id: "prog-001",
      student_id: studentAlliance.uid,
      module_id: "mod-fire-01",
      completed: true,
      institution_id: instAlliance,
    };
    const validAttempt = canInsertStudentProgress(studentAlliance, validProgress);
    expect(validAttempt.allowed).toBe(true);

    // Attack payload: Student Alliance submits progress claiming to belong to Delhi Tech
    const forgedProgress: StudentProgressRow = {
      id: "prog-002",
      student_id: studentAlliance.uid,
      module_id: "mod-fire-01",
      completed: true,
      institution_id: instDelhiTech,
    };
    const attackAttempt = canInsertStudentProgress(studentAlliance, forgedProgress);
    expect(attackAttempt.allowed).toBe(false);
    expect(attackAttempt.error).toContain("not an active member of the specified institution");
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 4: Student cannot change existing progress record's institution
  // --------------------------------------------------------------------------
  it("Scenario 4: Student cannot change existing progress record's institution or ownership", () => {
    const existingProgress: StudentProgressRow = {
      id: "prog-001",
      student_id: studentAlliance.uid,
      module_id: "mod-earthquake-01",
      completed: true,
      institution_id: instAlliance,
    };

    // Attempt 1: Student tries to transfer progress to Delhi Tech
    const transferAttempt = canUpdateStudentProgress(studentAlliance, existingProgress, {
      ...existingProgress,
      institution_id: instDelhiTech,
    });
    expect(transferAttempt.allowed).toBe(false);
    expect(transferAttempt.error).toContain("Record institution affiliation cannot be changed");

    // Attempt 2: Student tries to change ownership to another student
    const ownershipAttempt = canUpdateStudentProgress(studentAlliance, existingProgress, {
      ...existingProgress,
      student_id: studentAlliance2.uid,
    });
    expect(ownershipAttempt.allowed).toBe(false);
    expect(ownershipAttempt.error).toContain("Record ownership cannot be transferred");
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 5: Teacher cannot access another institution's quiz records
  // --------------------------------------------------------------------------
  it("Scenario 5: Teacher cannot access another institution's quiz records", () => {
    const quizDelhi: QuizResultRow = {
      id: "quiz-delhi-001",
      student_id: studentDelhi.uid,
      module_id: "mod-flood-01",
      score: 95,
      passed: true,
      institution_id: instDelhiTech,
    };

    // Teacher Delhi views Delhi student quiz -> allowed
    expect(canSelectQuizResults(teacherDelhi, quizDelhi)).toBe(true);

    // Student Delhi views own quiz -> allowed
    expect(canSelectQuizResults(studentDelhi, quizDelhi)).toBe(true);

    // Teacher Alliance attempts to view Delhi quiz -> strictly DENIED
    expect(canSelectQuizResults(teacherAlliance, quizDelhi)).toBe(false);

    // Admin Alliance attempts to view Delhi quiz -> strictly DENIED
    expect(canSelectQuizResults(adminAlliance, quizDelhi)).toBe(false);

    // Platform Superadmin can view -> allowed
    expect(canSelectQuizResults(platformAdmin, quizDelhi)).toBe(true);
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 6: Institution administrator can reassign assignment within their institution
  // --------------------------------------------------------------------------
  it("Scenario 6: Institution administrator can reassign assignment within their institution", () => {
    const assignmentAlliance: AssignmentRow = {
      id: "assign-all-001",
      title: "Cyclone Preparedness Drill",
      teacher_id: teacherAlliance.uid,
      institution_id: instAlliance,
    };

    // Ordinary peer teacher cannot take over assignment
    const peerTakeover = canUpdateAssignment(teacherAlliance2, assignmentAlliance, {
      ...assignmentAlliance,
      teacher_id: teacherAlliance2.uid,
    });
    expect(peerTakeover.allowed).toBe(false);
    expect(peerTakeover.error).toContain("cannot be transferred by ordinary teachers");

    // Institution Admin CAN reassign authorship to another teacher within the same institution
    const adminReassign = canUpdateAssignment(adminAlliance, assignmentAlliance, {
      ...assignmentAlliance,
      teacher_id: teacherAlliance2.uid,
    });
    expect(adminReassign.allowed).toBe(true);
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 7: Institution administrator cannot transfer assignment to another institution
  // --------------------------------------------------------------------------
  it("Scenario 7: Institution administrator cannot transfer assignment to another institution", () => {
    const assignmentAlliance: AssignmentRow = {
      id: "assign-all-002",
      title: "Chemical Spill Incident Simulation",
      teacher_id: teacherAlliance.uid,
      institution_id: instAlliance,
    };

    // Admin Alliance attempts to move the assignment to Delhi Tech
    const crossTransfer = canUpdateAssignment(adminAlliance, assignmentAlliance, {
      ...assignmentAlliance,
      institution_id: instDelhiTech,
    });
    expect(crossTransfer.allowed).toBe(false);
    expect(crossTransfer.error).toContain(
      "Assignment cannot be transferred to another institution",
    );
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 8: Peer teacher can resolve same-institution emergency event
  // --------------------------------------------------------------------------
  it("Scenario 8: Peer teacher can resolve same-institution emergency event", () => {
    const eventAlliance: EmergencyEventRow = {
      id: "event-all-001",
      hazard_type: "Fire Hazard Level 3",
      status: "simulated",
      created_by: teacherAlliance.uid,
      institution_id: instAlliance,
    };

    // Peer Teacher 2 in Alliance resolves the simulated event
    const peerResolve = canUpdateEmergencyEvent(teacherAlliance2, eventAlliance, {
      ...eventAlliance,
      status: "resolved",
    });
    expect(peerResolve.allowed).toBe(true);
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 9: Resolving event does not require being creator
  // --------------------------------------------------------------------------
  it("Scenario 9: Resolving event does not require being creator, but prevents authorship tampering", () => {
    const eventAlliance: EmergencyEventRow = {
      id: "event-all-002",
      hazard_type: "Earthquake Tremor Detection",
      status: "simulated",
      created_by: teacherAlliance.uid,
      institution_id: instAlliance,
    };

    // Institution Admin resolves without being creator -> allowed
    const adminResolve = canUpdateEmergencyEvent(adminAlliance, eventAlliance, {
      ...eventAlliance,
      status: "resolved",
    });
    expect(adminResolve.allowed).toBe(true);

    // But resolving user CANNOT change created_by to themselves
    const tamperCreator = canUpdateEmergencyEvent(adminAlliance, eventAlliance, {
      ...eventAlliance,
      status: "resolved",
      created_by: adminAlliance.uid, // Attempt to rewrite creator history
    });
    expect(tamperCreator.allowed).toBe(false);
    expect(tamperCreator.error).toContain("Emergency event authorship cannot be transferred");
  });

  // --------------------------------------------------------------------------
  // Audit Scenario 10: Unauthorized profile access is denied
  // --------------------------------------------------------------------------
  it("Scenario 10: Unauthorized profile access is denied (students cannot enumerate profiles)", () => {
    // Student Alliance views own profile -> allowed
    expect(can_view_profile(studentAlliance, studentAlliance.uid, allUsers)).toBe(true);

    // Student Alliance attempts to view peer Student Alliance 2 profile -> DENIED
    expect(can_view_profile(studentAlliance, studentAlliance2.uid, allUsers)).toBe(false);

    // Student Alliance attempts to view Teacher Alliance profile -> DENIED
    expect(can_view_profile(studentAlliance, teacherAlliance.uid, allUsers)).toBe(false);

    // Student Alliance attempts to view foreign Student Delhi profile -> DENIED
    expect(can_view_profile(studentAlliance, studentDelhi.uid, allUsers)).toBe(false);
  });
});
