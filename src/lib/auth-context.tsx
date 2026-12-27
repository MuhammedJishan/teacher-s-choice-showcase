/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import type { User, Session, AuthError } from "@supabase/supabase-js";
import {
  supabase,
  getSupabaseDiagnostics,
  checkSupabaseConnectivity,
  type UserProfile,
  type Institution,
  type Campus,
  type InstitutionMembership,
  type InstitutionRole,
  type InstitutionType,
  type SupabaseDiagnostics,
  type SupabaseConnectivityResult,
  DEFAULT_DEMO_INSTITUTION,
  DEFAULT_DEMO_CAMPUS,
  ACHARYA_DEMO_INSTITUTION_ID,
  UNASSIGNED_INSTITUTION,
  UNASSIGNED_CAMPUS,
  UNASSIGNED_INSTITUTION_ID,
} from "./supabase";
import { resetCampusSafetyState } from "./campus-safety-state";

interface AuthResult {
  error: string | null;
  profile?: UserProfile | null;
  user?: User | null;
  session?: Session | null;
  emailConfirmationRequired?: boolean;
}

interface RegisterInstitutionParams {
  name: string;
  type: InstitutionType;
  country: string;
  state: string;
  city: string;
  address?: string;
  campusName?: string;
}

export type WriteScopeOperation = "student_write" | "teacher_assignment";

export interface AuthorizedWriteScope {
  allowed: boolean;
  institutionId: string | null;
  campusId: string | null;
  isUnassigned: boolean;
  membership: InstitutionMembership | null;
  error?: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  diagnostics: SupabaseDiagnostics;
  activeInstitution: Institution;
  activeCampus: Campus;
  memberships: InstitutionMembership[];
  isGuestDemo: boolean;
  isPlatformAdmin: boolean;
  isInstitutionAdmin: boolean;
  isPendingInstitutionAdmin: boolean;
  hasAnyInstitutionAdminRole: boolean;
  activeMembership: InstitutionMembership | null;
  isSuspended: boolean;
  hasActiveMembership: boolean;
  resolveWriteScope: (operation: WriteScopeOperation) => AuthorizedWriteScope;
  checkConnectivity: () => Promise<SupabaseConnectivityResult>;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  signUpStudent: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  isPasswordRecovery: boolean;
  authCallbackError: string | null;
  authCallbackSuccess: string | null;
  clearPasswordRecovery: () => void;
  clearAuthCallbackNotices: () => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  switchInstitution: (institutionId: string) => Promise<boolean>;
  registerInstitution: (params: RegisterInstitutionParams) => Promise<{
    success: boolean;
    institutionId?: string;
    error?: string;
  }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function formatAuthError(error: AuthError | Error | null): string {
  if (!error) return "An unknown error occurred.";
  const msg = error.message.toLowerCase();

  if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
    return "Invalid email or password. Please verify your credentials and try again.";
  }
  if (msg.includes("email not confirmed") || msg.includes("confirm your email")) {
    return "Your email address has not been verified yet. Please check your inbox for the verification link.";
  }
  if (msg.includes("user already registered") || msg.includes("already registered")) {
    return "An account with this email address already exists. Please sign in instead.";
  }
  if (msg.includes("password should be at least")) {
    return "Password is too weak. Please choose a password with at least 6 characters.";
  }
  if (
    msg.includes("auth session missing") ||
    msg.includes("session missing") ||
    msg.includes("token has expired") ||
    msg.includes("otp_expired") ||
    msg.includes("expired")
  ) {
    return "Your verification or password recovery session has expired or has already been used. Please request a new link.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many attempts. Please wait a few moments before trying again.";
  }
  if (
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("enotfound") ||
    msg.includes("getaddrinfo")
  ) {
    return "Unable to reach the authentication service. Please check your network connection or verify the Supabase host URL.";
  }

  return error.message;
}

/**
 * Validates post-authentication redirect paths so only safe internal app routes are permitted.
 * Rejects protocol-relative URLs (//evil.com), external origins, backslash tricks, and /login loops.
 */
export function sanitizeRedirectPath(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return undefined;
  }
  if (
    trimmed.includes("\\") ||
    [...trimmed].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)
  ) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed, "https://readysphere.local");
    if (parsed.origin !== "https://readysphere.local") {
      return undefined;
    }
    const path = parsed.pathname;
    const allowedExactOrPrefix = [
      "/",
      "/onboarding",
      "/student",
      "/teacher",
      "/admin",
      "/faculty-demo",
    ];
    const isAllowed = allowedExactOrPrefix.some((prefix) =>
      prefix === "/" ? path === "/" : path === prefix || path.startsWith(`${prefix}/`),
    );
    if (!isAllowed) {
      return undefined;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return undefined;
  }
}

