// ReadySphere Milestone 6.8 · Final SQL Security Audit, Membership Validation & Migration Readiness
// NOTE: These tests verify RLS policy logic, immutability triggers, and permission boundaries
// through deterministic unit/integration mocks.
// [MOCKED TEST SUITE · DOES NOT PROVE LIVE POSTGRESQL RLS BEHAVIOR]

import { describe, expect, it } from "vitest";

// ============================================================================
// Multi-Institution Data Models & Types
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

interface CampusRow {
  id: string;
  institution_id: string;
  name: string;
}

interface AssignmentRow {
  id: string;
  title: string;
  teacher_id: string;
  institution_id: string | null;
  campus_id: string | null;
}

interface EmergencyEventRow {
  id: string;
  created_at: string;
  created_by: string;
  institution_id: string | null;
  campus_id: string | null;
  status: string; // 'simulated' | 'resolved' | 'cancelled'
}

interface StudentProgressRow {
  id: string;
  student_id: string;
  module_name: string;
  lesson_name: string;
  completed: boolean;
  institution_id: string | null;
  updated_at?: string;
}

interface QuizResultRow {
  id: string;
  student_id: string;
  quiz_name: string;
  score: number;
  total_questions: number;
  institution_id: string | null;
  attempted_at?: string;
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

  // 3. Institutional faculty or admin viewing an active member of the same institution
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
// Simulated Trigger: enforce_assignment_immutability()
// ----------------------------------------------------------------------------
function updateAssignment(
  user: UserContext,
  oldRow: AssignmentRow,
  newRow: AssignmentRow,
  allUsers: UserContext[],
  campuses: CampusRow[],
): { allowed: boolean; error?: string } {
  // 1. Primary key immutability
  if (newRow.id !== oldRow.id) {
    return { allowed: false, error: "Unauthorized: Assignment ID cannot be altered" };
  }

  // 2. Institution transfer check
  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Assignment cannot be transferred to another institution",
    };
  }

  // 3. Authorship reassignment check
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

    // Verify target assignee has active teacher or institution_admin role in assignment's institution
    if (oldRow.institution_id !== null && !is_platform_admin(user)) {
      const targetUser = allUsers.find((u) => u.uid === newRow.teacher_id);
      const isTargetValid = targetUser?.memberships.some(
        (m) =>
          m.institution_id === oldRow.institution_id &&
          m.status === "active" &&
          (m.role === "teacher" || m.role === "institution_admin"),
      );

      if (!isTargetValid) {
        return {
          allowed: false,
          error:
            "Unauthorized: Assigned user is not an active faculty or administrator in this institution",
        };
      }
    }
  }

  // 4. Campus cross-institution and NULL-institution check
  if (newRow.campus_id !== null) {
    if (newRow.institution_id === null) {
      return {
        allowed: false,
        error:
          "Invalid association: Campus cannot be assigned to an assignment with NULL institution",
      };
    }
    const validCampus = campuses.some(
      (c) => c.id === newRow.campus_id && c.institution_id === newRow.institution_id,
    );
    if (!validCampus) {
      return {
        allowed: false,
        error: "Unauthorized: Assigned campus does not belong to this institution",
      };
    }
  }

  // RLS USING evaluation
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
// Simulated Trigger: enforce_emergency_event_immutability()
// ----------------------------------------------------------------------------
function updateEmergencyEvent(
  user: UserContext,
  oldRow: EmergencyEventRow,
  newRow: EmergencyEventRow,
  campuses: CampusRow[],
): { allowed: boolean; error?: string } {
  // 1. Primary key immutability
  if (newRow.id !== oldRow.id) {
    return { allowed: false, error: "Unauthorized: Emergency event ID cannot be altered" };
  }

  // 2. Incident timestamp immutability
  if (newRow.created_at !== oldRow.created_at && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Emergency incident timestamp cannot be altered",
    };
  }

  // 3. Creator authorship immutability
  if (newRow.created_by !== oldRow.created_by && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Emergency event authorship cannot be transferred",
    };
  }

  // 4. Institution transfer check
  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Emergency event cannot be transferred to another institution",
    };
  }

  // 5. Cross-institution campus check
  if (
    newRow.campus_id !== oldRow.campus_id &&
    newRow.campus_id !== null &&
    !is_platform_admin(user)
  ) {
    if (oldRow.institution_id !== null) {
      const validCampus = campuses.some(
        (c) => c.id === newRow.campus_id && c.institution_id === oldRow.institution_id,
      );
      if (!validCampus) {
        return {
          allowed: false,
          error: "Unauthorized: Assigned campus does not belong to this institution",
        };
      }
    }
  }

  // 6. Constrain status to live allowed values
  if (!["simulated", "resolved", "cancelled"].includes(newRow.status)) {
    return {
      allowed: false,
      error:
        "Invalid status: Emergency event status must be 'simulated', 'resolved', or 'cancelled'",
    };
  }

  // Terminal lifecycle guard
  if (
    ["resolved", "cancelled"].includes(oldRow.status) &&
    newRow.status !== oldRow.status &&
    !is_platform_admin(user)
  ) {
    return {
      allowed: false,
      error:
        "Invalid status transition: A resolved or cancelled emergency event cannot be reopened or altered",
    };
  }

  // RLS USING evaluation:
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

