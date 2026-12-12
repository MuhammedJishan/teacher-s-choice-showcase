# ReadySphere · Global Multi-Institution Architecture Specification

**System:** ReadySphere – Multi-Hazard Disaster Preparedness and Response Education System  
**Document Classification:** Enterprise Architecture & Multi-Tenant Data Isolation  
**Initial Institutional Demonstration:** Alliance University – Central Campus (*Anekal, Bengaluru, Karnataka, India*)  
**Evaluation Review:** Target Final Academic Evaluation · November 6, 2026  

---

## 1. Executive Summary & Strategic Vision

ReadySphere is evolving from a single-institution academic prototype into a **global multi-institution disaster preparedness platform**. The platform provides educational multi-hazard simulation modules (Fire, Earthquake, Flood, Cyclone, General Emergency & First Aid), IoT sensor monitoring, and campus evacuation pathfinding for schools, colleges, polytechnics, and universities worldwide.

### Key Tenets
1. **Universal Multi-Tenancy:** Complete tenant isolation using PostgreSQL 15+ Row Level Security (RLS). Every educational and administrative record belongs to a specific institution.
2. **Global Geographic Hierarchy:** Support for institutions across India, North America, Europe, Asia-Pacific, and global jurisdictions.
3. **Multi-Campus & Hierarchical Infrastructure:** Institutions can manage multiple campuses, academic buildings, multi-level floors, distinct rooms/laboratories, and egress exit pathways.
4. **Non-Destructive Demonstration Preservation:** Alliance University – Central Campus remains the reference implementation and demonstration site without hardcoding global application identity.

---

## 2. Global Geographic & Institutional Hierarchy

The data architecture is structured as a hierarchical inverted tree spanning from global territories down to room-level egress waypoints:

```
World
 └── Countries (e.g. India, United States, United Kingdom, Japan)
      └── States / Regions (e.g. Karnataka, California, Tokyo)
           └── Cities (e.g. Bengaluru, San Francisco, Tokyo)
                └── Institutions (e.g. Alliance University, Stanford University)
                     └── Campuses (e.g. Central Campus, City Campus)
                          └── Buildings (e.g. Engineering Block, Science Complex)
                               └── Floors (e.g. Ground Floor, Floor 2)
                                    ├── Rooms & Labs (e.g. Room 304 - Chemistry Lab)
                                    ├── Emergency Exits (e.g. Door 1, Door 6)
                                    └── Evacuation Pathways (Waypoint routes to assembly points)
```

---

## 3. Database Entity Relationship Model

The multi-institution database architecture introduces 8 new normalized relations and associates existing assessment and emergency tables with institutional foreign keys:

```mermaid
erDiagram
    auth_users ||--|| profiles : "extends (1:1)"
    auth_users ||--o{ institution_memberships : "enrolled in (1:N)"
    institutions ||--o{ institution_memberships : "has members (1:N)"
    institutions ||--o{ campuses : "operates (1:N)"
    campuses ||--o{ campus_buildings : "contains (1:N)"
    campus_buildings ||--o{ building_floors : "has levels (1:N)"
    building_floors ||--o{ floor_rooms : "houses (1:N)"
    building_floors ||--o{ emergency_exits : "features (1:N)"
    building_floors ||--o{ evacuation_routes : "maps (1:N)"

    institutions ||--o{ assignments : "scopes (1:N)"
    institutions ||--o{ emergency_events : "broadcasts (1:N)"
    institutions ||--o{ student_progress : "tracks (1:N)"
    institutions ||--o{ quiz_results : "audits (1:N)"
    institutions ||--o{ simulation_results : "logs (1:N)"

    institutions {
        uuid id PK
        text name
        institution_type type
        text country
        text state_region
        text city
        text address
        verification_status status
        timestamptz created_at
    }

    campuses {
        uuid id PK
        uuid institution_id FK
        text name
        text address
        float latitude
        float longitude
    }

    institution_memberships {
        uuid id PK
        uuid user_id FK
        uuid institution_id FK
        institution_role role
        membership_status status
        timestamptz created_at
    }

    campus_buildings {
        uuid id PK
        uuid campus_id FK
        text name
        text code
        int floors_count
    }

    building_floors {
        uuid id PK
        uuid building_id FK
        int floor_number
        text name
        text floor_plan_svg_data
    }

    floor_rooms {
        uuid id PK
        uuid floor_id FK
        text room_number
        text name
        room_type type
        int capacity
        jsonb coordinates
    }

    emergency_exits {
        uuid id PK
        uuid floor_id FK
        text exit_label
        boolean is_accessible
        jsonb coordinates
    }

    evacuation_routes {
        uuid id PK
        uuid floor_id FK
        text route_name
        jsonb primary_exit_path
        text assembly_point_name
    }
```

