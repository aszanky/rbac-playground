import { LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonClass } from "../components/ui/Button.js";

export function AccessDeniedPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-danger/20 bg-danger-soft text-danger">
          <LockKeyhole className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Administrator access required</h1>
        <p className="mt-2 text-sm text-muted">
          Your account is signed in, but it does not hold the <code className="font-mono text-xs">admin:access</code>{" "}
          permission. Ask an administrator to grant you the administrator role.
        </p>
        <Link to="/projects" className={buttonClass("secondary", "md", "mt-6")}>
          Back to projects
        </Link>
      </div>
    </div>
  );
}