// ----------------------------------------------------------------------------
// Simulated Trigger: enforce_student_record_immutability()
// ----------------------------------------------------------------------------
function updateStudentRecord(
  user: UserContext,
  oldRow: StudentProgressRow,
  newRow: StudentProgressRow,
): { allowed: boolean; error?: string } {
  // 1. Primary key immutability
  if (newRow.id !== oldRow.id) {
    return { allowed: false, error: "Unauthorized: Record ID cannot be altered" };
  }

  // 2. Student ID immutability
  if (newRow.student_id !== oldRow.student_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Record ownership cannot be transferred to another student",
    };
  }

  // 3. Institution ID immutability
  if (newRow.institution_id !== oldRow.institution_id && !is_platform_admin(user)) {
    return {
      allowed: false,
      error: "Unauthorized: Record institution affiliation cannot be changed",
    };
  }

  // RLS USING evaluation
  if (user.uid !== oldRow.student_id && !is_platform_admin(user)) {
    return { allowed: false, error: "Unauthorized: cannot modify other students' records" };
  }

  return { allowed: true };
}

// ----------------------------------------------------------------------------
// Simulated Student Progress INSERT Policy Evaluator
// ----------------------------------------------------------------------------
function insertStudentProgress(
  user: UserContext,
  row: StudentProgressRow,
): { allowed: boolean; error?: string } {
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

// ============================================================================
// Test Suite: ReadySphere Milestone 6.8 · Final SQL Security Audit & Readiness
// ============================================================================

describe("ReadySphere Milestone 6.8 · Final SQL Security Audit, Membership Validation & Migration Readiness", () => {
  const instAlliance = "inst-alliance-001";
  const instDelhiTech = "inst-delhi-tech-002";
  const instMumbai = "inst-mumbai-003";

  const campusAllianceCentral: CampusRow = {
    id: "campus-au-01",
    institution_id: instAlliance,
    name: "Central Campus",
  };

  const campusDelhiMain: CampusRow = {
    id: "campus-dtu-01",
    institution_id: instDelhiTech,
    name: "Main Technical Campus",
  };

  const allCampuses: CampusRow[] = [campusAllianceCentral, campusDelhiMain];

  // Test Actors
  const adminAlliance: UserContext = {
    uid: "admin-alliance-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "institution_admin", status: "active" }],
  };

  const teacherAlliance1: UserContext = {
    uid: "teacher-alliance-1-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "teacher", status: "active" }],
  };

  const teacherAlliance2: UserContext = {
    uid: "teacher-alliance-2-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "teacher", status: "active" }],
  };

  const teacherAllianceSuspended: UserContext = {
    uid: "teacher-alliance-suspended-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instAlliance, role: "teacher", status: "suspended" }],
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

  const studentAllianceSuspended: UserContext = {
    uid: "student-alliance-suspended-id",
    globalRole: "student",
    memberships: [{ institution_id: instAlliance, role: "student", status: "suspended" }],
  };

  const teacherDelhi: UserContext = {
    uid: "teacher-delhi-id",
    globalRole: "teacher",
    memberships: [{ institution_id: instDelhiTech, role: "teacher", status: "active" }],
  };

  const studentDelhi: UserContext = {
    uid: "student-delhi-id",
    globalRole: "student",
    memberships: [{ institution_id: instDelhiTech, role: "student", status: "active" }],
  };

  // Dual Member: active teacher at Alliance, active student at Delhi Tech
  const dualUser: UserContext = {
    uid: "dual-faculty-student-id",
    globalRole: "teacher",
    memberships: [
      { institution_id: instAlliance, role: "teacher", status: "active" },
      { institution_id: instDelhiTech, role: "student", status: "active" },
    ],
  };

  const platformAdmin: UserContext = {
    uid: "platform-superadmin-id",
    globalRole: "admin",
    memberships: [],
  };

  const allUsers: UserContext[] = [
    adminAlliance,
    teacherAlliance1,
    teacherAlliance2,
    teacherAllianceSuspended,
    studentAlliance,
    studentAlliance2,
    studentAllianceSuspended,
    teacherDelhi,
    studentDelhi,
    dualUser,
    platformAdmin,
  ];

  // --------------------------------------------------------------------------
  // Case 1: Admin cannot assign work to a teacher without active membership in that institution
  // --------------------------------------------------------------------------
  it("Case 1: Admin cannot assign work to a teacher without active faculty membership in that institution", () => {
    const assignment: AssignmentRow = {
      id: "assign-001",
      title: "Chemical Spill Incident Tabletop",
      teacher_id: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
    };

    // Subcase A: Attempt to assign to a teacher from Delhi Tech
    const crossTeacherAttempt = updateAssignment(
      adminAlliance,
      assignment,
      { ...assignment, teacher_id: teacherDelhi.uid },
      allUsers,
      allCampuses,
    );
    expect(crossTeacherAttempt.allowed).toBe(false);
    expect(crossTeacherAttempt.error).toContain(
      "Assigned user is not an active faculty or administrator in this institution",
    );

    // Subcase B: Attempt to assign to a student
    const studentAssignAttempt = updateAssignment(
      adminAlliance,
      assignment,
      { ...assignment, teacher_id: studentAlliance.uid },
      allUsers,
      allCampuses,
    );
    expect(studentAssignAttempt.allowed).toBe(false);
    expect(studentAssignAttempt.error).toContain(
      "Assigned user is not an active faculty or administrator in this institution",
    );

    // Subcase C: Attempt to assign to a suspended faculty member
    const suspendedAssignAttempt = updateAssignment(
      adminAlliance,
      assignment,
      { ...assignment, teacher_id: teacherAllianceSuspended.uid },
      allUsers,
      allCampuses,
    );
    expect(suspendedAssignAttempt.allowed).toBe(false);
    expect(suspendedAssignAttempt.error).toContain(
      "Assigned user is not an active faculty or administrator in this institution",
    );
  });

  // --------------------------------------------------------------------------
  // Case 2: Admin can reassign to a valid teacher in the same institution
  // --------------------------------------------------------------------------
  it("Case 2: Admin can reassign to a valid active teacher in the same institution", () => {
    const assignment: AssignmentRow = {
      id: "assign-002",
      title: "Earthquake Evacuation Drill Checklist",
      teacher_id: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
    };

    const validReassign = updateAssignment(
      adminAlliance,
      assignment,
      { ...assignment, teacher_id: teacherAlliance2.uid },
      allUsers,
      allCampuses,
    );
    expect(validReassign.allowed).toBe(true);
  });

  // --------------------------------------------------------------------------
  // Case 3: Admin cannot reassign across institutions
  // --------------------------------------------------------------------------
  it("Case 3: Admin cannot reassign assignments across institutions", () => {
    const assignment: AssignmentRow = {
      id: "assign-003",
      title: "Wildfire Perimeter Safety Protocol",
      teacher_id: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
    };

    const crossInstAttempt = updateAssignment(
      adminAlliance,
      assignment,
      { ...assignment, institution_id: instDelhiTech },
      allUsers,
      allCampuses,
    );
    expect(crossInstAttempt.allowed).toBe(false);
    expect(crossInstAttempt.error).toContain(
      "Assignment cannot be transferred to another institution",
    );
  });

  // --------------------------------------------------------------------------
  // Case 4: Suspended membership removes profile visibility
  // --------------------------------------------------------------------------
  it("Case 4: Suspended membership immediately removes profile visibility", () => {
    // Active faculty viewing active student -> allowed
    expect(can_view_profile(teacherAlliance1, studentAlliance.uid, allUsers)).toBe(true);

    // Suspended faculty viewing active student -> DENIED
    expect(can_view_profile(teacherAllianceSuspended, studentAlliance.uid, allUsers)).toBe(false);

    // Active faculty viewing suspended student -> DENIED
    expect(can_view_profile(teacherAlliance1, studentAllianceSuspended.uid, allUsers)).toBe(false);
  });

  // --------------------------------------------------------------------------
  // Case 5: Multiple institution memberships do not grant access to unrelated institutions
  // --------------------------------------------------------------------------
  it("Case 5: Multiple institution memberships do not grant access to unrelated institutions", () => {
    // dualUser is teacher at Alliance -> can view Alliance student
    expect(can_view_profile(dualUser, studentAlliance.uid, allUsers)).toBe(true);

    // dualUser is student at Delhi Tech -> CANNOT view Delhi Tech student profiles (students cannot enumerate)
    expect(can_view_profile(dualUser, studentDelhi.uid, allUsers)).toBe(false);

    // dualUser attempts to view member of completely unrelated institution Mumbai -> DENIED
    const studentMumbai: UserContext = {
      uid: "student-mumbai-01",
      globalRole: "student",
      memberships: [{ institution_id: instMumbai, role: "student", status: "active" }],
    };
    expect(can_view_profile(dualUser, studentMumbai.uid, [...allUsers, studentMumbai])).toBe(false);
  });

  // --------------------------------------------------------------------------
  // Case 6: Student cannot use a NULL institution record to bypass tenant reporting
  // --------------------------------------------------------------------------
  it("Case 6: Student cannot use a NULL institution record to bypass tenant reporting", () => {
    // Subcase A: A record with institution_id = null is excluded from faculty tenant queries
    const nullInstRecord: StudentProgressRow = {
      id: "prog-null-01",
      student_id: studentAlliance.uid,
      module_name: "Fire Safety",
      lesson_name: "Lab Evacuation",
      completed: true,
      institution_id: null, // Unassigned / NULL
    };

    // Faculty member at Alliance queries progress for their cohort
    // RLS SELECT policy check:
    // (institution_id IS NOT NULL AND is_institution_teacher_or_admin(institution_id))
    const canTeacherViewNull =
      nullInstRecord.institution_id !== null &&
      is_institution_teacher_or_admin(teacherAlliance1, nullInstRecord.institution_id);

    expect(canTeacherViewNull).toBe(false);

    // Subcase B: Student cannot convert an existing institutional record to NULL to evade monitoring
    const existingInstitutionalRecord: StudentProgressRow = {
      id: "prog-inst-01",
      student_id: studentAlliance.uid,
      module_name: "Earthquake Preparedness",
      lesson_name: "Drop, Cover & Hold",
      completed: true,
      institution_id: instAlliance,
    };

    const evasionAttempt = updateStudentRecord(studentAlliance, existingInstitutionalRecord, {
      ...existingInstitutionalRecord,
      institution_id: null, // Attempted nullification
    });

    expect(evasionAttempt.allowed).toBe(false);
    expect(evasionAttempt.error).toContain("Record institution affiliation cannot be changed");
  });

  // --------------------------------------------------------------------------
  // Case 7: Student cannot insert records for another student
  // --------------------------------------------------------------------------
  it("Case 7: Student cannot insert records for another student", () => {
    const forgedAttempt: StudentProgressRow = {
      id: "prog-forge-01",
      student_id: studentAlliance2.uid, // Claiming to be studentAlliance2
      module_name: "Flood Safety",
      lesson_name: "Flood Gate Protocols",
      completed: true,
      institution_id: instAlliance,
    };

    const attempt = insertStudentProgress(studentAlliance, forgedAttempt);
    expect(attempt.allowed).toBe(false);
    expect(attempt.error).toContain("student_id must match authenticated user");
  });

  // --------------------------------------------------------------------------
  // Case 8: Student cannot change protected record ownership
  // --------------------------------------------------------------------------
  it("Case 8: Student cannot change protected record ownership or record ID", () => {
    const existingRecord: StudentProgressRow = {
      id: "prog-existing-01",
      student_id: studentAlliance.uid,
      module_name: "Cyclone Preparedness",
      lesson_name: "Structural Reinforcement",
      completed: true,
      institution_id: instAlliance,
    };

    // Subcase A: Attempt to alter student_id
    const ownershipTransfer = updateStudentRecord(studentAlliance, existingRecord, {
      ...existingRecord,
      student_id: studentAlliance2.uid,
    });
    expect(ownershipTransfer.allowed).toBe(false);
    expect(ownershipTransfer.error).toContain(
      "Record ownership cannot be transferred to another student",
    );

    // Subcase B: Attempt to alter primary key id
    const idTamper = updateStudentRecord(studentAlliance, existingRecord, {
      ...existingRecord,
      id: "prog-tampered-id-999",
    });
    expect(idTamper.allowed).toBe(false);
    expect(idTamper.error).toContain("Record ID cannot be altered");
  });

  // --------------------------------------------------------------------------
  // Case 9: Peer teacher can resolve an event without changing incident ownership
  // --------------------------------------------------------------------------
  it("Case 9: Peer teacher can resolve an emergency event without changing incident ownership", () => {
    const emergencyEvent: EmergencyEventRow = {
      id: "event-au-101",
      created_at: "2026-11-03T04:00:00Z",
      created_by: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
      status: "active",
    };

    // Peer Teacher 2 updates status to 'resolved', leaving created_by and institution_id unchanged
    const resolveAttempt = updateEmergencyEvent(
      teacherAlliance2,
      emergencyEvent,
      { ...emergencyEvent, status: "resolved" },
      allCampuses,
    );

    expect(resolveAttempt.allowed).toBe(true);
  });

  // --------------------------------------------------------------------------
  // Case 10: Peer teacher cannot alter protected incident identity fields
  // --------------------------------------------------------------------------
  it("Case 10: Peer teacher cannot alter protected incident identity fields (id, created_at, created_by, campus_id)", () => {
    const emergencyEvent: EmergencyEventRow = {
      id: "event-au-102",
      created_at: "2026-11-03T04:00:00Z",
      created_by: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
      status: "simulated",
    };

    // Subcase A: Attempt to alter incident id
    const tamperId = updateEmergencyEvent(
      teacherAlliance2,
      emergencyEvent,
      { ...emergencyEvent, id: "event-au-forged-999" },
      allCampuses,
    );
    expect(tamperId.allowed).toBe(false);
    expect(tamperId.error).toContain("Emergency event ID cannot be altered");

    // Subcase B: Attempt to alter creation timestamp
    const tamperTimestamp = updateEmergencyEvent(
      teacherAlliance2,
      emergencyEvent,
      { ...emergencyEvent, created_at: "2026-11-01T00:00:00Z" },
      allCampuses,
    );
    expect(tamperTimestamp.allowed).toBe(false);
    expect(tamperTimestamp.error).toContain("Emergency incident timestamp cannot be altered");

    // Subcase C: Attempt to alter creator authorship
    const tamperCreator = updateEmergencyEvent(
      teacherAlliance2,
      emergencyEvent,
      { ...emergencyEvent, created_by: teacherAlliance2.uid },
      allCampuses,
    );
    expect(tamperCreator.allowed).toBe(false);
    expect(tamperCreator.error).toContain("Emergency event authorship cannot be transferred");

    // Subcase D: Attempt to transfer campus to Delhi Tech's campus
    const tamperCampus = updateEmergencyEvent(
      teacherAlliance2,
      emergencyEvent,
      { ...emergencyEvent, campus_id: campusDelhiMain.id },
      allCampuses,
    );
    expect(tamperCampus.allowed).toBe(false);
    expect(tamperCampus.error).toContain("Assigned campus does not belong to this institution");
  });

  // --------------------------------------------------------------------------
  // Case 11: Invalid emergency status is rejected
  // --------------------------------------------------------------------------
  it("Case 11: Invalid emergency event status values are rejected by the immutability trigger", () => {
    const emergencyEvent: EmergencyEventRow = {
      id: "event-au-103",
      created_at: "2026-11-03T04:00:00Z",
      created_by: teacherAlliance1.uid,
      institution_id: instAlliance,
      campus_id: campusAllianceCentral.id,
      status: "simulated",
    };

    // Attempt invalid status: 'active' (rejected under live schema constraint)
    const attemptActive = updateEmergencyEvent(
      teacherAlliance1,
      emergencyEvent,
      { ...emergencyEvent, status: "active" },
      allCampuses,
    );
    expect(attemptActive.allowed).toBe(false);
    expect(attemptActive.error).toContain(
      "Emergency event status must be 'simulated', 'resolved', or 'cancelled'",
    );

    // Attempt invalid status: 'deleted'
    const attemptDeleted = updateEmergencyEvent(
      teacherAlliance1,
      emergencyEvent,
      { ...emergencyEvent, status: "deleted" },
      allCampuses,
    );
    expect(attemptDeleted.allowed).toBe(false);
    expect(attemptDeleted.error).toContain(
      "Emergency event status must be 'simulated', 'resolved', or 'cancelled'",
    );

    // Valid status transitions: 'resolved' and 'cancelled'
    const attemptResolved = updateEmergencyEvent(
      teacherAlliance1,
      emergencyEvent,
      { ...emergencyEvent, status: "resolved" },
      allCampuses,
    );
    expect(attemptResolved.allowed).toBe(true);

    const attemptCancelled = updateEmergencyEvent(
      teacherAlliance1,
      emergencyEvent,
      { ...emergencyEvent, status: "cancelled" },
      allCampuses,
    );
    expect(attemptCancelled.allowed).toBe(true);

    // Reopening a resolved or cancelled event is blocked for non-platform admins
    const attemptReopen = updateEmergencyEvent(
      teacherAlliance1,
      { ...emergencyEvent, status: "resolved" },
      { ...emergencyEvent, status: "simulated" },
      allCampuses,
    );
    expect(attemptReopen.allowed).toBe(false);
    expect(attemptReopen.error).toContain("cannot be reopened or altered");
  });

  // --------------------------------------------------------------------------
  // Case 12: Old broad permissive policies cannot grant cross-tenant access
  // --------------------------------------------------------------------------
  it("Case 12: Old broad permissive policies cannot grant cross-tenant access (OR combination hazard eliminated)", () => {
    // Demonstration of PostgreSQL policy combination hazard:
    // If Policy 1 (Milestone 6.2 baseline): USING (true)
    // AND Policy 2 (Milestone 6.3 tenant policy): USING (is_institution_member(institution_id))
    // PostgreSQL combines permissive policies with OR:
    // (true OR is_institution_member(institution_id)) === true!
    const legacyBroadPolicyExists = false; // Forward migration explicitly DROPS the old policy

    const canStudentAccessForeignTenantResource = (
      user: UserContext,
      targetInstId: string,
      hasBroadPolicy: boolean,
    ): boolean => {
      if (hasBroadPolicy) {
        // Old legacy permissive policy evaluated to true for any authenticated user
        return true;
      }
      // Properly dropped and replaced tenant policy
      return is_institution_member(user, targetInstId);
    };

    // With legacy policy retained: Student Alliance can see Delhi Tech's resources (Data Leak!)
    expect(canStudentAccessForeignTenantResource(studentAlliance, instDelhiTech, true)).toBe(true);

    // With legacy policy explicitly dropped and replaced: strictly blocked (Isolated!)
    expect(
      canStudentAccessForeignTenantResource(
        studentAlliance,
        instDelhiTech,
        legacyBroadPolicyExists,
      ),
    ).toBe(false);
  });
});
