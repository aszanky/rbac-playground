import { Outlet } from "react-router-dom";
import { useAuth } from "../../lib/auth.js";
import { AccessDeniedPage } from "../../pages/AccessDeniedPage.js";

export function AdminRoute() {
  const { can, loading } = useAuth();
  if (loading) {
    return null;
  }
  if (!can("admin:access")) {
    return <AccessDeniedPage />;
  }
  return <Outlet />;
}