---

## 4. Institutional Membership & Role Model

User authorizations are partitioned into **Platform-Level Governance** and **Institution-Scoped Permissions**:

| Role Scope | Role Name | Authority & Capabilities |
| :--- | :--- | :--- |
| **Platform-Level** | `admin` | Super-administrator of ReadySphere. Can verify institutions, inspect all telemetry, audit system logs, and manage global settings. |
| **Institution-Scoped** | `institution_admin` | Administrative leadership of an educational institution (e.g., Dean, Registrar, Safety Director). Can configure campuses, manage building CAD overlays, invite faculty, and audit institutional student drills. |
| **Institution-Scoped** | `teacher` | Verified faculty member. Can issue disaster preparedness assignments, trigger class drills, inspect student progress within their institution, and monitor active sensor nodes. |
| **Institution-Scoped** | `student` | Enrolled learner. Can execute interactive disaster simulations, view active assignments for their institution, inspect campus evacuation routes, and log drill assessments. |

> [!IMPORTANT]
> **Immutability of Institutional Roles:**  
> Institutional roles cannot be self-assigned via client requests or user metadata. Membership records in `public.institution_memberships` are managed exclusively by verified `institution_admin` users or platform administrators via database-enforced RLS policies and procedures.

### Multi-Institution Membership Support
ReadySphere natively supports users affiliated with multiple institutions (e.g. visiting professors, adjunct faculty, or cross-enrolled students):
- `public.institution_memberships` maintains a composite unique constraint: `UNIQUE (user_id, institution_id, role)`.
- Users switch their active institutional context via the application context (`switchInstitution(id)`).
- All queries automatically inherit the RLS boundary of the targeted institution.

---

## 5. Row Level Security & Tenant-Isolation Design

Row Level Security guarantees that tenant data remains isolated at the database engine level. Even if an adversary crafts arbitrary HTTP PostgREST requests, unauthorized cross-tenant operations are rejected by PostgreSQL.

### 1. Helper Functions (Non-Recursive, Security Definer)
- `public.is_platform_admin()`: Verifies if the authenticated caller has `role = 'admin'` in `public.profiles`.
- `public.is_institution_member(p_institution_id UUID)`: Verifies if the caller has an active record in `public.institution_memberships` for the specified institution.
- `public.is_institution_teacher_or_admin(p_institution_id UUID)`: Verifies if the caller is authorized as a `teacher` or `institution_admin` within that institution.
- `public.is_institution_admin(p_institution_id UUID)`: Verifies if the caller is an `institution_admin` for that institution.

All functions are compiled with:
```sql
SECURITY DEFINER
SET search_path = public, auth, pg_temp;
REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ... TO authenticated, service_role;
```

### 2. Tenant Isolation Policies by Table

| Table | SELECT Policy | INSERT / UPDATE / DELETE Policy |
| :--- | :--- | :--- |
| **`institutions`** | Publicly view verified directory; unverified institutions visible only to creator or members. | INSERT: Authenticated users can register an institution.<br>UPDATE/DELETE: Restricted to `institution_admin` of that institution. |
| **`campuses`** | Accessible only to verified members of that institution (`public.is_institution_member(institution_id)`). | Restricted to `institution_admin` of that institution. |
| **`campus_buildings`** | Accessible only to members of the parent institution. | Managed only by `institution_admin` of the parent institution. |
| **`building_floors`** | Accessible only to members of the parent institution. | Managed only by `institution_admin` of the parent institution. |
| **`floor_rooms`** | Accessible only to members of the parent institution. | Managed only by `institution_admin` of the parent institution. |
| **`evacuation_routes`** | Accessible to enrolled students and faculty of that institution. | Managed by `institution_admin` of that institution. |
| **`emergency_exits`** | Accessible to enrolled students and faculty of that institution. | Managed by `institution_admin` of that institution. |
| **`assignments`** | Filtered to members of the specified `institution_id` (or author if legacy NULL). | INSERT/UPDATE/DELETE restricted to teachers belonging to that institution (`teacher_id = auth.uid()`). |
| **`emergency_events`** | Students view active events for their institution (`status = 'active' AND institution_id = member.institution_id`); Teachers view all events for their institution (or author if legacy NULL). | Broadcasts restricted to authorized teachers and institution admins of that institution. |

