# ReadySphere · Administrative Authentication & Teacher Provisioning Guide

**Institution:** Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)  
**System:** ReadySphere Multi-Hazard Disaster Preparedness and Response Education Platform  
**Security Standard:** PostgreSQL Row Level Security (RLS) & Supabase Role-Based Access Control (RBAC)

---

## 1. Executive Security Architecture

ReadySphere implements a zero-trust, server-enforced role-based access control system for campus safety education:

1. **Supabase Auth (`auth.users`)**: Manages identity, email verification, session tokens, and passwords using bcrypt.
2. **Public Profiles (`public.profiles`)**: Stores institutional profile details and the authoritative user `role` (`student`, `teacher`, `admin`).
3. **Database Trigger (`handle_new_user`)**: Executes automatically on `AFTER INSERT ON auth.users`. It **hardcodes the role to `'student'`**, completely ignoring any user-supplied role parameters sent in client sign-up requests.
4. **PostgreSQL Row Level Security (RLS)**: Enforces that authenticated users can only view their own profile and edit select fields (`full_name`). **Users are strictly prohibited by RLS check constraints from updating their own `role` column.**
5. **Route Guards (`src/components/auth-guard.tsx`)**: Intercept unauthenticated requests and reject role mismatches at layout routes (`/student` and `/teacher`).

---

## 2. Public Student Self-Registration vs. Faculty Provisioning

| Mechanism             | Student Accounts                            | Faculty / Teacher Accounts                               |
| :-------------------- | :------------------------------------------ | :------------------------------------------------------- |
| **Self-Registration** | Allowed via `/login` (Student Register Tab) | **STRICTLY PROHIBITED**                                  |
| **Role Assigned**     | `'student'` (via database trigger)          | `'teacher'` or `'admin'`                                 |
| **Verification**      | Student email verification link             | Institutional verification + Admin SQL/API authorization |
| **Workspace Access**  | `/student/*`                                | `/teacher/*`                                             |
| **Tamper Resistance** | Trigger ignores client metadata roles       | RLS blocks client UPDATE on `role` column                |

---

## 3. Database Schema & RLS Implementation

The canonical production database schema and policies for all seven core ReadySphere tables are maintained in [`supabase/schema.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/schema.sql):

1. `profiles`: Institutional user profiles, user role enums, display names.
2. `student_progress`: Individual lesson completion tracking across the 40-lesson curriculum.
3. `quiz_results`: Immutable assessment logs and scoring history.
4. `simulation_results`: Virtual drill completion logs and performance ratings.
5. `safety_checklists`: Hazard inspection and equipment readiness items.
6. `assignments`: Teacher-created curriculum missions and class cohort deadlines.
7. `emergency_events`: Simulated campus emergency announcements and broadcast logs.

Execute [`supabase/schema.sql`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/supabase/schema.sql) in your Supabase SQL Editor (`dashboard.supabase.com` -> Project -> SQL Editor).

---

## 4. Trusted Administrative Process for Teacher Authorisation

To protect campus drill configurations, emergency scenario parameters, and student records, teacher accounts must only be authorized by an institutional administrator.

### Step 1: Faculty Account Creation

The institutional administrator invites the faculty member or instructs them to register using their official faculty email (e.g. `faculty.firesafety@alliance.edu.in`):

1. **Option A (Admin Invite via Supabase Dashboard):**
   - Go to **Supabase Dashboard** -> **Authentication** -> **Users**.
   - Click **Invite User**.
   - Enter the teacher's official Alliance University email address.
   - An invitation email with a secure password-setup token is sent.

2. **Option B (Faculty Standard Sign-up):**
   - Faculty member registers on `/login`.
   - Their initial profile is automatically created as `'student'`.

### Step 2: Administrative Role Elevation

An institutional administrator logs into the **Supabase Dashboard** or runs a secure server-side script using the `service_role` key:

```sql
-- Promote authorized faculty member to Teacher role
UPDATE public.profiles
SET
  role = 'teacher'::public.user_role,
  updated_at = NOW()
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'faculty.firesafety@alliance.edu.in'
);
```

### Step 3: Verification & Session Update

1. The faculty member signs in at `/login` (Faculty Tab).
2. Supabase issues a session token.
3. ReadySphere fetches `public.profiles` for `auth.uid()`.
4. The application reads `role: 'teacher'`.
5. The router redirects the user to `/teacher`.
6. Any attempt by this account to access `/student` displays the role-specific redirection view.
7. Any attempt by a student to access `/teacher` displays **Access Denied · Teacher Workspace Restricted**.

---

## 5. Security Rules Enforced in Code

1. **No Client-Side Privilege Escalation**:
   - `signUpStudent` in `src/lib/auth-context.tsx` sends only `{ full_name }` in `options.data`.
   - No UI dropdown exists for role selection during registration.
2. **No Privileged Keys Exposed**:
   - `VITE_SUPABASE_PUBLISHABLE_KEY` is the public anon key.
   - The `service_role` key is strictly kept in secure backend environments and is **never** bundled in Vite frontend assets.
3. **Client RLS Enforcement**:
   - Every database query uses standard Supabase client authenticated session headers (`Authorization: Bearer <user_jwt>`).
   - Direct attempts to mutate `role` via `supabase.from('profiles').update({ role: 'teacher' })` fail with PostgreSQL RLS violation (error code `42501`).

---

## 6. Audit & Emergency Revocation

To revoke a teacher's workspace access or demote an account:

```sql
-- Demote teacher back to student
UPDATE public.profiles
SET role = 'student'::public.user_role, updated_at = NOW()
WHERE id = (SELECT id FROM auth.users WHERE email = 'faculty.firesafety@alliance.edu.in');
```

Upon their next session refresh, the user will be instantly blocked from `/teacher` with an Access Denied 403 screen.
