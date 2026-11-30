import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonClass } from "../components/ui/Button.js";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface text-muted">
          <Compass className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Page not found</h1>
        <p className="mt-2 text-sm text-muted">
          The page you are looking for does not exist or has moved.
        </p>
        <Link to="/" className={buttonClass("primary", "md", "mt-6")}>
          Return home
        </Link>
      </div>
    </div>
  );
}
