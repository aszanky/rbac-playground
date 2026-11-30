import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Brand } from "../components/Brand.js";
import { LoginAside } from "../components/login/LoginAside.js";
import { buttonClass } from "../components/ui/Button.js";
import { Card } from "../components/ui/Card.js";
import { FullPageLoader } from "../components/ui/Spinner.js";
import { loginHref, useAuth } from "../lib/auth.js";

const ERROR_MESSAGES: Record<string, string> = {
  state: "Your sign-in attempt expired. Please start again.",
  denied: "Sign-in was cancelled at Casdoor.",
  email: "Casdoor did not share an email address, so sign-in was denied.",
  provider: "Casdoor could not complete the sign-in. Please try again.",
  unavailable: "Casdoor is unreachable right now. Check the server configuration.",
  signin: "Sign-in failed. Please try again.",
};

export function LoginPage() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const requested = params.get("returnTo") ?? "/projects";
  const returnTo =
    requested.startsWith("/") && !requested.startsWith("//") ? requested : "/projects";
  const error = params.get("error");
  const errorMessage = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.signin) : null;

  if (loading) {
    return <FullPageLoader label="Checking your session" />;
  }
  if (user) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <div className="login-atmosphere relative min-h-screen overflow-hidden bg-canvas">
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col lg:flex-row">
        <LoginAside />

        <section className="flex flex-1 items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="mb-6 lg:hidden">
              <Brand />
            </div>
            <Card className="p-7 sm:p-8">
              <div className="mb-7">
                <h2 className="text-xl font-semibold tracking-tight text-fg">
                  Sign in to the playground
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  Continue to Casdoor to verify your identity. Your roles are loaded from this
                  application's database.
                </p>
              </div>

              {errorMessage ? (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              ) : null}

              <a
                href={loginHref(returnTo)}
                className={buttonClass("primary", "lg", "w-full")}
              >
                <ShieldCheck className="h-4 w-4" />
                Continue with Casdoor
                <ArrowRight className="h-4 w-4 opacity-70" />
              </a>

              <p className="mt-4 text-center text-xs leading-relaxed text-muted">
                You will be redirected to the configured Casdoor instance and returned here after
                authentication.
              </p>

              <div className="my-6 h-px bg-border" />

              <div className="rounded-lg bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
                <span className="font-medium text-fg">First time here?</span> With no configured
                bootstrap admins, the first account to sign in becomes an administrator.
              </div>
            </Card>
            <p className="mt-6 text-center text-xs text-muted">
              RBAC Playground · OpenID Connect · SQLite
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
