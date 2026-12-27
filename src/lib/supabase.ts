import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type UserRole = "student" | "teacher" | "admin";

export type InstitutionType =
  "school" | "college" | "university" | "polytechnic" | "vocational" | "other_educational";

export type InstitutionRole = "student" | "teacher" | "institution_admin";

export type VerificationStatus = "pending" | "verified" | "rejected";

export type MembershipStatus = "active" | "invited" | "suspended" | "pending" | "rejected";

export type RoomType =
  | "classroom"
  | "laboratory"
  | "office"
  | "auditorium"
  | "library"
  | "cafeteria"
  | "utility"
  | "restroom"
  | "other";

export interface Institution {
  id: string;
  name: string;
  institution_type: InstitutionType;
  country: string;
  state_region: string;
  city: string;
  address?: string | null;
  verification_status: VerificationStatus;
  created_at?: string;
  created_by?: string | null;
}

export interface Campus {
  id: string;
  institution_id: string;
  name: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  archived_at?: string | null;
  archived_by?: string | null;
  created_at?: string;
  created_by?: string | null;
}

export interface InstitutionMembership {
  id: string;
  user_id: string;
  institution_id: string;
  campus_id?: string | null;
  role: InstitutionRole;
  status: MembershipStatus;
  institution?: Institution | null;
  campus?: Campus | null;
  campusArchived?: boolean;
  campusUnavailable?: boolean;
  created_at?: string;
  created_by?: string | null;
  updated_at?: string;
}

export interface CampusBuilding {
  id: string;
  campus_id: string;
  name: string;
  code?: string | null;
  floors_count: number;
  created_at?: string;
}

export interface BuildingFloor {
  id: string;
  building_id: string;
  floor_number: number;
  name: string;
  floor_plan_svg_data?: string | null;
  created_at?: string;
}

export interface FloorRoom {
  id: string;
  floor_id: string;
  room_number: string;
  name: string;
  room_type: RoomType;
  capacity?: number | null;
  coordinates?: Record<string, unknown> | null;
  created_at?: string;
}

export interface EvacuationRoute {
  id: string;
  floor_id: string;
  route_name: string;
  description?: string | null;
  primary_exit_path?: Record<string, unknown> | null;
  secondary_exit_path?: Record<string, unknown> | null;
  assembly_point_name?: string | null;
  created_at?: string;
}

export interface EmergencyExit {
  id: string;
  floor_id: string;
  exit_label: string;
  is_accessible: boolean;
  coordinates?: Record<string, unknown> | null;
  created_at?: string;
}

export interface UserProfile {
  id: string;
  email?: string | undefined;
  full_name: string;
  role: UserRole;
  institution?: string | undefined;
  institution_id?: string | undefined;
  active_institution_id?: string | undefined;
  memberships?: InstitutionMembership[] | undefined;
  created_at?: string | undefined;
  updated_at?: string | undefined;
}

// Canonical Demonstration IDs for Acharya Demonstration Institution
export const ACHARYA_DEMO_INSTITUTION_ID = "a0000000-0000-0000-0000-000000000001";
export const ACHARYA_DEMO_CAMPUS_ID = "c0000000-0000-0000-0000-000000000001";
export const ACHARYA_DEMO_BUILDING_ID = "b0000000-0000-0000-0000-000000000001";
export const ACHARYA_DEMO_FLOOR_ID = "f0000000-0000-0000-0000-000000000002";

/** @deprecated Legacy alias preserved for historical migration compatibility tests. */
export const ALLIANCE_DEMO_INSTITUTION_ID = ACHARYA_DEMO_INSTITUTION_ID;
/** @deprecated Legacy alias preserved for historical migration compatibility tests. */
export const ALLIANCE_DEMO_CAMPUS_ID = ACHARYA_DEMO_CAMPUS_ID;
/** @deprecated Legacy alias preserved for historical migration compatibility tests. */
export const ALLIANCE_DEMO_BUILDING_ID = ACHARYA_DEMO_BUILDING_ID;
/** @deprecated Legacy alias preserved for historical migration compatibility tests. */
export const ALLIANCE_DEMO_FLOOR_ID = ACHARYA_DEMO_FLOOR_ID;

export const DEFAULT_DEMO_INSTITUTION: Institution = {
  id: ACHARYA_DEMO_INSTITUTION_ID,
  name: "Acharya",
  institution_type: "university",
  country: "India",
  state_region: "Karnataka",
  city: "Bengaluru",
  address: "Acharya Campus Road, Soladevanahalli, Bengaluru, Karnataka",
  verification_status: "verified",
};

export const DEFAULT_DEMO_CAMPUS: Campus = {
  id: ACHARYA_DEMO_CAMPUS_ID,
  institution_id: ACHARYA_DEMO_INSTITUTION_ID,
  name: "Acharya Central Campus",
  address: "Soladevanahalli, Bengaluru, Karnataka",
  latitude: 13.0846,
  longitude: 77.4844,
};

// Unassigned Institutional Profile (when authenticated user has no verified membership)
export const UNASSIGNED_INSTITUTION_ID = "00000000-0000-0000-0000-000000000000";
export const UNASSIGNED_CAMPUS_ID = "00000000-0000-0000-0000-000000000000";

export const UNASSIGNED_INSTITUTION: Institution = {
  id: UNASSIGNED_INSTITUTION_ID,
  name: "No Institutional Affiliation",
  institution_type: "other_educational",
  country: "Unassigned",
  state_region: "Unassigned",
  city: "Unassigned",
  address: null,
  verification_status: "pending",
};

