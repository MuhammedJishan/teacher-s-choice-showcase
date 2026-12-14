import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { describe, test, expect, beforeAll, afterAll } from 'vitest';

// Environment variables must be set before running the tests
const SUPABASE_URL = process.env['NEXT_PUBLIC_SUPABASE_URL'] as string;
const SERVICE_ROLE_KEY = process.env['SUPABASE_SERVICE_ROLE_KEY'] as string;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error('Both NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars must be set');
}

// Service role client for setup / teardown
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

// Helper to create a Supabase auth user and return its JWT
async function createTestUser(email: string, password: string, metadata: any = {}): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: metadata,
  });
  if (error) throw error;
  // Generate a JWT for the user via the authentication API
  const { data: tokenData, error: tokenError } = await admin.auth.signInWithPassword({ email, password });
  if (tokenError) throw tokenError;
  return tokenData.session?.access_token as string;
}

// Helper to delete a user by email (service role)
async function deleteTestUserByEmail(email: string) {
  const { data, error } = await admin.auth.admin.listUsers();
  if (error) throw error;
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) {
    const { error: delError } = await admin.auth.admin.deleteUser(user.id);
    if (delError) throw delError;
  }
}

// Helper to execute a query as a specific user
function clientFor(accessToken: string): SupabaseClient {
  return createClient(SUPABASE_URL, accessToken);
}

// Runtime test matrix definition
type TestCase = {
  id: string;
  description: string;
  userEmail: string;
  userPassword: string;
  setup?: (client: SupabaseClient) => Promise<void>;
  operation: (client: SupabaseClient) => Promise<void>;
  expectPass: boolean; // true = should succeed, false = should be blocked by RLS
};

const testCases: TestCase[] = [
  // T-01: Unaffiliated student should NOT read another student's progress
  {
    id: 'T-01',
    description: 'Unaffiliated student cannot read other student progress',
    userEmail: 'unaff_student@example.com',
    userPassword: 'Password1!',
    operation: async (client) => {
      await client.from('student_progress').select('*').eq('student_id', 'some-other-id');
    },
    expectPass: false,
  },
  // T-02: Student belonging to Institution A, Campus A1 can read own progress
  {
    id: 'T-02',
    description: 'Student can read own progress within own campus',
    userEmail: 'student_a1@example.com',
    userPassword: 'Password1!',
    setup: async (client) => {
      // Assume student A1 already exists in the fixture data; if not, create a dummy row
    },
    operation: async (client) => {
      const { data, error } = await client
        .from('student_progress')
        .select('*')
        .eq('student_id', (await client.auth.getUser()).data.user?.id);
      if (error) throw error;
    },
    expectPass: true,
  },
  // T-03: Student A1 cannot update progress of student from Institution B
  {
    id: 'T-03',
    description: 'Student cannot update progress of student from another institution',
    userEmail: 'student_a1@example.com',
    userPassword: 'Password1!',
    operation: async (client) => {
      const otherStudentId = 'some-b-student-id';
      await client.from('student_progress').update({ status: 'completed' }).eq('student_id', otherStudentId);
    },
    expectPass: false,
  },
  // T-04: Teacher of Institution A can read progress of students in own campus
  {
    id: 'T-04',
    description: 'Teacher can read progress of students in own campus',
    userEmail: 'teacher_a@example.com',
    userPassword: 'Password1!',
    operation: async (client) => {
      await client.from('student_progress').select('*').eq('institution_id', 'inst_a');
    },
    expectPass: true,
  },
  // T-05: Teacher cannot read progress of students from another campus within same institution if not permitted
  {
    id: 'T-05',
    description: 'Teacher cannot read progress of students on a different campus when policy restricts',
    userEmail: 'teacher_a@example.com',
    userPassword: 'Password1!',
    operation: async (client) => {
      await client.from('student_progress').select('*').eq('campus_id', 'campus_b');
    },
    expectPass: false,
  },
  // T-06: Platform admin can read any progress record
  {
    id: 'T-06',
    description: 'Platform admin can read any student progress',
    userEmail: 'platform_admin@example.com',
    userPassword: 'Password1!',
    operation: async (client) => {
      await client.from('student_progress').select('*').limit(1);
    },
    expectPass: true,
  },
  // Additional tests can be added following the same pattern – covering INSERT, UPDATE, DELETE on safety_checklists, simulation_results, etc.
];

// Helper to evaluate RLS result
async function expectRlsResult(promise: Promise<any>, shouldPass: boolean, testId: string) {
  try {
    const result = await promise;
    if (shouldPass) {
      // For SELECT queries, Supabase returns data + error === null
      expect(result.error).toBeNull();
    } else {
      // Expect an error with code 42501 (RLS) or 403
      expect(result.error).not.toBeNull();
      const code = result.error?.code?.toString() ?? '';
      expect(['42501', '403']).toContain(code);
    }
  } catch (e: any) {
    if (shouldPass) {
      throw e; // unexpected failure
    } else {
      // Expected failure, ensure it's RLS related
      expect(e.message).toMatch(/RLS|permission/i);
    }
  }
}

// Global resources to cleanup after all tests
const createdUsers: { email: string; password: string }[] = [];

beforeAll(async () => {
  // Create Institution B and Campus B for cross‑institution tests
  const adminClient = admin;
  // Insert Institution B if not exists
  const { data: instData, error: instErr } = await adminClient.from('institutions').upsert({
    id: 'inst_b',
    name: 'Institution B',
    domain: 'instb.example.com',
  }, { onConflict: 'id' });
  if (instErr) throw instErr;
  // Insert Campus B
  const { error: campusErr } = await adminClient.from('campuses').upsert({
    id: 'campus_b',
    institution_id: 'inst_b',
    name: 'Campus B',
    status: 'active',
  }, { onConflict: 'id' });
  if (campusErr) throw campusErr;
});

afterAll(async () => {
  // Cleanup test auth users
  for (const u of createdUsers) {
    await deleteTestUserByEmail(u.email);
  }
  // Optionally delete Institution B and Campus B (service role)
  await admin.from('campuses').delete().eq('id', 'campus_b');
  await admin.from('institutions').delete().eq('id', 'inst_b');
});

describe('Runtime RLS verification', () => {
  for (const tc of testCases) {
    test(`${tc.id}: ${tc.description}`, async () => {
      // Create or reuse user JWT
      const token = await createTestUser(tc.userEmail, tc.userPassword);
      createdUsers.push({ email: tc.userEmail, password: tc.userPassword });
      const client = clientFor(token);

      if (tc.setup) {
        await tc.setup(client);
      }

      // Capture the raw supabase query promise to inspect error
      const queryPromise = tc.operation(client);
      await expectRlsResult(queryPromise, tc.expectPass, tc.id);
    });
  }
});
