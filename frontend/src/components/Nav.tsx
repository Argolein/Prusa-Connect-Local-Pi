import { NavLink } from "react-router-dom";
import clsx from "clsx";
import {
  LayoutDashboard,
  FolderOpen,
  ListOrdered,
  History,
  Camera,
  Sliders,
  BarChart3,
  Activity,
  Settings as SettingsIcon,
  Grid3x3,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };

const items: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/files", label: "Printer files", icon: FolderOpen },
  { to: "/queue", label: "Print queue", icon: ListOrdered },
  { to: "/history", label: "Print history", icon: History },
  { to: "/mesh", label: "Bed mesh", icon: Grid3x3 },
  { to: "/camera", label: "Camera", icon: Camera },
  { to: "/control", label: "Control", icon: Sliders },
  { to: "/statistics", label: "Statistics", icon: BarChart3 },
  { to: "/telemetry", label: "Telemetry", icon: Activity },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export function Nav() {
  return (
    <nav className="border-b border-bg-border bg-bg-panel">
      <div className="flex overflow-x-auto">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              clsx(
                "shrink-0 px-4 py-3 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors",
                isActive
                  ? "border-accent text-text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-hover",
              )
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
