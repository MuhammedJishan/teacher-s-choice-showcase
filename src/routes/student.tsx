import { createFileRoute, Outlet } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Layers,
  BookOpen,
  Gamepad2,
  Puzzle,
  Award,
  Trophy,
  LineChart,
  User,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { student } from "@/lib/data";
import { RequireAuth } from "@/components/auth-guard";
import { useAuth, getStudentDisplayName } from "@/lib/auth-context";
import { StudentProgressProvider, useStudentProgress } from "@/lib/student-progress-context";

const nav: NavItem[] = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/student/modules", label: "Disaster Modules", icon: Layers },
  { to: "/student/learn", label: "Learning Centre", icon: BookOpen },
  { to: "/student/simulations", label: "Simulations", icon: Gamepad2 },
  { to: "/student/challenges", label: "Challenges & Quizzes", icon: Puzzle },
  { to: "/student/achievements", label: "Achievements", icon: Award },
  { to: "/student/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/student/progress", label: "My Progress", icon: LineChart },
  { to: "/student/profile", label: "Profile", icon: User },
];

function StudentShellInner({ studentDisplayName }: { studentDisplayName: string }) {
  const { stats, isPersisted } = useStudentProgress();
  const { user } = useAuth();

  const userMeta = user
    ? `Level ${stats.level} · ${stats.levelTitle}${isPersisted ? " (Cloud Sync)" : ""}`
    : `Level ${stats.level} · ${stats.levelTitle} (Guest Demo)`;

  return (
    <AppShell nav={nav} roleLabel="Student" user={studentDisplayName} userMeta={userMeta}>
      <Outlet />
    </AppShell>
  );
}

function StudentLayout() {
  const { user, profile } = useAuth();
  const studentDisplayName = getStudentDisplayName(profile, user);

  return (
    <RequireAuth allowedRoles={["student"]} allowGuest>
      <StudentProgressProvider>
        <StudentShellInner studentDisplayName={studentDisplayName} />
      </StudentProgressProvider>
    </RequireAuth>
  );
}

export const Route = createFileRoute("/student")({
  head: () => ({
    meta: [
      { title: "Student Portal · ReadySphere" },
      { name: "description", content: "Your ReadySphere student learning space." },
      { property: "og:title", content: "Student Portal · ReadySphere" },
      { property: "og:description", content: "Your ReadySphere student learning space." },
    ],
  }),
  component: StudentLayout,
});
