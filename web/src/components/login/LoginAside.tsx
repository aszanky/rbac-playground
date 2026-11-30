import { Eye, Pencil, ShieldCheck, type LucideIcon } from "lucide-react";
import { Brand } from "../Brand.js";

const ROLES: Array<{ icon: LucideIcon; name: string; description: string }> = [
  {
    icon: ShieldCheck,
    name: "Administrator",
    description: "Manages users, roles, permissions, and every project.",
  },
  {
    icon: Pencil,
    name: "Editor",
    description: "Creates and edits projects, but cannot delete them.",
  },
  {
    icon: Eye,
    name: "Viewer",
    description: "Sees projects and is denied every write action.",
  },
];

export function LoginAside() {
  return (
    <section className="hidden flex-1 flex-col justify-between p-12 lg:flex">
      <Brand />
      <div className="max-w-lg">
        <p className="mb-4 inline-flex rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-medium text-muted">
          Identity by Casdoor · Authorization in-app
        </p>
        <h1 className="text-4xl leading-tight font-semibold tracking-tight text-fg">
          See exactly who can do what.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          A small but complete role-based access control lab. Sign in through Casdoor, then
          inspect how roles, permissions, and assignments shape every request.
        </p>
        <div className="mt-8 space-y-3">
          {ROLES.map((role) => (
            <div
              key={role.name}
              className="flex items-start gap-3 rounded-xl border border-border bg-surface/70 p-4 backdrop-blur"
            >
              <role.icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                <p className="text-sm font-medium text-fg">{role.name}</p>
                <p className="mt-0.5 text-sm text-muted">{role.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted">
        Sessions are stored server-side. Role changes apply on the next request.
      </p>
    </section>
  );
}
