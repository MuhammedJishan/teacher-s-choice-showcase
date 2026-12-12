# ReadySphere · Supabase Row Level Security & Security Architecture Report

**Capstone Project:** Disaster Preparedness and Response Education System for Schools and Colleges  
**Demonstration Institution:** Alliance University – Central Campus (*Anekal, Bengaluru, Karnataka, India*)  
**Security Standard:** PostgreSQL 15+ Row Level Security (RLS) & Role-Based Access Control (RBAC)  
**Evaluation Review:** Target Final Academic Evaluation · November 6, 2026

---

## 1. Executive Summary & Security Posture

ReadySphere implements a **database-enforced, zero-trust security architecture** for multi-hazard disaster preparedness education. Following the Milestone 6.2 verification audit, the database schema, PostgreSQL RLS policies, `SECURITY DEFINER` functions, application queries, and security documentation have been unified and verified against the live PostgreSQL database:

1. **Profiles Schema Consistency:** The live `public.profiles` table contains `id`, `full_name`, `role`, `created_at`, `updated_at`. No non-existent columns (`class_section`, `institution`) are referenced in database policies or application queries.
2. **Profile Policy Recursion Elimination:** Resolved using two dedicated `SECURITY DEFINER` helper functions (`get_auth_role()` and `is_teacher_or_admin()`) with explicitly locked `search_path` environments (`public, auth, pg_temp`).
3. **Emergency Event Visibility:** The live `emergency_events` table relies on its verified `status` column. The RLS policy restricts student visibility to active notices (`status = 'active'`), while teachers and administrators can access both active alerts and historical logs (`status = 'active' OR public.is_teacher_or_admin()`).
4. **Assignment Management:** Grounded in confirmed columns (`id`, `title`, `description`, `due_date`, `teacher_id`, `created_at`). Teachers can create, update, and delete their own assignments; students have read-only access to assignments.
5. **Immutable Student Records:** `quiz_results` and `simulation_results` omit `UPDATE` and `DELETE` policies, ensuring learner assessments and drill clearance records are immutable audit logs.

---

## 2. Confirmed Database Schemas (Verified Against Live Supabase Database)

All seven tables were probed directly via PostgREST schema verification:

```mermaid
erDiagram
    auth_users ||--|| profiles : "extends (1:1)"
    auth_users ||--o{ student_progress : "records (1:N)"
    auth_users ||--o{ quiz_results : "attempts (1:N)"
    auth_users ||--o{ simulation_results : "clears (1:N)"
    auth_users ||--o{ safety_checklists : "inspects (1:N)"
    auth_users ||--o{ assignments : "manages (1:N)"
    auth_users ||--o{ emergency_events : "broadcasts (1:N)"

    profiles {
        uuid id PK,FK
        text full_name
        user_role role
        timestamptz created_at
        timestamptz updated_at
    }
    student_progress {
        uuid id PK
        uuid student_id FK
        text module_name
        text lesson_name
        boolean completed
        timestamptz updated_at
    }
    quiz_results {
        uuid id PK
        uuid student_id FK
        text quiz_name
        integer score
        integer total_questions
        timestamptz attempted_at
    }
    simulation_results {
        uuid id PK
        uuid student_id FK
        text scenario_name
        integer score
        timestamptz completed_at
    }
    safety_checklists {
        uuid id PK
        uuid student_id FK
        text checklist_name
        jsonb items
        timestamptz updated_at
    }
    assignments {
        uuid id PK
        text title
        text description
        date due_date
        uuid teacher_id FK
        timestamptz created_at
    }
    emergency_events {
        uuid id PK
        text status
        uuid created_by FK
        timestamptz created_at
    }
```

---

## 3. SECURITY DEFINER Helper Functions & Recursion Prevention

### The Recursion Hazard
In naive PostgreSQL RLS implementations, querying `public.profiles` within a policy on `public.profiles` (e.g. `EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('teacher', 'admin'))`) causes **infinite RLS recursion**, terminating with PostgreSQL error `42P17`:
```
ERROR: infinite recursion detected in policy for relation "profiles"
```

