import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Globe2,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Panel } from "@/components/ui-kit";
import { useAuth } from "@/lib/auth-context";
import type { Institution, VerificationStatus } from "@/lib/supabase";
import {
  listInstitutionsForPlatformAdmin,
  reviewInstitutionByPlatformAdmin,
} from "@/lib/egress/membership-repository";
import { toast } from "sonner";

/**
 * Platform Administrator Institution Compliance & Verification Queue.
 * Strictly guarded so normal institution administrators, teachers, students,
 * and guests cannot inspect or approve pending institution registrations.
 */
export function PlatformInstitutionReviewPanel() {
  const { user, isPlatformAdmin, refreshProfile } = useAuth();
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"all" | VerificationStatus>("all");

  const loadInstitutions = useCallback(async () => {
    if (!user || !isPlatformAdmin) return;
    setLoading(true);
    setErrorMessage(null);
    const resp = await listInstitutionsForPlatformAdmin(isPlatformAdmin);
    setLoading(false);
    if (!resp.ok || !resp.data) {
      setErrorMessage(resp.error ?? "Unable to load registered institutions.");
      return;
    }
    setInstitutions(resp.data);
  }, [user, isPlatformAdmin]);

  useEffect(() => {
    void loadInstitutions();
  }, [loadInstitutions]);

  if (!user || !isPlatformAdmin) {
    return (
      <div
        className="rounded-2xl border border-red-200 bg-red-50/80 p-5 text-xs text-red-900 flex items-start gap-3"
        data-testid="platform-admin-restricted"
      >
        <Lock className="size-4 shrink-0 text-red-700 mt-0.5" />
        <div>
          <p className="font-bold">Platform Administrator Authorization Required</p>
          <p className="mt-1 text-red-800/90 leading-relaxed">
            Reviewing and approving educational institution registrations is restricted strictly to
            global ReadySphere platform administrators. Institution administrators, faculty, and
            students cannot verify institutions.
          </p>
        </div>
      </div>
    );
  }

  const handleDecision = async (
    institutionId: string,
    institutionName: string,
    decision: Extract<VerificationStatus, "verified" | "rejected">,
  ) => {
    setActingId(institutionId);
    setErrorMessage(null);
    setStatusMessage(null);
    const resp = await reviewInstitutionByPlatformAdmin(isPlatformAdmin, {
      institutionId,
      decision,
    });
    setActingId(null);

    if (!resp.ok) {
      const msg = resp.error ?? "Failed to update institution verification status.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    const okMsg =
      decision === "verified"
        ? `Approved "${institutionName}" — institution verification status is now verified.`
        : `Rejected "${institutionName}" — institution verification status set to rejected.`;
    setStatusMessage(okMsg);
    toast.success(okMsg);
    await loadInstitutions();
    await refreshProfile();
  };

  const pendingCount = institutions.filter((i) => i.verification_status === "pending").length;
  const visible =
    filterStatus === "all"
      ? institutions
      : institutions.filter((i) => i.verification_status === filterStatus);

  return (
    <Panel
      title="Platform Compliance · Institution Registration Review"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            {pendingCount} Pending Review
          </span>
          <button
            type="button"
            onClick={() => void loadInstitutions()}
            disabled={loading}
            data-testid="platform-refresh-institutions-btn"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`size-3 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4" data-testid="platform-institution-review-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            Approve or reject newly onboarded schools, colleges, and universities before public
            student enrollment opens.
          </p>
          <div className="flex items-center gap-1.5">
            {(["all", "pending", "verified", "rejected"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                data-testid={`platform-filter-${st}`}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                  filterStatus === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {errorMessage && (
          <div
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900"
            data-testid="platform-review-error"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
            data-testid="platform-review-success"
          >
            {statusMessage}
          </div>
        )}

        {loading && institutions.length === 0 ? (
          <div
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600"
            data-testid="platform-review-loading"
          >
            <Loader2 className="size-4 animate-spin" />
            <span>Loading registered institutions from Supabase...</span>
          </div>
        ) : visible.length === 0 ? (
          <div
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500"
            data-testid="platform-review-empty"
          >
            No institution registrations match the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {visible.map((inst) => {
              const isBusy = actingId === inst.id;
              return (
                <div
                  key={inst.id}
                  data-testid={`platform-institution-row-${inst.id}`}
                  className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900">{inst.name}</h4>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {inst.institution_type.replace("_", " ")}
                      </span>
                      <span
                        data-testid={`platform-institution-status-${inst.id}`}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          inst.verification_status === "verified"
                            ? "bg-emerald-100 text-emerald-800"
                            : inst.verification_status === "pending"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-red-100 text-red-800"
                        }`}
                      >
                        {inst.verification_status === "verified" ? (
                          <ShieldCheck className="size-3" />
                        ) : inst.verification_status === "pending" ? (
                          <Clock className="size-3" />
                        ) : (
                          <XCircle className="size-3" />
                        )}
                        {inst.verification_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3 text-slate-400" />
                        {inst.city}, {inst.state_region}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe2 className="size-3 text-slate-400" />
                        {inst.country}
                      </span>
                    </p>
                    {inst.address && <p className="text-[11px] text-slate-500">{inst.address}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inst.verification_status !== "verified" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid={`platform-approve-${inst.id}`}
                        onClick={() => void handleDecision(inst.id, inst.name, "verified")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                    {inst.verification_status !== "rejected" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid={`platform-reject-${inst.id}`}
                        onClick={() => void handleDecision(inst.id, inst.name, "rejected")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="size-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Panel>
  );
}
