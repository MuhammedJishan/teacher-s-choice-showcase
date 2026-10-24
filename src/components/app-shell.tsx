import { Link, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode, type ComponentType } from "react";
import { Menu, X, LogOut, Bell, Search, ShieldCheck, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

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
        <span className={cn("font-display text-lg font-bold tracking-tight", light ? "text-white" : "text-slate-900")}>
          Ready<span className="text-blue-600">Sphere</span>
        </span>
        <span className={cn("text-[9px] font-semibold tracking-wider uppercase font-mono", light ? "text-blue-200" : "text-slate-500")}>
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
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.to || pathname === item.to + "/" : pathname.startsWith(item.to);

  const initials = user
    .replace("Mrs. ", "")
    .replace("Mr. ", "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);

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
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              )}
            >
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-lg transition-colors",
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 group-hover:text-slate-800"
                )}
              >
                <item.icon className="size-4" />
              </span>
              <span className="truncate">{item.label}</span>
              {active && <span className="ml-auto size-1.5 rounded-full bg-blue-600" />}
            </Link>
          );
        })}
      </nav>

      {/* User Footer Card */}
      <div className="p-3 border-t border-border/60">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-600 text-sm font-bold text-white shadow-xs">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">{user}</p>
            <p className="truncate text-[11px] text-slate-500 font-medium">{userMeta}</p>
          </div>
          <Link
            to="/"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <LogOut className="size-4" />
          </Link>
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
      <div className="lg:pl-64">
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