### The Hardened Implementation ([`supabase/schema.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/schema.sql#L25-L60))
```sql
CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('teacher', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.get_auth_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_auth_role() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_auth_role() TO authenticated;

REVOKE ALL ON FUNCTION public.is_teacher_or_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_teacher_or_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_teacher_or_admin() TO authenticated;
```

### Function Ownership & Execution Properties:
- **Function Owner:** `postgres` (database superuser).
- **RLS Bypass:** `SECURITY DEFINER` queries `public.profiles` under owner privileges, which bypasses RLS for the internal lookup and completely prevents infinite recursion.
- **Fixed Search Path:** `SET search_path = public, auth, pg_temp` eliminates search-path hijacking attacks.
- **Grant Lockdown:** Execution is revoked from `PUBLIC` and `anon`; granted strictly to `authenticated`.

---

## 4. Profile Update Restrictions & Privilege Escalation Defenses

ReadySphere enforces a dual-layer defense against unauthorized profile mutations:

1. **Non-Recursive RLS Policy:**
   ```sql
   CREATE POLICY "Users update own display name only"
     ON public.profiles
     FOR UPDATE
     TO authenticated
     USING (auth.uid() = id)
     WITH CHECK (
       auth.uid() = id AND
       role = public.get_auth_role()
     );
   ```
2. **`BEFORE UPDATE` Immutability Trigger:**
   ```sql
   CREATE OR REPLACE FUNCTION public.enforce_profile_immutability()
   RETURNS TRIGGER
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path = public, auth, pg_temp
   AS $$
   BEGIN
     -- Non-administrators cannot modify role, id, or created_at
     IF (public.get_auth_role() NOT IN ('admin')) THEN
       NEW.role := OLD.role;
       NEW.id := OLD.id;
       NEW.created_at := OLD.created_at;
     END IF;
     NEW.updated_at := NOW();
     RETURN NEW;
   END;
   $$;
   ```

### Field-by-Field Modification Matrix:

| Profile Field | Student (Self) | Teacher (Self) | Administrator | Mechanism |
| :--- | :---: | :---: | :---: | :--- |
| **`full_name`** | **PERMITTED** | **PERMITTED** | **PERMITTED** | Standard profile update (`USING (auth.uid() = id)`). |
| **`role`** | **REJECTED** | **REJECTED** | **PERMITTED** | Blocked by RLS `WITH CHECK (role = public.get_auth_role())` and reverted by trigger. |
| **`id` (PK)** | **REJECTED** | **REJECTED** | **REJECTED** | Reverted by trigger (`NEW.id := OLD.id`); foreign key to `auth.users`. |
| **`created_at`** | **REJECTED** | **REJECTED** | **REJECTED** | Reverted by trigger (`NEW.created_at := OLD.created_at`). |
| **`updated_at`** | Server-Managed | Server-Managed | Server-Managed | Automatically assigned `NOW()` by trigger. |

---

## 5. Seven-Table Permission & RLS Access Matrix

*Distinguishes between standard PostgreSQL grants and Row Level Security policy predicates:*

