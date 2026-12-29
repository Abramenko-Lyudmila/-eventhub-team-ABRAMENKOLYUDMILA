import { Navigate, Outlet } from "react-router-dom";
import type { Role } from "../../api/http";
import { useAuth } from "./useAuth";

// Як і RequireAuth, лише ховає екран; справжній захист — RolesGuard на сервері.
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