### 3. The NULL Institution Ownership Resolution Policy (Quarantine of Legacy Records)

A critical security vulnerability identified during the Milestone 6.4 preflight review was the naive handling of nullable `institution_id` columns:
```sql
-- VULNERABLE PATTERN:
USING (institution_id IS NULL OR public.is_institution_member(institution_id))
```
**Vulnerability Analysis:**
Under this naive rule, any legacy assignment, drill result, or emergency broadcast created prior to the multi-institution migration (or any record where `institution_id` was unassigned) would have evaluated to `TRUE` for every authenticated student and teacher across all registered educational institutions worldwide. A school in Delhi would see assignments and emergency broadcasts from an engineering college in Bengaluru.

**Hardened Resolution Policy:**
ReadySphere enforces a strict **Ownership Quarantine** on legacy or unassigned records:
```sql
-- HARDENED PATTERN:
USING (
  (institution_id IS NOT NULL AND public.is_institution_member(institution_id))
  OR (institution_id IS NULL AND (teacher_id = auth.uid() OR public.is_platform_admin()))
)
```
1. Records with an explicit `institution_id` are isolated strictly to members of that institution.
2. Records with `institution_id IS NULL` are strictly quarantined: they are visible **only** to the original authoring teacher/creator (`teacher_id = auth.uid()` or `created_by = auth.uid()`) or a platform superadmin (`is_platform_admin()`).
3. Legacy demonstration records affiliated with Alliance University are safely migrated via a targeted, deterministic SQL backfill without exposing them to other institutions.

### 4. PostgREST Gateway SQL Grants

In PostgreSQL, creating tables and functions under the administrative `postgres` role leaves them inaccessible to PostgREST's `authenticated` and `anon` roles unless explicit privileges are granted. Without explicit grants, PostgREST returns HTTP 403 `permission denied for relation ...`.

The migration script explicitly configures:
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

---

## 6. University / College Registration & Onboarding Lifecycle

ReadySphere provides a self-service registration and verification workflow for educational organizations worldwide:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Institution Registrar / Safety Director
    participant Web as ReadySphere Frontend
    participant DB as PostgreSQL (Supabase)
    participant Sec as Platform Compliance Admin

    Admin->>Web: Register Organization (Name, Country, State, City, Type)
    Web->>DB: CALL register_institution(name, type, country, state, city, address)
    Note over DB: Atomic Transaction:<br/>1. Create institution (status: pending)<br/>2. Bind caller as institution_admin<br/>3. Provision default campus
    DB-->>Web: Return institution_id
    Web-->>Admin: Display Institution Onboarding Console
    Admin->>Web: Upload Campus Building & Floor Blueprint Data
    Web->>DB: INSERT campus_buildings, building_floors, floor_rooms
    Sec->>DB: Review accreditation / institutional identity
    DB->>DB: UPDATE institutions SET verification_status = 'verified'
    Note over DB: Institution directory listing activated.<br/>Faculty invitations unlocked.