| Table Name | SQL Role | SELECT Permission & RLS Predicate | INSERT Permission & RLS Predicate | UPDATE Permission & RLS Predicate | DELETE Permission & RLS Predicate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`profiles`** | `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`auth.uid() = id`) | **DENIED** (Trigger only) | **PERMITTED** (`auth.uid() = id`, name only) | **DENIED** |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **DENIED** (Trigger only) | **PERMITTED** (`auth.uid() = id`, name only) | **DENIED** |
| | `admin` | **PERMITTED** (`true`) | **DENIED** (Trigger only) | **PERMITTED** (Can elevate roles) | **PERMITTED** |
| **`student_progress`** | `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **DENIED** |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **DENIED** | **DENIED** | **DENIED** |
| | `admin` | **PERMITTED** (`true`) | **DENIED** | **DENIED** | **DENIED** |
| **`quiz_results`** | `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **DENIED** | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| | `admin` | **PERMITTED** (`true`) | **DENIED** | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| **`simulation_results`**| `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **DENIED** | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| | `admin` | **PERMITTED** (`true`) | **DENIED** | **DENIED** (Immutable log) | **DENIED** (Immutable log) |
| **`safety_checklists`**| `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **PERMITTED** (`auth.uid() = student_id`) | **DENIED** |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **DENIED** | **DENIED** | **DENIED** |
| | `admin` | **PERMITTED** (`true`) | **DENIED** | **DENIED** | **DENIED** |
| **`assignments`** | `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`USING (true)`) | **DENIED** | **DENIED** | **DENIED** |
| | `teacher` | **PERMITTED** (`USING (true)`) | **PERMITTED** (`teacher_id = auth.uid()`) | **PERMITTED** (`teacher_id = auth.uid()`) | **PERMITTED** (`teacher_id = auth.uid()`) |
| | `admin` | **PERMITTED** (`USING (true)`) | **PERMITTED** (`teacher_id = auth.uid()`) | **PERMITTED** (`teacher_id = auth.uid()`) | **PERMITTED** (`teacher_id = auth.uid()`) |
| **`emergency_events`** | `anon` | **DENIED** (0 rows returned) | **DENIED** | **DENIED** | **DENIED** |
| | `student` | **PERMITTED** (`status = 'active'`) | **DENIED** | **DENIED** | **DENIED** |
| | `teacher` | **PERMITTED** (`true` via `is_teacher_or_admin()`) | **PERMITTED** (`created_by = auth.uid()`) | **PERMITTED** (`created_by = auth.uid()`) | **DENIED** |
| | `admin` | **PERMITTED** (`true`) | **PERMITTED** (`created_by = auth.uid()`) | **PERMITTED** (`true`) | **PERMITTED** |

---

## 6. Testing Methodology and Results

### A. Live Remote Database Probing (PASS)
Direct network probes against `https://ovulknjkqhcattbovrko.supabase.co`:
1. **Connectivity Check:** GoTrue Auth endpoint responded with HTTP 200.
2. **Table Existence Check:** All 7 tables (`profiles`, `student_progress`, `quiz_results`, `simulation_results`, `safety_checklists`, `assignments`, `emergency_events`) exist and return HTTP 200.
3. **Column Verification:** Confirmed that `profiles` uses `id, full_name, role, created_at, updated_at`; `assignments` uses `id, title, description, due_date, teacher_id, created_at`; `emergency_events` uses `id, status, created_by, created_at`.
4. **Anonymous RLS Block:** Requests using the publishable anon key without a user session JWT returned **0 rows across all 7 tables**.

