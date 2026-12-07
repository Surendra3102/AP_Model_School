
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

type ProtectedRouteProps = {
  allowedRole: "principal" | "staff";
  children: ReactNode;
};

function ProtectedRoute({
  allowedRole,
  children,
}: ProtectedRouteProps) {

  const token = sessionStorage.getItem("token");
  const storedUser = sessionStorage.getItem("user");

  // Check whether the user is logged in
  if (!token || !storedUser) {
    return <Navigate to="/login" replace />;
  }

  let user: { id: number; username: string; role: string };

  try {
    user = JSON.parse(storedUser);
  } catch {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    return <Navigate to="/login" replace />;
  }

  // Check whether the user's role is valid
  if (user.role !== "principal" && user.role !== "staff") {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    return <Navigate to="/login" replace />;
  }

  // Redirect users to their correct dashboard
  if (user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === "principal" ? "/principal" : "/staff"}
        replace
      />
    );
  }

  return <>{children}</>;
}

export default ProtectedRoute;
