/**
 * ReadySphere – Campus Emergency Dispatch & Gate 1 Escort Canvas (Stage 3 Dedicated Interface)
 * Scenario: sim-med-2
 */

import React, { useEffect, useState } from "react";
import { Radio, Send, UserCheck, AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";

interface EmergencyDispatchCanvasProps {
  commsPercent: number;
  commsStatus: "nominal" | "warning" | "critical";
  dispatchSubmitted: boolean;
  gate1EscortAssigned: boolean;
  resetCounter: number;
  onObjectClick: (objectId: string) => void;
  onSyncDispatchValidity: (isValid: boolean) => void;
  compactUnifiedMode?: boolean | undefined;
  musterPointName?: string | undefined;
}

interface DispatchReportFields {
  what: string;
  where: string;
  who: string;
  hazards: string;
  assistance: string;
}

const EMPTY_FIELDS: DispatchReportFields = {
  what: "",
  where: "",
  who: "",
  hazards: "",
  assistance: "",
};

const FIELD_META: Array<{
  key: keyof DispatchReportFields;
  label: string;
  placeholder: string;
  testId: string;
}> = [
  {
    key: "what",
    label: "1. What happened?",
    placeholder: "e.g. Chemical solvent spill and smoke inhalation incident",
    testId: "dispatch-field-what",
  },
  {
    key: "where",
    label: "2. Where did it happen?",
    placeholder: "e.g. Building B, Ground Floor Chemistry Lab 304",
    testId: "dispatch-field-where",
  },
  {
    key: "who",
    label: "3. Who is affected?",
    placeholder: "e.g. 2 students with mild cough, 18 cohort occupants accounted for",
    testId: "dispatch-field-who",
  },
  {
    key: "hazards",
    label: "4. What hazards are present?",
    placeholder: "e.g. Flammable solvent vapor plume, isolated power in Wing B",
    testId: "dispatch-field-hazards",
  },
  {
    key: "assistance",
    label: "5. What assistance is needed?",
    placeholder: "e.g. 112 Ambulance with oxygen triage & Hazmat fire tender",
    testId: "dispatch-field-assistance",
  },
];

export function EmergencyDispatchCanvas({
  commsPercent,
  commsStatus,
  dispatchSubmitted,
  gate1EscortAssigned,
  resetCounter,
  onObjectClick,
  onSyncDispatchValidity,
  compactUnifiedMode = false,
  musterPointName = "Main Gate 1",
}: EmergencyDispatchCanvasProps) {
  const [fields, setFields] = useState<DispatchReportFields>(EMPTY_FIELDS);
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  // Reset form state cleanly whenever workspace resets
  useEffect(() => {
    setFields(EMPTY_FIELDS);
    setShowValidationErrors(false);
  }, [resetCounter]);

  const invalidKeys = FIELD_META.filter((f) => fields[f.key].trim().length < 3).map((f) => f.key);
  const allFieldsValid = invalidKeys.length === 0;

  useEffect(() => {
    onSyncDispatchValidity(allFieldsValid);
  }, [allFieldsValid, onSyncDispatchValidity]);

  const statusColors =
    commsStatus === "critical"
      ? "bg-red-950/80 text-red-300 border-red-700"
      : commsStatus === "warning"
        ? "bg-amber-950/80 text-amber-300 border-amber-700"
        : "bg-emerald-950/80 text-emerald-300 border-emerald-700";

  const handleFieldChange = (key: keyof DispatchReportFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleDispatchClick = () => {
    if (!allFieldsValid) {
      setShowValidationErrors(true);
    }
    onObjectClick("submit_dispatch_report");
  };

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-inner"
      data-testid="emergency-dispatch-canvas"
    >
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Radio className="size-4 text-blue-400" />
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-100">
            Campus Dispatch &amp; {musterPointName} Responder Staging
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${statusColors}`}
            data-testid="dispatch-comms-badge"
          >
            <Radio className="size-3.5" />
            <span>IOT-COMMS-01: {commsPercent} % Link</span>
          </div>

          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              dispatchSubmitted
                ? "border-emerald-700 bg-emerald-950/70 text-emerald-300"
                : "border-amber-700 bg-amber-950/70 text-amber-300"
            }`}
          >
            Dispatch: {dispatchSubmitted ? "SENT (112)" : "DRAFTING"}
          </span>
        </div>
      </div>

      {/* Main Split Body: 5-Point Report Form + Live Review & Gate 1 Staging */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4">
        {/* Left: Structured 5-Point Emergency Report Builder */}
        <div className="md:col-span-7 space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
              Structured 5-Point Emergency Report
            </h4>
            <span className="text-[11px] font-mono text-slate-400">
              {5 - invalidKeys.length} / 5 Valid
            </span>
          </div>

          <div className="space-y-2">
            {FIELD_META.map((field) => {
              const isInvalid = fields[field.key].trim().length < 3;
              return (
                <div key={field.key} className="space-y-1">
                  <label
                    htmlFor={field.testId}
                    className="block text-[11px] font-semibold text-slate-300"
                  >
                    {field.label}
                  </label>
                  <input
                    id={field.testId}
                    data-testid={field.testId}
                    type="text"
                    value={fields[field.key]}
                    disabled={dispatchSubmitted}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs bg-slate-950 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 ${
                      showValidationErrors && isInvalid
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-700 focus:ring-blue-500"
                    } disabled:opacity-70`}
                  />
                  {showValidationErrors && isInvalid && (
                    <p
                      className="text-[10px] text-red-400 font-medium"
                      data-testid={`error-${field.testId}`}
                    >
                      Required: enter at least 3 characters.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Report Review Preview + Gate 1 Escort Map */}
        <div className="md:col-span-5 flex flex-col gap-3">
          {/* Live Report Review Card */}
          <div
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-2"
            data-testid="dispatch-report-preview"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-300 border-b border-slate-800 pb-1.5">
              <ClipboardCheck className="size-3.5" />
              <span>Report Review Before Transmission</span>
            </div>

            <dl className="space-y-1 text-[11px]">
              <div>
                <dt className="text-slate-500 font-semibold">What:</dt>
                <dd className="text-slate-200 truncate">{fields.what.trim() || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-semibold">Where:</dt>
                <dd className="text-slate-200 truncate">{fields.where.trim() || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-semibold">Who:</dt>
                <dd className="text-slate-200 truncate">{fields.who.trim() || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-semibold">Hazards:</dt>
                <dd className="text-slate-200 truncate">{fields.hazards.trim() || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-semibold">Needs:</dt>
                <dd className="text-slate-200 truncate">{fields.assistance.trim() || "—"}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={handleDispatchClick}
              data-testid="button-submit-dispatch"
              className={`mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold border transition-colors ${
                dispatchSubmitted
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : allFieldsValid
                    ? "bg-blue-600 border-blue-500 text-white hover:bg-blue-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {dispatchSubmitted ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Send className="size-3.5" />
              )}
              <span>
                {dispatchSubmitted
                  ? "112 Emergency Report Dispatched"
                  : "Transmit 112 Emergency Dispatch"}
              </span>
            </button>
          </div>

          {/* Separate Gate 1 Responder Escort Interaction */}
          <div
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-2.5"
            data-testid="interactive-gate1-escort"
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>{musterPointName} Escort Staging</span>
              {!dispatchSubmitted && <AlertTriangle className="size-3.5 text-amber-400" />}
            </div>

            {!compactUnifiedMode && (
              <svg
                viewBox="0 0 320 96"
                className="w-full h-auto rounded-lg border border-slate-800 bg-slate-950"
                role="img"
                aria-label="Main Gate 1 Responder Routing Schematic"
              >
                <rect x="12" y="18" width="90" height="60" rx="6" fill="#1e293b" stroke="#475569" />
                <text
                  x="57"
                  y="45"
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="9.5"
                  fontWeight="bold"
                >
                  CONTROL DESK
                </text>
                <text
                  x="57"
                  y="60"
                  textAnchor="middle"
                  fill={dispatchSubmitted ? "#6ee7b7" : "#94a3b8"}
                  fontSize="8.5"
                >
                  {dispatchSubmitted ? "112 LINKED" : "STANDBY"}
                </text>

                <line
                  x1="106"
                  y1="48"
                  x2="205"
                  y2="48"
                  stroke={gate1EscortAssigned ? "#10b981" : "#38bdf8"}
                  strokeWidth="2.5"
                  strokeDasharray={gate1EscortAssigned ? undefined : "5 4"}
                />

                <rect
                  x="210"
                  y="18"
                  width="98"
                  height="60"
                  rx="6"
                  fill={gate1EscortAssigned ? "#064e3b" : "#0f172a"}
                  stroke={gate1EscortAssigned ? "#10b981" : "#38bdf8"}
                />
                <text
                  x="259"
                  y="45"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="9.5"
                  fontWeight="bold"
                >
                  MAIN GATE 1
                </text>
                <text
                  x="259"
                  y="60"
                  textAnchor="middle"
                  fill={gate1EscortAssigned ? "#6ee7b7" : "#7dd3fc"}
                  fontSize="8.5"
                >
                  {gate1EscortAssigned ? "ESCORT READY" : "NO ESCORT"}
                </text>
              </svg>
            )}

            <button
              type="button"
              onClick={() => onObjectClick("assign_gate1_escort")}
              data-testid="button-assign-gate1-escort"
              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold border transition-colors ${
                gate1EscortAssigned
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : dispatchSubmitted
                    ? "bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <UserCheck className="size-3.5" />
              <span>
                {gate1EscortAssigned
                  ? `Staff Guide Stationed at ${musterPointName}`
                  : `Assign Responder Guide to ${musterPointName}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