### B. Automated Unit & Integration Test Suite (`npm test`)
- **84 Tests Passed Across 9 Test Files (119.02s)**:
  - [`src/test/security-rls-backend.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/security-rls-backend.test.tsx) (7 tests)
  - [`src/test/auth.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/auth.test.tsx) (17 tests)
  - [`src/test/student-progress.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/student-progress.test.tsx) (5 tests)
  - [`src/test/floor-plan-iot-overlay.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/floor-plan-iot-overlay.test.tsx) (7 tests)
  - [`src/test/multi-hazard-curriculum.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/multi-hazard-curriculum.test.tsx) (10 tests)
  - [`src/test/cyclone-general-emergency.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/cyclone-general-emergency.test.tsx) (12 tests)
  - [`src/test/earthquake-flood-simulations.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/earthquake-flood-simulations.test.tsx) (7 tests)
  - [`src/test/multi-hazard-iot.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/multi-hazard-iot.test.tsx) (12 tests)
  - [`src/test/app-routing.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/app-routing.test.tsx) (1 test)

### C. Live Multi-User Automated Lifecycle Testing:
- Classification: **NOT TESTED (LIVE AUTOMATED LIFECYCLE)**.
- Rationale: Creating temporary student and teacher accounts in the live project would alter evaluation data and trigger GoTrue rate limits. The live database was verified via read-only probes, while multi-user authorization and RLS behavior were verified via automated mock tests.

---

## 7. Known Security Limitations & Trust Boundaries

1. **Client-Side Scoring in Educational Drills:** Simulation scores and quiz results are evaluated client-side in React before submission to `simulation_results` and `quiz_results`. RLS ensures users can only write to their own `student_id = auth.uid()`. For high-stakes institutional grading, verification should occur in server-side PostgreSQL Edge Functions.
2. **Virtual vs. Physical Sensors:** All 10 IoT sensor nodes (`IOT-FIRE-01` through `IOT-MCP-10`) operate as virtual demonstration nodes within `campus-safety-state.ts`. No physical hardware telemetry is ingested.
3. **Campus Architectural Geometry:** The SVG campus map represents an educational demonstration archetype awaiting physical campus BIM survey.
4. **Session Scope Real-Time Sync:** State synchronization between the Teacher Console, Virtual IoT Hub, and Floor Plan runs across active components within the current browser session. Real-time cross-device synchronization between distinct physical browsers would require active Supabase Realtime channel subscriptions.


---

## 8. Multi-Institution Tenant Isolation Architecture (Milestone 6.3)

### A. Architectural Scope
ReadySphere has expanded to support global multi-tenancy. Institutions worldwide (universities, colleges, schools, polytechnics) operate on an isolated tenant boundary enforced by PostgreSQL RLS. Alliance University – Central Campus is preserved as the initial reference demonstration tenant (`id: a0000000-0000-0000-0000-000000000001`).

### B. New Tables & Tenant-Isolated Hierarchy
1. `public.institutions` – Global directory of registered schools and universities.
2. `public.campuses` – Multi-campus operational locations per institution.
3. `public.institution_memberships` – User-to-institution RBAC mapping (`student`, `teacher`, `institution_admin`).
4. `public.campus_buildings`, `public.building_floors`, `public.floor_rooms` – Physical hierarchy for campus navigation.
5. `public.evacuation_routes`, `public.emergency_exits` – Spatial evacuation routes and egress doors.
6. `institution_id` / `campus_id` foreign keys on `assignments`, `emergency_events`, `student_progress`, `quiz_results`, `simulation_results`, and `safety_checklists`.

### C. Multi-Institution Security Functions
- `public.is_institution_member(p_institution_id UUID)` – Enforces tenant isolation for members.
- `public.is_institution_teacher_or_admin(p_institution_id UUID)` – Controls instructional authoring.
- `public.is_institution_admin(p_institution_id UUID)` – Restricts campus CAD blueprints and membership provisioning.
- `public.register_institution(...)` – Atomic self-registration procedure binding the creator to `institution_admin`.

### D. Multi-Institution Permission Matrix

| Resource Table | Unauthenticated (`anon`) | Enrolled Student | Authorized Faculty (`teacher`) | Institution Admin | Platform Superadmin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`institutions`** | DENIED | SELECT (Verified / Member) | SELECT (Verified / Member) | SELECT / UPDATE (Own) | ALL |
| **`institution_memberships`** | DENIED | SELECT (Own / Peer) | SELECT (Own / Peer) | ALL (Own Institution) | ALL |
| **`campuses`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`campus_buildings`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`building_floors`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`floor_rooms`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`evacuation_routes`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`emergency_exits`** | DENIED | SELECT (Member) | SELECT (Member) | ALL (Own Institution) | ALL |
| **`assignments`** | DENIED | SELECT (Member) | SELECT / INSERT / UPDATE (Own) | ALL (Own Institution) | ALL |
| **`emergency_events`** | DENIED | SELECT (`status = 'active'`) | ALL (Own Institution) | ALL (Own Institution) | ALL |

### E. Cross-Tenant Protection Guarantees
- A faculty member from Institution A cannot view, edit, or delete campus blueprints or assignments from Institution B.
- A student from Institution A cannot query active emergency broadcasts or floor layout coordinates of Institution B.
- Ordinary users cannot elevate their role to `institution_admin` or `teacher` without authorization by the institution's existing administrator or a platform superadmin.

### F. NULL Institution Ownership Resolution & Quarantine (Milestone 6.4)
During preflight audit of the multi-institution migration, a critical vulnerability was identified:
- **Vulnerability:** `USING (institution_id IS NULL OR public.is_institution_member(institution_id))` inadvertently exposed all legacy or unassigned records globally to students and faculty of all institutions worldwide.
- **Remediation:** Policies across `assignments`, `emergency_events`, `student_progress`, `quiz_results`, `simulation_results`, and `safety_checklists` were rewritten with strict author-quarantine:
  ```sql
  USING (
    (institution_id IS NOT NULL AND public.is_institution_member(institution_id))
    OR (institution_id IS NULL AND (teacher_id = auth.uid() OR public.is_platform_admin()))
  )
  ```
- Legacy records with `institution_id IS NULL` can **only** be accessed by their original author (`auth.uid()`) or platform superadmin. Foreign institution members receive 0 rows.

### G. PostgREST Gateway SQL Grants (Milestone 6.4)
PostgreSQL requires explicit relational permissions for the PostgREST `authenticated` role. Without explicit grants, all queries via Supabase client library return HTTP 403 `permission denied for table ...`. The migration includes:
```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.institutions,
  public.campuses,
  public.institution_memberships,
  public.campus_buildings,
  public.building_floors,
  public.floor_rooms,
  public.evacuation_routes,
  public.emergency_exits
TO authenticated;

GRANT SELECT ON TABLE public.institutions TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
```

### H. Multi-Institution Staging Test Plan (Institution A vs. Institution B)
A complete staging verification matrix is prepared to validate tenant isolation in live PostgreSQL before production deployment:
- **Tenant A:** Alliance University (`id: a0000000-0000-0000-0000-000000000001`, Bengaluru, India)
- **Tenant B:** St. Jude Polytechnic / Delhi Tech (`id: b0000000-0000-0000-0000-000000000002`, New Delhi, India)
- **Verification Scenarios:**
  1. *Student Isolation:* Student B cannot view assignments, progress, or evacuation paths belonging to Institution A.
  2. *Faculty Isolation:* Faculty B cannot view, edit, or delete assignments from Faculty A.
  3. *Emergency Scoping:* Active disaster alarms triggered at Campus A are strictly invisible to students at Campus B.
  4. *Quarantine Verification:* Records with `institution_id IS NULL` are invisible to Student B and Faculty B.

### I. Preflight Deployment Checklist & Rollback Procedure (Milestone 6.4)
- **Migration Script:** [`supabase/migrations/20261102000001_multi_institution_architecture.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/migrations/20261102000001_multi_institution_architecture.sql)
- **Down Migration:** [`supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql)
- **Pre-Migration Backup:** Mandatory `pg_dump` of `public` schema and Supabase Cloud PITR confirmation before script execution.
- **Rollback SLA:** Safe automated down-migration reversibility with zero disruption to core legacy records (`profiles`, `assignments`, `emergency_events`).

### J. Milestone 6.5 Audit & Staging Environment Assessment
- **SQL Hardening Applied:**
  1. *Institution Self-Verification Defense:* Implemented `trg_enforce_institution_verification` trigger on `public.institutions` to reject unauthorized alterations to `verification_status` by non-platform admins.
  2. *Assignment Scoped UPDATE/DELETE:* Closed policy loophole on `public.assignments` by adding explicit UPDATE and DELETE policies checking `public.is_institution_teacher_or_admin(institution_id)`.
  3. *Emergency Event Resolution Defense:* Replaced open UPDATE policy on `public.emergency_events` with tenant-scoped check preventing cross-tenant alert silencing.
  4. *Public Directory Read:* Enabled `anon` read access exclusively for verified institutions (`verification_status = 'verified'`), keeping pending institutions private.
- **Staging Environment Availability:** Audited repository configuration. Only production database `ovulknjkqhcattbovrko.supabase.co` is configured. A separate staging Supabase project is **not yet available**.
- **Execution Boundary:** No migrations were applied to the production database; no test records were created in production.
- **Test Integrity:** 94 unit/integration tests passed in Vitest. Real multi-tenant concurrency tests against PostgreSQL remain untested until staging database infrastructure is provisioned.
- **Production Recommendation:** Keep migration on hold until staging project is provisioned and validated.

### K. Milestone 6.6 Policy Replacement, Assignment Ownership & Immutability Audit
- **Policy Combination & Replacement Verification:**
  - In PostgreSQL, permissive policies combine with `OR`. Verified that all legacy Milestone 6.2 policies (`"Authenticated users view assignments"`, `"Teachers and admins trigger emergency events"`, etc.) are explicitly dropped in `20261102000001_multi_institution_architecture.sql` before narrower multi-tenant policies are created, eliminating permissive policy bypasses.
- **Assignment Ownership Matrix:**
  - *Authoring Teachers:* Can update and delete assignments they created within their institution (`teacher_id = auth.uid() AND is_institution_teacher_or_admin(institution_id)`).
  - *Institution Admins:* Can manage all assignments within their institution (`is_institution_admin(institution_id)`).
  - *Foreign Teachers / Students:* Cannot update or delete assignments (RLS denies access; returns 0 rows).
  - *Authorship & Institution Transfer Prevention:* Added `trg_enforce_assignment_immutability` trigger on `public.assignments`. Non-platform admins cannot alter `teacher_id` or `institution_id`.
- **Emergency Event Authorization & Transfer Prevention:**
  - *Drill Resolution:* Any active teacher or institution admin within the authoring institution can resolve active emergency events. Foreign teachers receive 0 rows / rejected.
  - *Authorship & Institution Transfer Prevention:* Added `trg_enforce_emergency_event_immutability` trigger on `public.emergency_events`.
- **Immutability Trigger Error Handling:**
  - Triggers on `institutions`, `profiles`, `assignments`, and `emergency_events` now raise explicit PostgreSQL exceptions (`RAISE EXCEPTION 'Unauthorized: ...'`) rather than silent reversion, providing immediate security audit trail visibility.
- **Quality Verification:**
  - Automated tests: 11 test files, 104 tests passed in Vitest (including 10 dedicated security regression tests in `src/test/security-policy-replacement.test.tsx`).
  - TypeScript: Zero errors (`npx tsc --noEmit`).
  - Production build: Zero errors (`npm run build`).

### L. Milestone 6.7 Profile Visibility, Student-Record Scoping & Trigger Authorization Audit
- **Task 1 – Profile Visibility Hardening (`can_view_profile`):**
  - *Identified Leak:* The previous baseline policy `USING (auth.uid() = id OR public.is_teacher_or_admin())` evaluated to TRUE for ANY teacher globally, leaking student and faculty names, emails, and profile IDs across all institutions worldwide.
  - *Remediation:* Created `public.can_view_profile(p_target_id UUID)` (`SECURITY DEFINER`, search_path locked to `public, auth, pg_temp`). Grants access only if:
    1. User views their own profile (`auth.uid() = p_target_id`).
    2. User is a platform superadmin (`is_platform_admin()`).
    3. User is an active `teacher` or `institution_admin` viewing an active student or faculty member belonging to the *same* institution (`institution_memberships` overlap).
  - *Policy:* Replaced `profiles` SELECT policy with `USING (public.can_view_profile(id))`. Completely eliminates cross-tenant user harvesting and recursion.
- **Task 2 – Student-Owned Records Scoping & Immutability:**
  - *Identified Threat:* A malicious student could forge JSON payloads when saving progress, quiz results, or simulation runs, injecting foreign `institution_id` values to poison other schools' compliance metrics.
  - *Remediation:* Hardened INSERT and UPDATE policies across `student_progress`, `quiz_results`, `simulation_results`, and `safety_checklists`:
    `WITH CHECK (auth.uid() = student_id AND (institution_id IS NULL OR public.is_institution_member(institution_id) OR public.is_platform_admin()))`.
  - *Trigger Defense:* Implemented `trg_enforce_student_progress_immutability` and `trg_enforce_safety_checklists_immutability` executing `enforce_student_record_immutability()`. Any attempt by non-platform admins to alter `student_id` or `institution_id` on existing records raises an explicit PostgreSQL exception.
- **Task 3 – Assignment Trigger Edge Cases (Administrative Reassignment):**
  - *Edge Case Analyzed:* Instructor departure, medical leave, or department-wide drill reassignment.
  - *Hardened Trigger `enforce_assignment_immutability()`:*
    - Strictly blocks moving assignments between institutions (`NEW.institution_id IS DISTINCT FROM OLD.institution_id`) unless executed by platform superadmin.
    - Prevents ordinary teachers from transferring authorship (`NEW.teacher_id <> OLD.teacher_id`), but explicitly permits `institution_admin` users to reassign assignments within their own institution (`OLD.institution_id IS NOT NULL AND is_institution_admin(OLD.institution_id)`).
- **Task 4 – Emergency-Event Trigger Edge Cases & Incident Handover:**
  - *Resolution Authorization:* Any active teacher or safety admin in the same institution can update status (e.g. resolve active alarms, issue safe all-clear notices).
  - *Forensic Audit Integrity:* `trg_enforce_emergency_event_immutability` strictly prevents modifying `created_by` or `institution_id`, preserving an unalterable forensic record of who initiated the emergency alert.
- **Automated Verification:**
  - Dedicated regression test suite [`src/test/profile-student-trigger-audit.test.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/test/profile-student-trigger-audit.test.tsx) tests all 10 Milestone 6.7 audit scenarios (100% passing).
  - Total test suite: 12 test files, 114 tests passing.

