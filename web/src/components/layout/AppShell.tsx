import { useState } from "react";
import {
  FolderKanban,
  KeyRound,
  LogOut,
  Moon,
  Shield,
  Sun,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../lib/auth.js";
import { cn } from "../../lib/cn.js";
import { useTheme } from "../../lib/theme.js";
import { Brand } from "../Brand.js";
import { Avatar } from "../ui/Avatar.js";
import { Button } from "../ui/Button.js";
import { Spinner } from "../ui/Spinner.js";

const NAV_ITEM =
  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

function SideNavLink({
  to,
  icon: Icon,
  children,
}: {
  to: string;
  icon: LucideIcon;
  children: string;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          NAV_ITEM,
          isActive
            ? "bg-accent/10 text-accent"
            : "text-muted hover:bg-surface-2 hover:text-fg",
        )
      }
    >
      <Icon className="h-4 w-4" />
      {children}
    </NavLink>
  );
}

export function AppShell() {
  const { user, roles, isAdmin, can, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
      setPending(false);
    }
  }

  const themeButton = (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );

  const nav = (
    <>
      <SideNavLink to="/projects" icon={FolderKanban}>
        Projects
      </SideNavLink>
      {can("admin:access") ? (
        <>
          <SideNavLink to="/admin/users" icon={Users}>
            Users
          </SideNavLink>
          <SideNavLink to="/admin/roles" icon={Shield}>
            Roles
          </SideNavLink>
          <SideNavLink to="/admin/permissions" icon={KeyRound}>
            Permissions
          </SideNavLink>
        </>
      ) : null}
    </>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-16 items-center px-5">
          <Brand />
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <div className="space-y-1">
            <p className="px-3 pb-2 text-[11px] font-semibold tracking-widest text-muted uppercase">
              Workspace
            </p>
            {nav}
          </div>
          <div className="rounded-lg border border-border bg-surface-2/60 p-3">
            <p className="text-xs font-medium text-fg">Signed in with Casdoor</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Roles and permissions stay local to this app.
            </p>
          </div>
        </nav>
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <Avatar name={user?.name ?? "User"} src={user?.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg">{user?.name}</p>
              <p className="truncate text-xs text-muted">
                {roles.map((role) => role.name).join(", ") || "No roles"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {themeButton}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={pending}
                aria-label="Sign out"
              >
                {pending ? <Spinner /> : <LogOut className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-canvas/85 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Brand />
            <div className="flex items-center gap-1">
              {themeButton}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={pending}
                aria-label="Sign out"
              >
                {pending ? <Spinner /> : <LogOut className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <nav
            className="flex gap-1 overflow-x-auto px-3 pb-3"
            aria-label="Mobile navigation"
          >
            <NavLink
              to="/projects"
              className={({ isActive }) =>
                cn(
                  "rounded-lg px-3 py-1.5 text-sm whitespace-nowrap",
                  isActive ? "bg-accent/10 font-medium text-accent" : "text-muted",
                )
              }
            >
              Projects
            </NavLink>
            {isAdmin ? (
              <>
                <NavLink
                  to="/admin/users"
                  className={({ isActive }) =>
                    cn(
                      "rounded-lg px-3 py-1.5 text-sm whitespace-nowrap",
                      isActive ? "bg-accent/10 font-medium text-accent" : "text-muted",
                    )
                  }
                >
                  Users
                </NavLink>
                <NavLink
                  to="/admin/roles"
                  className={({ isActive }) =>
                    cn(
                      "rounded-lg px-3 py-1.5 text-sm whitespace-nowrap",
                      isActive ? "bg-accent/10 font-medium text-accent" : "text-muted",
                    )
                  }
                >
                  Roles
                </NavLink>
                <NavLink
                  to="/admin/permissions"
                  className={({ isActive }) =>
                    cn(
                      "rounded-lg px-3 py-1.5 text-sm whitespace-nowrap",
                      isActive ? "bg-accent/10 font-medium text-accent" : "text-muted",
                    )
                  }
                >
                  Permissions
                </NavLink>
              </>
            ) : null}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
