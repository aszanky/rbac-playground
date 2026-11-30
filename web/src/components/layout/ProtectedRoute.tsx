import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../lib/auth.js";
import { FullPageLoader } from "../ui/Spinner.js";

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader label="Restoring your session" />;
  }
  if (!user) {
    const returnTo = location.pathname + location.search;
    return <Navigate to={"/login?returnTo=" + encodeURIComponent(returnTo)} replace />;
  }
  return <Outlet />;
}