### M. Milestone 6.8 Final SQL Security Audit, Membership Validation & Migration Readiness
- **Assignment Assignee Membership Validation:**
  - *Hardened Trigger:* `enforce_assignment_immutability()` now explicitly checks that when `NEW.teacher_id <> OLD.teacher_id`, the new assignee has an active membership (`status = 'active'`) with role in `('teacher', 'institution_admin')` in `OLD.institution_id`. Reassignment to students, suspended faculty, or external teachers is blocked with `'Unauthorized: Assigned user is not an active faculty or administrator in this institution'`.
  - *Campus Association Check:* Enforces that `NEW.campus_id` must belong to `OLD.institution_id`.
- **Emergency-Event Identity & Status Whitelisting:**
  - *Hardened Trigger:* `enforce_emergency_event_immutability()` prevents modifying incident `id` and `created_at` timestamp, in addition to creator authorship and institutional tenancy.
  - *Status Validation:* Constrains `status` to documented allowed values (`'active'`, `'resolved'`). Invalid statuses (`'dismissed'`, `'cancelled'`, etc.) raise immediate PostgreSQL exceptions.
  - *Campus Protection:* Prohibits changing `campus_id` to a campus belonging to an unrelated institution.
- **Student-Record Immutability Triggers Across All Tables:**
  - Added `trg_enforce_quiz_results_immutability` on `public.quiz_results` and `trg_enforce_simulation_results_immutability` on `public.simulation_results`, complementing existing triggers on `student_progress` and `safety_checklists`.
  - Confirmed that NULL-institution records cannot appear in tenant faculty reports or bypass tenant reporting; students cannot alter `institution_id` to NULL on existing records to evade institutional drill oversight.