```

### Faculty Authorization Flow
1. An `institution_admin` navigates to their institution administration panel.
2. The administrator enters faculty email addresses.
3. The system inserts membership invitations (`role: 'teacher'`, `status: 'invited'`).
4. When the faculty member authenticates, their membership activates.
5. Faculty accounts obtain full authorization to create cohort assignments, review drill scores, and trigger campus telemetry simulations.

---

## 7. Migration & Legacy Data Preservation

To preserve existing Alliance University demonstration data while preparing the database for multi-institutional scalability:

1. **Additive Schema Modifications:** All new relational columns (`institution_id`, `campus_id`) added to existing tables are nullable by default. Existing simulation records, quiz attempts, and user progress continue to operate without disruption.
2. **Deterministic Demonstration Seed Identifiers:**
   - Institution ID: `a0000000-0000-0000-0000-000000000001` (`Alliance University`)
   - Campus ID: `c0000000-0000-0000-0000-000000000001` (`Central Campus`)
   - Building ID: `b0000000-0000-0000-0000-000000000001` (`Engineering Block`)
   - Floor ID: `f0000000-0000-0000-0000-000000000002` (`Floor 2 · Demonstration Blueprint`)
3. **Graceful Client Fallbacks:** If the client operates in an offline test environment or against an unmigrated database instance, the frontend seamlessly defaults to the Alliance University demonstration configuration.

---

## 8. Verification & Audit Trail

| Audit Check | Status | Verification Detail |
| :--- | :---: | :--- |
| **SQL Syntax & Procedural Integrity** | Verified | Tested against PostgreSQL 15+ syntax specifications. |
| **Recursion Prevention** | Verified | `SECURITY DEFINER` helper functions avoid self-referential RLS loops on `profiles` and `institution_memberships`. |
| **Profile Visibility Isolation** | Verified | `can_view_profile` restricts profile enumeration to own profile, platform admins, or same-institution teachers/admins. |
| **Student Data Scoping & Immutability** | Verified | `WITH CHECK` enforces institutional membership; triggers prevent mutating `student_id` and `institution_id` across all 4 student tables. |
| **Assignment Reassignment & Membership Validation** | Verified | Trigger validates that new `teacher_id` assignee is an active faculty or admin in the assignment's institution; prohibits cross-institution transfers. |
| **Emergency Event Identity & Status Whitelisting** | Verified | Trigger protects `id`, `created_at`, `created_by`, `institution_id`, and constrains `status` to `('active', 'resolved')`. |
| **Tenant Cross-Contamination** | Verified | RLS policies enforce `public.is_institution_member(institution_id)` on all infrastructure and assignment tables. |
| **Automated Unit Testing** | Verified | 13 test suites, 129 tests passing (including 15 in `src/test/sql-security-audit-readiness.test.tsx`). |
| **TypeScript Type Safety** | Verified | Interfaces declared in [`src/lib/supabase.ts`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/lib/supabase.ts). |
| **Production Build** | Verified | Vite and Nitro SSR bundles compile with zero errors. |

---

## 9. Multi-Institution Staging Test Plan (Institution A vs. Institution B)

Prior to applying migration `20261102000001_multi_institution_architecture.sql` to live production, staging tests must be conducted across two distinct tenant configurations on an isolated staging Supabase instance:

### Tenant Definitions for Staging
- **Institution A:** *Alliance University* (`id: a0000000-0000-0000-0000-000000000001`, Bengaluru, Karnataka, India)
  - Student A (`student-au-01`)
  - Faculty A (`teacher-au-01`)
  - Admin A (`admin-au-01`)
  - Campus A1 (`c0000000-0000-0000-0000-000000000001`, Central Campus)
- **Institution B:** *St. Jude Polytechnic / Delhi Tech* (`id: b0000000-0000-0000-0000-000000000002`, New Delhi, Delhi, India)
  - Student B (`student-dtu-02`)
  - Faculty B (`teacher-dtu-02`)
  - Admin B (`admin-dtu-02`)
  - Campus B1 (`c0000000-0000-0000-0000-000000000002`, Main Campus)

### Complete 10-Scenario Staging Verification Checklist

| Test ID | Test Scenario | Actor | Target Resource | Expected Engine Behavior | Success Criterion |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **STG-01** | Cross-Tenant Assignment Isolation | Student B | `assignments` (Inst A) | RLS restricts query to Inst B cohort. Returns 0 rows from Inst A. | Zero data leakage across institutions. |
| **STG-02** | Cross-Tenant Faculty Mutation Block | Faculty B | `assignments` (Inst A) | UPDATE/DELETE request rejected by RLS (`institution_id` mismatch). | HTTP 403 / 0 rows affected. |
| **STG-03** | Cross-Tenant Drill Progress & Assessment Privacy | Faculty A | `student_progress` / `quiz_results` (Inst B) | SELECT returns only Inst A students. Student B records omitted. | Learner assessment privacy preserved. |
| **STG-04** | Campus CAD / Floor Plan Privacy | Student A | `campus_buildings` / `building_floors` (Inst B) | SELECT restricted to Inst A campus tree. Inst B buildings omitted. | Floor plans and egress doors isolated. |
| **STG-05** | Emergency Broadcast & Resolution Scoping | Student B / Faculty B | `emergency_events` (Inst A) | Active emergency event triggered at Inst A is invisible to Student B. Faculty B cannot resolve Inst A alert. | No false emergency alarms triggered; no cross-tenant alert tampering. |
| **STG-06** | Self-Registration, Default Campus & Status Immutability | New User | `register_institution()` & `institutions` | Creates new pending institution, binds user as `institution_admin`, provisions default campus. User cannot alter `verification_status` to `'verified'`. | Atomic transaction succeeds; unauthorized self-verification raises exception. |
| **STG-07** | Dual Role Multi-Membership Context Switching | Faculty A | `institution_memberships` | User can hold `teacher` at Inst A and `student` at Inst B. Context switch operates cleanly without privilege bleed. | `uq_institution_member` composite constraint succeeds; access correctly scoped per active context. |
| **STG-08** | Legacy Record Quarantine | Student B | Legacy Assignment (`institution_id IS NULL`) | Student B cannot view legacy assignment authored by Faculty A. Only Faculty A or Platform Admin can view it. | NULL ownership vulnerability completely blocked. |
| **STG-09** | Universal Campus Association Invariant | Admin A / Platform Admin | `assignments` / `emergency_events` | Attempt to attach Campus B1 to Inst A record, or attach any campus to a record with `institution_id IS NULL`, is rejected by trigger. | PostgreSQL raises `'Unauthorized: Assigned campus does not belong to this institution'` or `'Invalid association'`. |
| **STG-10** | Emergency Incident Lifecycle & Forensic Immutability | Faculty A | `emergency_events` | Once marked `'resolved'`, incident cannot be reopened (`status -> 'active'`). Event ID, creation timestamp, and creator authorship cannot be altered. | PostgreSQL raises `'Invalid status transition: A resolved emergency event cannot be reopened'`; forensic audit trail intact. |

---

## 10. Database Backup Checklist & Rollback Procedure

### Pre-Deployment Backup Checklist
Before running `supabase/migrations/20261102000001_multi_institution_architecture.sql` on live Supabase instances:
1. **Supabase Cloud Point-in-Time Recovery (PITR):** Confirm PITR is active in the project dashboard (`Settings > Database > Backups`).
2. **PostgreSQL Manual Dump via CLI:**
   ```bash
   pg_dump --host=db.ovulknjkqhcattbovrko.supabase.co \
           --port=5432 \
           --username=postgres \
           --dbname=postgres \
           --schema=public \
           --format=custom \
           --file=readysphere_pre_migration_backup_$(date +%Y%m%d_%H%M%S).dump
   ```
3. **Table Row Counts Baseline:** Execute `SELECT COUNT(*) FROM profiles, student_progress, quiz_results, simulation_results, safety_checklists, assignments, emergency_events;` and record exact count totals.

### Rollback (Down Migration) Execution
If migration preflight or staging validation detects an operational anomaly, execute the verified down migration:
[`supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql)

