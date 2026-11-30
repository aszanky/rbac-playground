import { ShieldCheck } from "lucide-react";
import { cn } from "../lib/cn.js";

export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm">
        <ShieldCheck className="h-5 w-5" />
      </div>
      {!compact ? (
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight text-fg">RBAC Playground</p>
          <p className="text-xs text-muted">Casdoor access lab</p>
        </div>
      ) : null}
    </div>
  );
}