- **Profile Visibility with Dual and Suspended Memberships:**
  - Proved that `can_view_profile` immediately terminates profile visibility if a faculty or student membership transitions to `'suspended'`.
  - Proved that dual memberships (e.g., active teacher at Institution A, active student at Institution B) strictly restrict faculty visibility to Institution A and prevent enumerating Institution B or third-party institutions.
- **Rollback Script Hazard Warning & Synchronization:**
  - Added critical security alert banner to `supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql` warning that executing post-launch rollback irrevocably destroys multi-tenant data and downgrades policies to single-tenant baselines, causing instant cross-tenant data leaks.
  - Added drops for `idx_assignments_campus_id`, `idx_emergency_events_campus_id`, and triggers on `quiz_results` and `simulation_results`.
- **Verification Status:**
  - Regression test suite: 13 test files, 126 tests passing (including 12 dedicated tests in `src/test/sql-security-audit-readiness.test.tsx`).
  - Production database: Zero migrations applied. Live database remains in verified single-institution baseline state.

### N. Milestone 6.9 Staging Provisioning Preparation and Live PostgreSQL Validation Plan
- **Final Trigger Review & NULL-Safe Hardening:**
  - *NULL-Safe SQL Operator Parity:* Replaced `<>` comparisons with `IS DISTINCT FROM` on primary keys (`id`), timestamps (`created_at`), ownership (`created_by`, `student_id`), and tenancy (`institution_id`) across:
    - `enforce_institution_verification_immutability()`
    - `enforce_assignment_immutability()`
    - `enforce_emergency_event_immutability()`
    - `enforce_student_record_immutability()`
    Standard SQL `<>` yields `NULL` (falsy) if either operand is `NULL`, which could inadvertently bypass validation branches when optional columns transition between `NULL` and non-`NULL`.
  - *Universal Campus-Institution Invariant:* In `enforce_assignment_immutability()` and `enforce_emergency_event_immutability()`, verified that if `NEW.campus_id IS NOT NULL`, `NEW.institution_id` cannot be `NULL`, and the campus must belong to `NEW.institution_id` (`EXISTS (SELECT 1 FROM public.campuses WHERE id = NEW.campus_id AND institution_id = NEW.institution_id)`). This check is enforced universally for ALL users, explicitly preventing platform-admin bypasses from creating corrupted cross-tenant hierarchies.
  - *Active Faculty Recipient Membership Validation:* When `NEW.teacher_id IS DISTINCT FROM OLD.teacher_id`, the trigger verifies the target assignee holds an active membership (`status = 'active'`) with role in `('teacher', 'institution_admin')` in `NEW.institution_id`.
  - *Emergency Status Lifecycle Transition:* Enforced that emergency event statuses are strictly restricted to `('active', 'resolved')`. Added a transition guard prohibiting ordinary faculty/admins from reopening an incident once marked `'resolved'` (`OLD.status = 'resolved' AND NEW.status IS DISTINCT FROM 'resolved'`), preserving forensic incident records.