export const UNASSIGNED_CAMPUS: Campus = {
  id: UNASSIGNED_CAMPUS_ID,
  institution_id: UNASSIGNED_INSTITUTION_ID,
  name: "Unassigned Campus",
  address: null,
};

export interface SupabaseDiagnostics {
  hasUrl: boolean;
  hasKey: boolean;
  isConfigured: boolean;
}

export type SupabaseConnectionCategory =
  "missing_env" | "network_error" | "auth_error" | "database_error" | "connected";

export interface SupabaseConnectivityResult {
  category: SupabaseConnectionCategory;
  message: string;
  statusCode?: number | undefined;
  details?: string | undefined;
}

/**
 * Safely extracts environment variables without exposing sensitive values.
 * Accesses import.meta.env for Vite and falls back to process.env in server/test environments.
 */
function readEnvVar(name: "VITE_SUPABASE_URL" | "VITE_SUPABASE_PUBLISHABLE_KEY"): string {
  let val: unknown = undefined;
  if (name === "VITE_SUPABASE_URL") {
    val =
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_SUPABASE_URL) ||
      (typeof process !== "undefined" && process.env?.["VITE_SUPABASE_URL"]);
  } else if (name === "VITE_SUPABASE_PUBLISHABLE_KEY") {
    val =
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY) ||
      (typeof process !== "undefined" && process.env?.["VITE_SUPABASE_PUBLISHABLE_KEY"]);
  }
  return typeof val === "string" ? val.trim() : "";
}

/**
 * Returns safe diagnostic indicators regarding whether Supabase configuration is present.
 * Never outputs or returns the actual publishable key or URL secrets.
 */
export function getSupabaseDiagnostics(): SupabaseDiagnostics {
  const url = readEnvVar("VITE_SUPABASE_URL");
  const key = readEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");

  const hasUrl = Boolean(url && url.length > 0);
  const hasKey = Boolean(key && key.length > 0);

  return {
    hasUrl,
    hasKey,
    isConfigured: hasUrl && hasKey,
  };
}

export const isSupabaseConfigured = getSupabaseDiagnostics().isConfigured;

// Sanitizes any accidental credential leaks from error strings
function sanitizeError(msg: string): string {
  return msg
    .replace(/sb_publishable_[a-zA-Z0-9_-]+/g, "[REDACTED_PUBLISHABLE_KEY]")
    .replace(/eyJ[a-zA-Z0-9_.-]+/g, "[REDACTED_TOKEN]");
}

const rawUrl = readEnvVar("VITE_SUPABASE_URL");
const rawKey = readEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");

const activeUrl = rawUrl || "https://placeholder-project.supabase.co";
const activeKey = rawKey || "placeholder-anon-key";

// Single reusable Supabase client instance
export const supabase: SupabaseClient = createClient(activeUrl, activeKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * Performs a safe connectivity probe to the configured Supabase instance.
 * Distinguishes cleanly between:
 * 1. missing_env (URL or Key not provided)
 * 2. network_error (DNS failure, offline host, unreachable server)
 * 3. auth_error (Invalid API key or token rejected)
 * 4. database_error (RLS or policy restriction)
 * 5. connected (Live API endpoint responded normally)
 */
export async function checkSupabaseConnectivity(): Promise<SupabaseConnectivityResult> {
  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return {
      category: "missing_env",
      message:
        "Supabase environment keys are not configured. VITE_SUPABASE_URL and/or VITE_SUPABASE_PUBLISHABLE_KEY are missing.",
    };
  }

  const url = readEnvVar("VITE_SUPABASE_URL").replace(/\/+$/, "");
  const key = readEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");

  try {
    const response = await fetch(`${url}/auth/v1/settings`, {
      method: "GET",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });

    if (response.status === 200) {
      return {
        category: "connected",
        message: "Supabase Auth service connection verified successfully.",
        statusCode: 200,
      };
    }

    const text = await response.text();
    let parsed: { message?: string; hint?: string; error?: string } = {};
    try {
      parsed = JSON.parse(text) as typeof parsed;
    } catch {
      // Non-JSON response
    }

    const rawMsg = parsed.message || parsed.error || text || "";
    const safeMsg = sanitizeError(rawMsg);

    if (response.status === 401 || response.status === 403) {
      const lower = safeMsg.toLowerCase();
      if (lower.includes("invalid api key") || lower.includes("jwt") || lower.includes("apikey")) {
        return {
          category: "auth_error",
          message:
            "Supabase endpoint reachable, but publishable key was rejected (authentication error).",
          statusCode: response.status,
          details: safeMsg,
        };
      }
      return {
        category: "database_error",
        message: "Supabase endpoint reachable, but query was blocked by permissions (RLS/policy).",
        statusCode: response.status,
        details: safeMsg,
      };
    }

    return {
      category: "connected",
      message: `Supabase server responded with HTTP status ${response.status}.`,
      statusCode: response.status,
      details: safeMsg,
    };
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err);
    const safe = sanitizeError(raw);
    return {
      category: "network_error",
      message: "Network connectivity error: Unable to reach the Supabase host.",
      details: safe,
    };
  }
}

if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as any).__rsCampusTest = async () => {
    const { data, error } = await supabase
      .from("campuses")
      .select("id, name")
      .eq("id", "c0000000-0000-0000-0000-000000000001");

    console.log("Campus RLS test:", { data, error });
  };
}