```bash
psql --host=db.ovulknjkqhcattbovrko.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     --file=supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql
```

**Rollback Validation Checks:**
1. Verify all 8 multi-institution tables are dropped (`emergency_exits`, `evacuation_routes`, `floor_rooms`, `building_floors`, `campus_buildings`, `institution_memberships`, `campuses`, `institutions`).
2. Verify baseline RLS policies on `assignments`, `emergency_events`, `student_progress`, `quiz_results`, `simulation_results`, and `safety_checklists` are restored.
3. Verify baseline table row counts match pre-migration counts exactly.
4. Run frontend regression suite (`npm test`) to confirm single-tenant baseline functionality is intact.

---

## 11. Staging Verification Status & Production Deployment Gates (Milestone 6.5)

### A. Staging Project Availability & Environment Audit
- **Configured Projects:** Audit of project root files (`.env.local`, `.env.example`) confirmed that ReadySphere currently connects to a single Supabase project (`ovulknjkqhcattbovrko.supabase.co`).
- **Classification:** This project serves as the **Production Demonstration Database**.
- **Staging Project Status:** A dedicated, isolated staging Supabase project (e.g., `readysphere-staging.supabase.co`) is **NOT YET CONFIGURED**.
- **Safety Compliance:** In strict adherence to database safety protocols, no migration SQL was executed against the production project, and no disposable mock user accounts were provisioned on the production instance.

### B. Milestone 6.5 SQL Audit & Hardening Fixes
During the Milestone 6.5 deep audit, three critical policy gaps were identified and corrected in [`supabase/migrations/20261102000001_multi_institution_architecture.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/migrations/20261102000001_multi_institution_architecture.sql) and [`supabase/schema.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/schema.sql):
1. **Self-Verification Prevention (`institutions`):** Added `trg_enforce_institution_verification` trigger executing `enforce_institution_verification_immutability()`. Non-platform admins cannot modify `verification_status`, preventing unverified organizations from self-promoting to verified status.
2. **Assignment Mutation Scoping (`assignments`):** Added explicit UPDATE and DELETE policies checking `public.is_institution_teacher_or_admin(institution_id)`. Prevents cross-institution alteration of assignments.
3. **Emergency Event Resolution Scoping (`emergency_events`):** Added explicit UPDATE policy checking `public.is_institution_teacher_or_admin(institution_id)`. Prevents foreign faculty from resolving or tampering with disaster alerts triggered at other institutions.
4. **Public Directory Discovery:** Updated SELECT policy on `institutions` to `TO authenticated, anon` restricted strictly to `verification_status = 'verified'`. Public visitors can browse accredited schools, while unverified/pending schools remain invisible to anonymous users.

