import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";

const DEFAULT_AFTER_LOGIN = "/dashboard";

// Where to go after logging in: the protected page the user originally asked for
// (saved by RequireAuth in the navigation state), or the dashboard.
const destinationAfterLogin = (state) => {
  const from = state?.from;
  if (typeof from?.pathname !== "string" || !from.pathname.startsWith("/")) {
    return DEFAULT_AFTER_LOGIN;
  }
  return { pathname: from.pathname, search: from.search ?? "", hash: from.hash ?? "" };
};

// Wraps the protected routes. A logged-out visitor is sent to /login, which remembers the
// page they wanted. This covers expiry too: when the session ends, this re-renders and
// redirects from whichever page is open.
export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

// Wraps /login and /register. A logged-in user is sent on; this is also how a successful
// login leaves the login page, so the redirect logic lives in one place.
export function RedirectIfAuthed() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    return <Navigate to={destinationAfterLogin(location.state)} replace />;
  }
  return <Outlet />;
}
