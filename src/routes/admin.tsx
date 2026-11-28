import { createFileRoute, Outlet } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Building2,
  MapPin,
  Users,
  ShieldCheck,
  PlusCircle,
  Presentation,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { RequireAuth } from "@/components/auth-guard";
import { useAuth } from "@/lib/auth-context";

const nav: NavItem[] = [
  { to: "/admin", label: "Admin Console", icon: LayoutDashboard, exact: true },
  { to: "/onboarding", label: "Register Institution", icon: PlusCircle },
  { to: "/teacher", label: "Faculty Workspace", icon: Presentation },
];

function AdminLayout() {
  const { user, profile, activeInstitution } = useAuth();
  const displayName = profile?.full_name || user?.email?.split("@")[0] || "Administrator";
  const userMeta = `${activeInstitution?.name || "Institution"} · Safety Administrator`;

  return (
    <RequireAuth requireInstitutionAdmin>
      <AppShell nav={nav} roleLabel="Institution Admin" user={displayName} userMeta={userMeta}>
        <Outlet />
      </AppShell>
    </RequireAuth>
  );
}

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Institution Administrator Console · ReadySphere" },
      {
        name: "description",
        content:
          "Manage campuses, institutional memberships, building infrastructure, and organization safety compliance.",
      },
    ],
  }),
  component: AdminLayout,
});