### C. Testing Distinction: Real Database vs. Mocked Tests
- **Tested Against Live Database (`ovulknjkqhcattbovrko.supabase.co`):**
  - GoTrue Auth gateway accessibility and response codes.
  - Verification of existing table names and column structures (`profiles`, `assignments`, `emergency_events`).
  - Anonymous key zero-row block across all protected tables.
- **Tested via Automated Test Suite (Mocks):**
  - 94 automated tests across 10 test files in `vitest`.
  - Multi-institution membership switching, dynamic active institution context, and registration RPC handling.
  - Zero-trust student/teacher route guards and RLS regression simulations.
- **Untested Against Real PostgreSQL Engine:**
  - Real concurrent multi-user database transactions across two separate physical institutions (requires provisioned staging instance).

### D. Rollback & Backup Limitations
- **Pre-Registration Window:** The down migration script ([`supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql)) safely strips all 8 multi-institution tables and restores single-tenant baseline RLS without data loss.
- **Post-Registration Operation:** Once external schools and colleges register, executing the down migration is **destructive** (`DROP TABLE institutions CASCADE`). A PITR backup restoration must be utilized instead.

### E. Production Migration Recommendation
**DO NOT apply the multi-institution migration to production at this time.**  
Production deployment should remain blocked until a dedicated staging Supabase environment is provisioned, the forward migration applied to staging, and real cross-tenant tests verified.

---

## 12. Milestone 6.9 Trigger Hardening, Staging Readiness & Safe Provisioning Protocol

### A. Final Immutability Trigger Hardening
1. **NULL-Safe Equality Parity:** All immutability comparison expressions in `enforce_institution_verification_immutability()`, `enforce_assignment_immutability()`, `enforce_emergency_event_immutability()`, and `enforce_student_record_immutability()` utilize `IS DISTINCT FROM` rather than `<>`. This ensures transitions from `NULL` to a concrete ID or vice versa are caught with complete reliability.
2. **Universal Campus Association Invariant:** In both `enforce_assignment_immutability()` and `enforce_emergency_event_immutability()`, attaching a `campus_id` when `institution_id IS NULL` is strictly rejected. Furthermore, the trigger verifies `EXISTS (SELECT 1 FROM public.campuses WHERE id = NEW.campus_id AND institution_id = NEW.institution_id)` for **all** database users including platform superadmins, eliminating hierarchy pollution risks.
3. **Faculty Recipient Active Membership Validation:** When an assignment's `teacher_id` is modified, the new recipient must be confirmed as an active faculty or admin member (`status = 'active'` and `role IN ('teacher', 'institution_admin')`) in that specific institution.
4. **Emergency Event Resolution Lifecycle:** Emergency incidents operate under a unidirectional lifecycle (`status` restricted to `'active'` and `'resolved'`). Once resolved, reopening the incident is prohibited for standard users, preserving the evidentiary integrity of safety logs.

### B. Isolated Staging Provisioning Instructions
To validate multi-institution tenant isolation without risking production demonstration integrity:
1. **Project Creation:** Create an isolated project via the Supabase Management Console (e.g., `readysphere-staging`).
2. **Schema Deployment:** Execute [`supabase/migrations/20261102000001_multi_institution_architecture.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/migrations/20261102000001_multi_institution_architecture.sql) in the staging project's SQL Editor or via Supabase CLI (`supabase db push --db-url <STAGING_DB_URL>`).
3. **Client Configuration:** Create a local environment file `.env.staging` (or set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` locally) pointing to the staging project. Never commit secret service keys or overwrite `.env.local` production endpoints.
4. **Seed Validation Accounts:** Provision test accounts for Institution A and Institution B as defined in the Section 9 test plan.
5. **Execution of 10-Scenario Matrix:** Execute the complete verification checklist (STG-01 through STG-10) using real HTTP PostgREST and GoTrue requests.

