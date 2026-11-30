import { Navigate, Route, Routes } from "react-router-dom";
import { AdminRoute } from "./components/layout/AdminRoute.js";
import { AppShell } from "./components/layout/AppShell.js";
import { ProtectedRoute } from "./components/layout/ProtectedRoute.js";
import { AccessDeniedPage } from "./pages/AccessDeniedPage.js";
import { AdminPermissionsPage } from "./pages/AdminPermissionsPage.js";
import { AdminRolesPage } from "./pages/AdminRolesPage.js";
import { AdminUsersPage } from "./pages/AdminUsersPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { NotFoundPage } from "./pages/NotFoundPage.js";
import { ProjectsPage } from "./pages/ProjectsPage.js";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route element={<AdminRoute />}>
            <Route path="admin/users" element={<AdminUsersPage />} />
            <Route path="admin/roles" element={<AdminRolesPage />} />
            <Route path="admin/permissions" element={<AdminPermissionsPage />} />
            <Route path="admin" element={<Navigate to="/admin/users" replace />} />
          </Route>
          <Route path="forbidden" element={<AccessDeniedPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