function normalizeHttpOrigin(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Resolves a production-safe authentication callback URL using the configured
 * application origin (`VITE_APP_URL`) or the current browser `window.location.origin`.
 * Never falls back to hardcoded localhost URLs.
 */
export function resolveAuthRedirectUrl(path = "/login"): string | undefined {
  const envRecord = import.meta.env as Record<string, string | undefined> | undefined;
  const configuredOrigin = normalizeHttpOrigin(envRecord?.["VITE_APP_URL"]);
  const browserOrigin =
    typeof window !== "undefined" ? normalizeHttpOrigin(window.location?.origin) : undefined;
  const origin = configuredOrigin ?? browserOrigin;
  if (!origin) return undefined;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${normalizedPath}`;
}

export interface AuthCallbackInspection {
  hasError: boolean;
  errorMessage: string | null;
  isRecovery: boolean;
  isConfirmation: boolean;
  hasSensitiveParams: boolean;
}

const SENSITIVE_AUTH_QUERY_KEYS = [
  "code",
  "error",
  "error_code",
  "error_description",
  "type",
  "token_hash",
];

function formatCallbackErrorMessage(errorCode: string, errorDescription: string): string {
  const normalized = `${errorCode} ${errorDescription}`.toLowerCase();
  if (
    errorCode.toLowerCase() === "otp_expired" ||
    normalized.includes("expired") ||
    normalized.includes("already been used") ||
    normalized.includes("already used")
  ) {
    return "This confirmation or password recovery link has expired or has already been used. Please request a new link below.";
  }
  return "This confirmation or password recovery link is invalid or could not be verified. Please request a new link below.";
}

/**
 * Inspects query and hash parameters on an authentication callback URL to detect
 * recovery flows, signup confirmations, and expired/invalid link errors.
 */
export function inspectAuthCallbackUrl(search = "", hash = ""): AuthCallbackInspection {
  const queryParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashRaw = hash.startsWith("#") ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errorVal = queryParams.get("error") ?? hashParams.get("error") ?? "";
  const errorCode = queryParams.get("error_code") ?? hashParams.get("error_code") ?? "";
  const errorDescription =
    queryParams.get("error_description") ?? hashParams.get("error_description") ?? "";

  const callbackType = (queryParams.get("type") ?? hashParams.get("type") ?? "").toLowerCase();
  const hasCode = queryParams.has("code");
  const hasAccessToken = hashParams.has("access_token") || hashParams.has("refresh_token");
  const hasTokenHash = queryParams.has("token_hash");

  const hasError = Boolean(errorVal || errorCode || errorDescription);
  const isRecovery = !hasError && callbackType === "recovery";
  const isConfirmation =
    !hasError &&
    !isRecovery &&
    (callbackType === "signup" ||
      callbackType === "email" ||
      callbackType === "magiclink" ||
      hasCode ||
      hasAccessToken ||
      hasTokenHash);

  const hasSensitiveParams =
    hasError ||
    hasCode ||
    hasAccessToken ||
    hasTokenHash ||
    Boolean(callbackType);

  return {
    hasError,
    errorMessage: hasError ? formatCallbackErrorMessage(errorCode, errorDescription) : null,
    isRecovery,
    isConfirmation,
    hasSensitiveParams,
  };
}

function scrubAuthCallbackUrlFromHistory(): void {
  if (typeof window === "undefined" || !window.history?.replaceState || !window.location) {
    return;
  }
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of SENSITIVE_AUTH_QUERY_KEYS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (url.hash) {
      const hashInspection = inspectAuthCallbackUrl("", url.hash);
      if (hashInspection.hasSensitiveParams) {
        url.hash = "";
        changed = true;
      }
    }
    if (changed) {
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  } catch {
    // Ignore history errors in restricted browser environments
  }
}

async function fetchMembershipsFromDb(userId: string): Promise<InstitutionMembership[]> {
  const diagnostics = getSupabaseDiagnostics();
  if (!diagnostics.isConfigured) return [];

  try {
    let { data, error } = await supabase
      .from("institution_memberships")
      .select(
        "id, user_id, institution_id, campus_id, role, status, created_at, created_by, updated_at",
      )
      .eq("user_id", userId);

    if (error && error.message?.includes("campus_id")) {
      const legacyRes = await supabase
        .from("institution_memberships")
        .select("id, user_id, institution_id, role, status, created_at, created_by, updated_at")
        .eq("user_id", userId);
      data = legacyRes.data as typeof data;
      error = legacyRes.error;
    }

    if (error) {
      // Table may not yet be applied on live DB; log gracefully and return empty array
      return [];
    }

    if (!data || data.length === 0) return [];

    // Fetch matching institutions
    const instIds = Array.from(new Set(data.map((m: any) => m.institution_id)));
    const { data: instData } = await supabase
      .from("institutions")
      .select(
        "id, name, institution_type, country, state_region, city, address, verification_status",
      )
      .in("id", instIds);

    const instMap = new Map<string, Institution>();
    if (instData) {
      for (const inst of instData) {
        instMap.set(inst.id, inst as Institution);
      }
    }

    // Fetch actual non-archived campuses belonging to the user's institutions
    const campusesByInst = new Map<string, Campus[]>();
    const campusById = new Map<string, Campus>();
    const archivedCampusIds = new Set<string>();
    let campusesLookupVerified = false;
    try {
      const { data: campusData, error: campusError } = await supabase
        .from("campuses")
        .select(
          "id, institution_id, name, address, latitude, longitude, archived_at, created_at, created_by",
        )
        .in("institution_id", instIds);

      if (!campusError && Array.isArray(campusData)) {
        campusesLookupVerified = true;
        for (const rawCampus of campusData) {
          const campus = rawCampus as Campus;
          if (campus.archived_at) {
            archivedCampusIds.add(campus.id);
            continue;
          }
          campusById.set(campus.id, campus);
          const list = campusesByInst.get(campus.institution_id) ?? [];
          list.push(campus);
          campusesByInst.set(campus.institution_id, list);
        }
      }
    } catch {
      // Campuses query failed or unmocked; do not invent synthetic campus records
    }

    return data.map((m: any) => {
      const hasExplicitCampusId = typeof m.campus_id === "string" && m.campus_id.trim().length > 0;
      const explicitCampus = hasExplicitCampusId ? (campusById.get(m.campus_id) ?? null) : null;
      const scopedExplicitCampus =
        explicitCampus && explicitCampus.institution_id === m.institution_id
          ? explicitCampus
          : null;
      const institutionCampuses = campusesByInst.get(m.institution_id) ?? [];
      const resolvedCampus = m.campus_id ? scopedExplicitCampus : (institutionCampuses[0] ?? null);

      return {
        ...m,
        institution: instMap.get(m.institution_id) || null,
        campus: resolvedCampus,
        campusArchived: hasExplicitCampusId ? archivedCampusIds.has(m.campus_id) : false,
        campusUnavailable: Boolean(
          hasExplicitCampusId && campusesLookupVerified && !scopedExplicitCampus,
        ),
      };
    }) as InstitutionMembership[];
  } catch {
    return [];
  }
}

async function fetchProfileFromDb(
  userId: string,
  authUser?: User | null,
): Promise<{ profile: UserProfile | null; memberships: InstitutionMembership[] }> {
  const diagnostics = getSupabaseDiagnostics();
  if (!diagnostics.isConfigured) {
    return { profile: null, memberships: [] };
  }

  try {
    const [profileRes, memberships] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, role, created_at, updated_at")
        .eq("id", userId)
        .maybeSingle(),
      fetchMembershipsFromDb(userId),
    ]);

    if (profileRes.error) {
      console.warn("Notice: public.profiles query returned:", profileRes.error.message);
    }

    const primaryActive = selectAuthoritativeMembership(memberships);

    // Authenticated users with no active memberships do NOT fall back to Acharya demo defaults
    const firstInstName = primaryActive?.institution?.name;
    const firstInstId = primaryActive?.institution_id;

    if (profileRes.data) {
      return {
        profile: {
          ...(profileRes.data as UserProfile),
          institution: firstInstName,
          institution_id: firstInstId,
          active_institution_id: firstInstId,
          memberships,
        },
        memberships,
      };
    }

    // Default profile fallback (using trigger metadata or email)
    // SECURITY: Strictly assign 'student'; teacher/admin authorization requires verified DB record
    const metaFullName = (authUser?.user_metadata?.["full_name"] as string | undefined) ?? "";
    const emailPrefix = authUser?.email ? authUser.email.split("@")[0] : "";

    return {
      profile: {
        id: userId,
        email: authUser?.email ?? undefined,
        full_name: metaFullName || emailPrefix || "Student",
        role: "student",
        institution: firstInstName,
        institution_id: firstInstId,
        active_institution_id: firstInstId,
        memberships,
      },
      memberships,
    };
  } catch (err) {
    console.warn("Exception fetching profile:", err);
    return { profile: null, memberships: [] };
  }
}

/**
 * Selects the authoritative active membership rather than blindly picking memberships[0].
 * Prefers active memberships on verified institutions (and optionally filters by priority roles).
 */
export function selectAuthoritativeMembership(
  memberships: InstitutionMembership[],
  preferredInstitutionId?: string,
  rolePriority?: readonly InstitutionRole[],
): InstitutionMembership | null {
  const active = memberships.filter((m) => m.status === "active");
  if (active.length === 0) return null;

  const scoped =
    preferredInstitutionId && preferredInstitutionId !== UNASSIGNED_INSTITUTION_ID
      ? active.filter((m) => m.institution_id === preferredInstitutionId)
      : active;

  if (scoped.length === 0) return null;

  const verifiedScoped = scoped.filter((m) => m.institution?.verification_status === "verified");
  const pool = verifiedScoped.length > 0 ? verifiedScoped : scoped;

  if (rolePriority && rolePriority.length > 0) {
    for (const role of rolePriority) {
      const roleMatch = pool.find((m) => m.role === role);
      if (roleMatch) return roleMatch;
    }
    return null;
  }

  return pool[0] ?? null;
}

/**
 * Resolves the authoritative institution_id and campus_id for authenticated DB writes.
 * Never trusts unvalidated UI campus display defaults, never invents campus IDs, and
 * never strips tenant identifiers into tenantless writes for affiliated/inactive users.
 */
export function resolveAuthorizedWriteScope(params: {
  user: User | null;
  profile: UserProfile | null;
  activeInstitution: Institution;
  memberships: InstitutionMembership[];
  operation: WriteScopeOperation;
}): AuthorizedWriteScope {
  const { user, profile, activeInstitution, memberships, operation } = params;
  if (!user) {
    return {
      allowed: false,
      institutionId: null,
      campusId: null,
      isUnassigned: true,
      membership: null,
      error: "Authentication required before writing records.",
    };
  }

  const isPlatformAdmin = profile?.role === "admin";
  const activeMemberships = memberships.filter((m) => m.status === "active");

  if (memberships.length === 0) {
    if (operation === "teacher_assignment") {
      return {
        allowed: false,
        institutionId: null,
        campusId: null,
        isUnassigned: true,
        membership: null,
        error:
          "Cannot create assignment: your account has no assigned institution. Register your institution at /onboarding or request an active membership before issuing assignments.",
      };
    }

    return {
      allowed: true,
      institutionId: null,
      campusId: null,
      isUnassigned: true,
      membership: null,
    };
  }

  if (activeMemberships.length === 0 && !isPlatformAdmin) {
    const hasPendingOrInvitedOnly = memberships.every(
      (m) => m.status === "invited" || m.status === "pending",
    );
    const hasRejectedOnly = memberships.every((m) => m.status === "rejected");
    return {
      allowed: false,
      institutionId: null,
      campusId: null,
      isUnassigned: false,
      membership: null,
      error: hasPendingOrInvitedOnly
        ? "Your institutional invitation or membership request is still pending verification. Records cannot be saved until your membership is active."
        : hasRejectedOnly
          ? "Your institutional membership request was rejected. Operational records cannot be saved."
          : "Your institutional membership is suspended. Operational records cannot be saved.",
    };
  }

  if (!activeInstitution?.id || activeInstitution.id === UNASSIGNED_INSTITUTION_ID) {
    return {
      allowed: false,
      institutionId: null,
      campusId: null,
      isUnassigned: true,
      membership: null,
      error:
        operation === "teacher_assignment"
          ? "Cannot create assignment: your account has no assigned institution. Register your institution at /onboarding or request an active membership before issuing assignments."
          : "No active institution selected. Select an active institutional membership before saving records.",
    };
  }

  const rolePriority: readonly InstitutionRole[] =
    operation === "teacher_assignment"
      ? ["institution_admin", "teacher"]
      : ["student", "teacher", "institution_admin"];

  const membership =
    selectAuthoritativeMembership(
      memberships,
      activeInstitution.id,
      operation === "teacher_assignment" && !isPlatformAdmin ? rolePriority : rolePriority,
    ) ??
    (operation === "student_write"
      ? selectAuthoritativeMembership(memberships, activeInstitution.id)
      : null);

  if (!membership && !isPlatformAdmin) {
    const anyActiveForInst = activeMemberships.some(
      (m) => m.institution_id === activeInstitution.id,
    );
    return {
      allowed: false,
      institutionId: activeInstitution.id,
      campusId: null,
      isUnassigned: false,
      membership: null,
      error: anyActiveForInst
        ? "Your active membership in this institution does not hold faculty or administrator privileges to publish assignments."
        : "No active membership matches the selected institution.",
    };
  }

  const verificationStatus =
    membership?.institution?.verification_status ?? activeInstitution.verification_status;
  if (verificationStatus !== "verified" && !isPlatformAdmin) {
    return {
      allowed: false,
      institutionId: activeInstitution.id,
      campusId: null,
      isUnassigned: false,
      membership,
      error:
        verificationStatus === "rejected"
          ? "Your institution verification was rejected. Operational writes are disabled."
          : "Your institution is pending verification. Records cannot be submitted until your institution is verified.",
    };
  }

  const rawCampusId =
    typeof membership?.campus_id === "string" && membership.campus_id.trim().length > 0
      ? membership.campus_id.trim()
      : null;

  if (rawCampusId !== null) {
    const mismatchedHydratedCampus = Boolean(
      membership?.campus &&
      (membership.campus.id !== rawCampusId ||
        membership.campus.institution_id !== activeInstitution.id),
    );
    if (
      membership?.campusUnavailable ||
      membership?.campusArchived ||
      membership?.campus?.archived_at ||
      mismatchedHydratedCampus
    ) {
      return {
        allowed: false,
        institutionId: activeInstitution.id,
        campusId: null,
        isUnassigned: false,
        membership,
        error:
          "Your assigned campus is archived or unavailable. Contact your institution administrator before submitting records.",
      };
    }
  }

  return {
    allowed: true,
    institutionId: activeInstitution.id,
    campusId: rawCampusId,
    isUnassigned: false,
    membership,
  };
}

function resolveActiveContext(memberships: InstitutionMembership[]): {
  institution: Institution;
  campus: Campus;
} {
  const activeMem = selectAuthoritativeMembership(memberships);
  if (activeMem?.institution) {
    return {
      institution: activeMem.institution,
      campus: activeMem.campus ?? UNASSIGNED_CAMPUS,
    };
  }
  return {
    institution: UNASSIGNED_INSTITUTION,
    campus: UNASSIGNED_CAMPUS,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [diagnostics] = useState<SupabaseDiagnostics>(() => getSupabaseDiagnostics());

  // Multi-institution active context
  const [activeInstitution, setActiveInstitution] = useState<Institution>(DEFAULT_DEMO_INSTITUTION);
  const [activeCampus, setActiveCampus] = useState<Campus>(DEFAULT_DEMO_CAMPUS);
  const [memberships, setMemberships] = useState<InstitutionMembership[]>([]);

  // Callback & recovery lifecycle state (evaluated synchronously on mount to prevent premature redirects)
  const [initialCallback] = useState<AuthCallbackInspection>(() =>
    typeof window !== "undefined"
      ? inspectAuthCallbackUrl(window.location.search, window.location.hash)
      : {
          hasError: false,
          errorMessage: null,
          isRecovery: false,
          isConfirmation: false,
          hasSensitiveParams: false,
        },
  );
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(
    initialCallback.isRecovery,
  );
  const [authCallbackError, setAuthCallbackError] = useState<string | null>(
    initialCallback.errorMessage,
  );
  const [authCallbackSuccess, setAuthCallbackSuccess] = useState<string | null>(null);
  const callbackConfirmationPendingRef = useRef<boolean>(initialCallback.isConfirmation);
  const callbackRecoveryPendingRef = useRef<boolean>(initialCallback.isRecovery);

  const clearPasswordRecovery = useCallback(() => {
    callbackRecoveryPendingRef.current = false;
    setIsPasswordRecovery(false);
  }, []);

  const clearAuthCallbackNotices = useCallback(() => {
    setAuthCallbackError(null);
    setAuthCallbackSuccess(null);
  }, []);

  // Restore persisted session on initial mount
  useEffect(() => {
    let isMounted = true;

    // Register auth state transition listener BEFORE getSession() resolves so PASSWORD_RECOVERY / SIGNED_IN events are never missed
    let authListener: { subscription: { unsubscribe: () => void } } | null = null;
    if (diagnostics.isConfigured) {
      const { data } = supabase.auth.onAuthStateChange(async (event, newSession) => {
        if (!isMounted) return;

        if (event === "PASSWORD_RECOVERY") {
          callbackRecoveryPendingRef.current = true;
          callbackConfirmationPendingRef.current = false;
          setIsPasswordRecovery(true);
          setAuthCallbackError(null);
          setAuthCallbackSuccess(null);
        } else if (event === "SIGNED_IN" && callbackConfirmationPendingRef.current) {
          callbackConfirmationPendingRef.current = false;
          setAuthCallbackError(null);
          setAuthCallbackSuccess("Your email address has been verified and your session is active.");
        } else if (event === "SIGNED_OUT") {
          callbackRecoveryPendingRef.current = false;
          callbackConfirmationPendingRef.current = false;
          setIsPasswordRecovery(false);
          setAuthCallbackError(null);
          setAuthCallbackSuccess(null);
        }

        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (newSession?.user) {
          const { profile: userProf, memberships: userMemberships } = await fetchProfileFromDb(
            newSession.user.id,
            newSession.user,
          );
          if (isMounted) {
            setProfile(userProf);
            setMemberships(userMemberships);
            const { institution, campus } = resolveActiveContext(userMemberships);
            setActiveInstitution(institution);
            setActiveCampus(campus);
          }
        } else {
          setProfile(null);
          setMemberships([]);
          setActiveInstitution(DEFAULT_DEMO_INSTITUTION);
          setActiveCampus(DEFAULT_DEMO_CAMPUS);
          resetCampusSafetyState();
        }
      });
      authListener = data;
    }

    async function initializeAuth() {
      try {
        if (diagnostics.isConfigured) {
          const { data, error } = await supabase.auth.getSession();
          if (error) {
            console.warn("Session retrieval note:", error.message);
            if (isMounted && initialCallback.hasSensitiveParams && !initialCallback.hasError) {
              setAuthCallbackError(formatAuthError(error));
            }
          }

          if (isMounted && data?.session?.user) {
            setSession(data.session);
            setUser(data.session.user);
            if (callbackRecoveryPendingRef.current) {
              setIsPasswordRecovery(true);
            } else if (callbackConfirmationPendingRef.current) {
              callbackConfirmationPendingRef.current = false;
              setAuthCallbackSuccess(
                "Your email address has been verified and your session is active.",
              );
            }
            const { profile: userProf, memberships: userMemberships } = await fetchProfileFromDb(
              data.session.user.id,
              data.session.user,
            );
            if (isMounted) {
              setProfile(userProf);
              setMemberships(userMemberships);
              const { institution, campus } = resolveActiveContext(userMemberships);
              setActiveInstitution(institution);
              setActiveCampus(campus);
            }
          } else if (isMounted && initialCallback.isRecovery && !initialCallback.hasError) {
            // Recovery token in URL failed to yield an active session (expired or already used)
            callbackRecoveryPendingRef.current = false;
            setIsPasswordRecovery(false);
            setAuthCallbackError(
              "Your password recovery link has expired or has already been used. Please request a new reset link below.",
            );
          }

          if (initialCallback.hasSensitiveParams) {
            scrubAuthCallbackUrlFromHistory();
          }
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initializeAuth();

    return () => {
      isMounted = false;
      authListener?.subscription.unsubscribe();
    };
  }, [diagnostics.isConfigured, initialCallback]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!user) return null;
    const { profile: p, memberships: m } = await fetchProfileFromDb(user.id, user);
    setProfile(p);
    setMemberships(m);
    const { institution, campus } = resolveActiveContext(m);
    setActiveInstitution(institution);
    setActiveCampus(campus);
    return p;
  }, [user]);

  // Switch the active institution context (restricted strictly to user's active memberships)
  const switchInstitution = useCallback(
    async (institutionId: string): Promise<boolean> => {
      // Find within user's active memberships (prefers active/verified over suspended rows in same institution)
      const match = selectAuthoritativeMembership(memberships, institutionId);
      if (match?.institution) {
        setActiveInstitution(match.institution);
        setActiveCampus(match.campus ?? UNASSIGNED_CAMPUS);
        resetCampusSafetyState();
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                institution: match.institution!.name,
                active_institution_id: match.institution_id,
              }
            : null,
        );
        return true;
      }

      // Guest / offline demonstration mode support (strictly when unauthenticated)
      if (institutionId === ACHARYA_DEMO_INSTITUTION_ID && !user) {
        setActiveInstitution(DEFAULT_DEMO_INSTITUTION);
        setActiveCampus(DEFAULT_DEMO_CAMPUS);
        resetCampusSafetyState();
        return true;
      }

      // Security: Prohibit switching to arbitrary or suspended institutions
      return false;
    },
    [memberships, user],
  );

  // Computed authorization helpers
  const isGuestDemo = !user;
  const isPlatformAdmin = Boolean(profile?.role === "admin");
  const activeMembership =
    selectAuthoritativeMembership(memberships, activeInstitution.id) ??
    memberships.find((m) => m.institution_id === activeInstitution.id) ??
    null;

  const resolveWriteScope = useCallback(
    (operation: WriteScopeOperation): AuthorizedWriteScope =>
      resolveAuthorizedWriteScope({
        user,
        profile,
        activeInstitution,
        memberships,
        operation,
      }),
    [user, profile, activeInstitution, memberships],
  );
  const hasActiveMembership = memberships.some((m) => m.status === "active");
  const isSuspended = Boolean(
    user && memberships.some((m) => m.status === "suspended") && !hasActiveMembership,
  );
  const isInstitutionVerified = activeInstitution.verification_status === "verified";
  const isPendingInstitutionAdmin = Boolean(
    user &&
    activeMembership?.role === "institution_admin" &&
    activeMembership?.status === "active" &&
    activeInstitution.verification_status === "pending",
  );
  // Institution admin privilege requires a verified institution and active institution_admin membership
  const isInstitutionAdmin = Boolean(
    isPlatformAdmin ||
    (isInstitutionVerified &&
      activeMembership?.role === "institution_admin" &&
      activeMembership?.status === "active"),
  );
  const hasAnyInstitutionAdminRole = Boolean(
    isPlatformAdmin ||
    memberships.some(
      (m) =>
        m.status === "active" &&
        m.role === "institution_admin" &&
        m.institution?.verification_status === "verified",
    ),
  );

  // Self-register a new institution
  const registerInstitution = useCallback(
    async (params: RegisterInstitutionParams) => {
      if (!user) {
        return { success: false, error: "Must be signed in to register an institution." };
      }

      if (!params.name.trim()) {
        return { success: false, error: "Institution name is required." };
      }
      if (!params.country.trim() || !params.city.trim() || !params.state.trim()) {
        return { success: false, error: "Country, state/region, and city are required." };
      }

      if (!diagnostics.isConfigured) {
        return {
          success: false,
          error:
            "Database connection not configured: Supabase environment credentials are required for institutional registration.",
        };
      }

      try {
        if (typeof supabase.rpc !== "function") {
          return {
            success: false,
            error:
              "Supabase RPC client is unavailable. Multi-institution schema migration has not been applied.",
          };
        }

        const { data, error } = await supabase.rpc("register_institution", {
          p_name: params.name.trim(),
          p_institution_type: params.type,
          p_country: params.country.trim(),
          p_state_region: params.state.trim(),
          p_city: params.city.trim(),
          p_address: params.address?.trim() || null,
          p_campus_name: params.campusName?.trim() || "Main Campus",
        });

        if (error) {
          const errMsg = error.message || "";
          if (
            errMsg.includes("does not exist") ||
            errMsg.includes("function") ||
            errMsg.includes("42883")
          ) {
            return {
              success: false,
              error:
                "Database procedure register_institution is not installed. The multi-institution schema migration (20261102000001_multi_institution_architecture.sql) has not been applied to this database.",
            };
          }
          return {
            success: false,
            error: `Institution registration failed: ${error.message}`,
          };
        }

        if (!data) {
          return {
            success: false,
            error: "Registration failed: No institution identifier returned by database procedure.",
          };
        }

        await refreshProfile();
        return { success: true, institutionId: data as string };
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        return {
          success: false,
          error: `Registration failed: ${errorMsg}. Ensure the multi-institution migration has been applied.`,
        };
      }
    },
    [user, diagnostics.isConfigured, refreshProfile],
  );

  // Sign in with email and password
  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const diag = getSupabaseDiagnostics();
      if (!diag.isConfigured) {
        return {
          error:
            "Supabase environment keys are not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.",
        };
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        if (error) {
          return { error: formatAuthError(error) };
        }

        if (!data.user) {
          return { error: "Authentication failed. No user returned." };
        }

        setUser(data.user);
        setSession(data.session);

        const { profile: fetchedProfile, memberships: fetchedMemberships } =
          await fetchProfileFromDb(data.user.id, data.user);
        setProfile(fetchedProfile);
        setMemberships(fetchedMemberships);
        const { institution, campus } = resolveActiveContext(fetchedMemberships);
        setActiveInstitution(institution);
        setActiveCampus(campus);
        resetCampusSafetyState();

        return {
          error: null,
          user: data.user,
          session: data.session,
          profile: fetchedProfile,
        };
      } catch (err) {
        return { error: formatAuthError(err as Error) };
      }
    },
    [],
  );

  // Student self-registration: Full Name, Email, Password
  // Disallows role escalation; role is governed strictly by the database trigger
  const signUpStudent = useCallback(
    async ({
      fullName,
      email,
      password,
    }: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<AuthResult> => {
      const diag = getSupabaseDiagnostics();
      if (!diag.isConfigured) {
        return {
          error:
            "Supabase environment keys are not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.",
        };
      }

      if (!fullName.trim() || fullName.trim().length < 2) {
        return { error: "Please enter your full student name." };
      }

      if (!email.trim() || !email.includes("@")) {
        return { error: "Please provide a valid institutional email address." };
      }

      if (password.length < 6) {
        return { error: "Password must be at least 6 characters long." };
      }

      try {
        const emailRedirectTo = resolveAuthRedirectUrl("/login");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            },
            ...(emailRedirectTo ? { emailRedirectTo } : {}),
          },
        });

        if (error) {
          return { error: formatAuthError(error) };
        }

        if (data.user && data.user.identities && data.user.identities.length === 0) {
          return {
            error: "An account with this email address already exists. Please sign in instead.",
          };
        }

        const emailConfirmationRequired = !data.session;

        if (data.session && data.user) {
          setUser(data.user);
          setSession(data.session);
          const { profile: p, memberships: m } = await fetchProfileFromDb(data.user.id, data.user);
          setProfile(p);
          setMemberships(m);
          const { institution, campus } = resolveActiveContext(m);
          setActiveInstitution(institution);
          setActiveCampus(campus);
          resetCampusSafetyState();
        }

        return {
          error: null,
          user: data.user,
          session: data.session,
          emailConfirmationRequired,
        };
      } catch (err) {
        return { error: formatAuthError(err as Error) };
      }
    },
    [],
  );

  // Logout & clear session
  const signOut = useCallback(async () => {
    try {
      const diag = getSupabaseDiagnostics();
      if (diag.isConfigured) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.warn("Sign out note:", err);
    } finally {
      callbackRecoveryPendingRef.current = false;
      callbackConfirmationPendingRef.current = false;
      setIsPasswordRecovery(false);
      setAuthCallbackError(null);
      setAuthCallbackSuccess(null);
      setUser(null);
      setProfile(null);
      setSession(null);
      setMemberships([]);
      setActiveInstitution(DEFAULT_DEMO_INSTITUTION);
      setActiveCampus(DEFAULT_DEMO_CAMPUS);
      resetCampusSafetyState();
    }
  }, []);

  // Password reset via Supabase Auth (never leaks whether an email account exists)
  const resetPassword = useCallback(async (email: string) => {
    const diag = getSupabaseDiagnostics();
    if (!diag.isConfigured) {
      return {
        success: false,
        error:
          "Supabase environment keys are not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.",
      };
    }
    if (!email.trim() || !email.includes("@")) {
      return { success: false, error: "Please provide a valid institutional email address." };
    }
    try {
      const redirectTo = resolveAuthRedirectUrl("/login");
      const resetOpts = redirectTo ? { redirectTo } : {};
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        resetOpts,
      );
      if (error) {
        const msg = error.message.toLowerCase();
        if (
          msg.includes("rate limit") ||
          msg.includes("too many requests") ||
          msg.includes("network") ||
          msg.includes("failed to fetch")
        ) {
          return { success: false, error: formatAuthError(error) };
        }
      }
      return { success: true };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      if (errorMsg.toLowerCase().includes("fetch") || errorMsg.toLowerCase().includes("network")) {
        return { success: false, error: formatAuthError(err as Error) };
      }
      return { success: true };
    }
  }, []);

  // Update password while in a validated recovery session (or active session)
  const updatePassword = useCallback(async (newPassword: string) => {
    const diag = getSupabaseDiagnostics();
    if (!diag.isConfigured) {
      return {
        success: false,
        error:
          "Supabase environment keys are not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.",
      };
    }
    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return {
        success: false,
        error: "Password must be at least 6 characters long.",
      };
    }

    try {
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { success: false, error: formatAuthError(error) };
      }
      if (data?.user) {
        setUser(data.user);
      }
      callbackRecoveryPendingRef.current = false;
      setIsPasswordRecovery(false);
      setAuthCallbackError(null);
      setAuthCallbackSuccess(null);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: formatAuthError(err as Error) };
    }
  }, []);

  const checkConnectivity = useCallback(async (): Promise<SupabaseConnectivityResult> => {
    return checkSupabaseConnectivity();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        isConfigured: diagnostics.isConfigured,
        diagnostics,
        activeInstitution,
        activeCampus,
        memberships,
        isGuestDemo,
        isPlatformAdmin,
        isInstitutionAdmin,
        isPendingInstitutionAdmin,
        hasAnyInstitutionAdminRole,
        activeMembership,
        isSuspended,
        hasActiveMembership,
        resolveWriteScope,
        checkConnectivity,
        signInWithPassword,
        signUpStudent,
        resetPassword,
        updatePassword,
        isPasswordRecovery,
        authCallbackError,
        authCallbackSuccess,
        clearPasswordRecovery,
        clearAuthCallbackNotices,
        signOut,
        refreshProfile,
        switchInstitution,
        registerInstitution,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

/**
 * Resolves the authenticated student's display name:
 * 1. Checks profile.full_name from Supabase public.profiles
 * 2. Checks user.user_metadata.full_name
 * 3. Falls back to user.email prefix (e.g. "jmuhammedbtech24")
 * 4. Falls back to "Student" only if neither a valid name nor email is available.
 * Never defaults to hardcoded demonstration persona names (such as "Aarav").
 */
export function getStudentDisplayName(profile?: UserProfile | null, user?: User | null): string {
  const profileName = profile?.full_name?.trim();
  if (profileName) {
    return profileName;
  }
  const metaName = (user?.user_metadata?.["full_name"] as string | undefined)?.trim();
  if (metaName) {
    return metaName;
  }
  if (user?.email) {
    const emailPrefix = user.email.split("@")[0]?.trim();
    if (emailPrefix) {
      return emailPrefix;
    }
  }
  return "Student";
}