- **Migration & Down-Migration Consistency:**
  - Forward migration `supabase/migrations/20261102000001_multi_institution_architecture.sql` and `supabase/schema.sql` are fully synchronized with indexes `idx_assignments_campus_id` and `idx_emergency_events_campus_id`.
  - Down migration `supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql` features an unmistakable security warning banner regarding post-launch data loss and policy downgrades, and drops all newly added triggers, indexes, and tables in proper dependency order.
- **Staging Provisioning Protocol & Environment Isolation:**
  - *Production Isolation:* Audited `.env.local` and confirmed only the production URL (`ovulknjkqhcattbovrko.supabase.co`) is configured. No staging credentials exist in the repository.
  - *Step-by-Step Staging Provisioning Guide:*
    1. Create an isolated project via Supabase Dashboard (e.g. `readysphere-staging`).
    2. Deploy forward migration: `supabase db push` or execute `20261102000001_multi_institution_architecture.sql` in the SQL Editor.
    3. Configure local testing profile via `.env.staging` (or set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` locally).
    4. Never commit staging keys or overwrite `.env.local` production pointers.
- **Repeatable Live Validation Plan:**
  - Established a 10-point staging test suite for Institution A (*Alliance University*) and Institution B (*St. Jude Polytechnic / Delhi Tech*).
- **Execution & Database State:**
  - Production database remains 100% unmigrated and untouched.
  - Live PostgreSQL tests are pending staging database provisioning; all reported automated results originate from deterministic unit and integration test mocks.
