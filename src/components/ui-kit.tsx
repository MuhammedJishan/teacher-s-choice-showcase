import { Link } from "@tanstack/react-router";
import type { ComponentType, ReactNode } from "react";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DisasterModule } from "@/lib/data";
import { DisasterIllustration } from "@/components/disaster-illustration";

export { DisasterIllustration };

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <span className="size-1.5 rounded-full bg-blue-600" />
            {eyebrow}
          </span>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-slate-600 max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

const tones = {
  blue: "bg-blue-50 text-blue-700 border border-blue-200/60",
  teal: "bg-teal-50 text-teal-700 border border-teal-200/60",
  indigo: "bg-indigo-50 text-indigo-700 border border-indigo-200/60",
  amber: "bg-amber-50 text-amber-700 border border-amber-200/60",
  red: "bg-red-50 text-red-700 border border-red-200/60",
  emerald: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
  navy: "bg-slate-100 text-slate-800 border border-slate-200",
} as const;

export type Tone = keyof typeof tones;
export const toneClass = (t: Tone) => tones[t] || tones.blue;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ComponentType<{ className?: string }>;
  tone?: Tone;
}) {
  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-card p-4 sm:p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <span className={cn("grid size-9 place-items-center rounded-xl", toneClass(tone))}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500 font-medium">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-card p-5 sm:p-6 shadow-xs",
        className,
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
          {title && <h2 className="text-base font-bold text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Bar({
  value,
  tone = "blue",
  className,
}: {
  value: number;
  tone?: "blue" | "teal" | "indigo" | "amber" | "brand";
  className?: string;
}) {
  const fill = {
    blue: "bg-blue-600",
    teal: "bg-teal-600",
    indigo: "bg-indigo-600",
    amber: "bg-amber-500",
    brand: "bg-gradient-to-r from-blue-600 to-indigo-600",
  }[tone];
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-700", fill)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Ring({
  value,
  size = 120,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" x2="1">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#E2E8F0" strokeWidth="10" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGrad)"
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (value / 100) * c}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-2xl font-bold text-slate-900">{value}%</p>
        {label && <p className="text-[11px] font-medium text-slate-500">{label}</p>}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: DisasterModule["status"] }) {
  return status === "available" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 shadow-2xs">
      <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" /> Available
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100/90 px-2.5 py-0.5 text-xs font-medium text-slate-600">
      <Lock className="size-3 text-slate-500" /> Coming Soon
    </span>
  );
}

export function ModuleCard({
  module,
  base,
  progress,
}: {
  module: DisasterModule;
  base: "/student/modules" | "/teacher/modules";
  progress?: number | undefined;
}) {
  const available = module.status === "available";
  return (
    <Link
      to={`${base}/$slug`}
      params={{ slug: module.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <DisasterIllustration
          slug={module.slug}
          className={cn(
            "size-full transition-transform duration-500 group-hover:scale-105",
            !available && "opacity-80 grayscale-[30%]",
          )}
        />
        <div className="absolute left-3 top-3">
          <StatusPill status={module.status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
          {module.name}
        </h3>
        <p className="mt-1 flex-1 text-xs text-slate-600 leading-relaxed line-clamp-2">
          {module.description}
        </p>
        {available && progress !== undefined && (
          <div className="mt-3">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-medium text-slate-500">Progress</span>
              <span className="font-bold text-blue-600">{progress}%</span>
            </div>
            <Bar value={progress} tone="blue" />
          </div>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
          <span className="text-slate-500 font-medium">
            {module.lessons} lessons{!available && module.eta ? ` · ${module.eta}` : ""}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 font-bold",
              available ? "text-blue-600" : "text-slate-500",
            )}
          >
            {available ? "Open Module" : "Preview"}{" "}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ComingSoonModule({ module }: { module: DisasterModule }) {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-card shadow-xs grid md:grid-cols-2">
        <div className="relative aspect-[4/3] min-h-[260px] md:aspect-auto md:min-h-full">
          <DisasterIllustration slug={module.slug} className="size-full" disabled />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <StatusPill status={module.status} />
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">{module.name}</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{module.description}</p>
          <div className="mt-5 flex items-center gap-3 rounded-xl border border-blue-200/60 bg-blue-50/80 p-3.5 text-xs text-blue-900">
            <Sparkles className="size-4 shrink-0 text-blue-600" />
            <span>
              Target curriculum release: <b>{module.eta}</b>. {module.lessons} virtual lab lessons
              and interactive simulations planned.
            </span>
          </div>
        </div>
      </div>
      <Panel title="Planned Learning Outcomes">
        <ul className="grid gap-3 sm:grid-cols-2">
          {module.objectives.map((o, i) => (
            <li
              key={o}
              className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs text-slate-700"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-blue-100 font-mono text-xs font-bold text-blue-700">
                {i + 1}
              </span>
              <span className="leading-relaxed">{o}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
