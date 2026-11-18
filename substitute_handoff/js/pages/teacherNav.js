import {
  Building2,
  KeyRound,
  LayoutDashboard,
  School,
  Settings,
} from "lucide-react";

// Sidebar links for the teacher dashboard and the access-code page.
export const TEACHER_NAV = [
  { href: "/dashboard#overview", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard#my-classes", label: "My Classes", icon: School },
  { href: "/access-codes", label: "Substitute Access", icon: KeyRound },
  { href: "/dashboard#my-school", label: "My School", icon: Building2 },
  { href: "/dashboard#account-settings", label: "Account", icon: Settings },
];
