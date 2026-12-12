import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode, type ComponentType } from "react";
import {
  Menu,
  X,
  LogOut,
  Bell,
  Search,
  ShieldCheck,
  Activity,
  School,
  AlertTriangle,
  ChevronRight,
  Globe,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { UNASSIGNED_INSTITUTION_ID } from "@/lib/supabase";
import { toast } from "sonner";

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 group">
      <span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm transition-transform group-hover:scale-105">
        <ShieldCheck className="size-5" />
      </span>
      <div className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-display text-lg font-bold tracking-tight",
            light ? "text-white" : "text-slate-900",
          )}
        >
          Ready<span className="text-blue-600">Sphere</span>
        </span>
        <span
          className={cn(
            "text-[9px] font-semibold tracking-wider uppercase font-mono",
            light ? "text-blue-200" : "text-slate-500",
          )}
        >
          Safety Lab Edition
        </span>
      </div>
    </Link>
  );
}

export function AppShell({
  nav,
  roleLabel,
  user,
  userMeta,
  children,
}: {
  nav: NavItem[];
  roleLabel: string;
  user: string;
  userMeta: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const {
    signOut,
    user: authUser,
    profile,
    activeInstitution,
    activeCampus,
    memberships,
    switchInstitution,
    hasActiveMembership,
    isGuestDemo,
    isPlatformAdmin,
    isInstitutionAdmin,
    hasAnyInstitutionAdminRole,
  } = useAuth();

  const isUnassigned =
    !isGuestDemo && (!hasActiveMembership || activeInstitution.id === UNASSIGNED_INSTITUTION_ID);

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.to || pathname === item.to + "/" : pathname.startsWith(item.to);

  const metaName = authUser?.user_metadata?.["full_name"] as string | undefined;
  const displayName = profile?.full_name || metaName || user;
  const displayMeta = authUser?.email ? `${roleLabel} · ${authUser.email}` : userMeta;

  const initials =
    displayName
      .replace("Mrs. ", "")
      .replace("Mr. ", "")
      .replace("Dr. ", "")
      .split(" ")
      .filter(Boolean)
      .map((p: string) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "RS";

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out of ReadySphere");
    navigate({ to: "/login", search: { redirect: undefined } });
  };

  const sidebar = (
    <div className="flex h-full flex-col border-r border-border bg-card text-foreground">
      {/* Sidebar Header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-border/60">
        <Logo />
        <button
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Role Badge */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-2 rounded-xl bg-blue-50/80 border border-blue-200/60 px-3 py-1.5 text-xs font-semibold text-blue-700">
          <span className="size-2 rounded-full bg-blue-600 animate-pulse" />
          <span className="uppercase tracking-wider text-[11px]">{roleLabel} Workspace</span>
        </div>
      </div>

      {/* Institutional Context Card */}
      <div className="px-3 pb-2">
        {isUnassigned ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 text-xs text-amber-900 shadow-2xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-800">
              <AlertTriangle className="size-3.5 text-amber-600 shrink-0" />
              <span>Unassigned Account</span>
            </div>
            <p className="mt-1 text-[11px] text-amber-700 leading-snug">
              No institution assigned. Please register your institution or request an administrator
              invite.
            </p>
            <Link
              to="/onboarding"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 underline hover:text-amber-950"
            >
              <span>Register institution &rarr;</span>
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs shadow-2xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Institutional Context
              </span>
              {isGuestDemo && (
                <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[9px] font-bold text-blue-700">
                  Demo
                </span>
              )}
            </div>

            {/* Geographic Breadcrumb Hierarchy: World → Country → State/Region → City */}
            <p className="truncate text-[10px] text-slate-500 font-medium mb-1.5">
              World &rsaquo; {activeInstitution.country} &rsaquo; {activeInstitution.state_region}{" "}
              &rsaquo; {activeInstitution.city}
            </p>

            {/* Institution & Campus Info */}
            <div className="flex items-start gap-2">
              <School className="size-4 shrink-0 text-blue-600 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p
                  className="truncate font-bold text-slate-900 text-xs"
                  title={activeInstitution.name}
                >
                  {activeInstitution.name}
                </p>
                <p className="truncate text-[11px] text-slate-500" title={activeCampus.name}>
                  {activeCampus.name}
                </p>
              </div>
            </div>

            {/* Multi-membership switcher */}
            {memberships.length > 1 && (
              <div className="mt-2 pt-2 border-t border-slate-200">
                <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                  Switch Institution
                </label>
                <select
                  value={activeInstitution.id}
                  onChange={(e) => switchInstitution(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 outline-none focus:border-blue-500"
                >
                  {memberships.map((m) => (
                    <option key={m.id} value={m.institution_id}>
                      {m.institution?.name || `Institution ${m.institution_id.slice(0, 8)}`} (
                      {m.role})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {nav.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-blue-50 text-blue-700 shadow-xs font-semibold"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
              )}
            >
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-lg transition-colors",
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 group-hover:text-slate-800",
                )}
              >
                <item.icon className="size-4" />
              </span>
              <span className="truncate">{item.label}</span>
              {active && <span className="ml-auto size-1.5 rounded-full bg-blue-600" />}
            </Link>
          );
        })}

        {(hasAnyInstitutionAdminRole || isPlatformAdmin) && !nav.some((n) => n.to === "/admin") && (
          <Link
            to="/admin"
            onClick={() => setOpen(false)}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
              pathname.startsWith("/admin")
                ? "bg-purple-50 text-purple-700 shadow-xs font-semibold"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
            )}
          >
            <span
              className={cn(
                "grid size-8 place-items-center rounded-lg transition-colors",
                pathname.startsWith("/admin")
                  ? "bg-purple-700 text-white shadow-xs"
                  : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 group-hover:text-slate-800",
              )}
            >
              <ShieldCheck className="size-4" />
            </span>
            <span className="truncate">Admin Console</span>
            {pathname.startsWith("/admin") && (
              <span className="ml-auto size-1.5 rounded-full bg-purple-700" />
            )}
          </Link>
        )}
      </nav>

      {/* User Footer Card */}
      <div className="p-3 border-t border-border/60">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-600 text-sm font-bold text-white shadow-xs">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">{displayName}</p>
            <p className="truncate text-[11px] text-slate-500 font-medium">{displayMeta}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out of ReadySphere"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile Sidebar Overlay */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 animate-in slide-in-from-left duration-300">
            {sidebar}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="min-w-0 overflow-x-hidden lg:pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-8">
          <button
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          {/* Search bar */}
          <div className="hidden max-w-sm flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-500 focus-within:border-blue-500 focus-within:bg-white sm:flex">
            <Search className="size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search lessons, scenarios, protocols…"
              className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
              readOnly
            />
          </div>

          {/* Institution & Campus Header Pill */}
          {isUnassigned ? (
            <Link
              to="/onboarding"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
            >
              <AlertTriangle className="size-3.5 text-amber-600" />
              <span>Unassigned Account &middot; Register</span>
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-700">
              <School className="size-3.5 text-blue-600 shrink-0" />
              <span
                className="font-semibold text-slate-900 truncate max-w-[180px]"
                title={activeInstitution.name}
              >
                {activeInstitution.name}
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="text-slate-500 truncate max-w-[140px]" title={activeCampus.name}>
                {activeCampus.name}
              </span>
            </div>
          )}

          {/* Academic Mode Status Pill */}
          <div className="ml-auto hidden md:flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Activity className="size-3.5 text-emerald-600 animate-pulse" />
            <span className="font-mono text-[11px] tracking-wide">VIRTUAL SIMULATION: ACTIVE</span>
          </div>

          {/* Notifications */}
          <div className="flex items-center gap-2">
            <button
              className="relative rounded-xl border border-slate-200 bg-card p-2 text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="size-4" />
              <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-amber-500 ring-2 ring-white" />
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 animate-in fade-in duration-300">
          {children}
        </main>
      </div>
    </div>
  );
}
