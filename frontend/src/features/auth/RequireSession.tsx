import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "./session";

export function RequireSession({ admin = false }: { admin?: boolean }) {
  const { session } = useSession();
  const location = useLocation();
  if (!session)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && session.user.role !== "ADMIN")
    return <Navigate to="/events" replace />;
  return <Outlet key={session.scope} />;
}
