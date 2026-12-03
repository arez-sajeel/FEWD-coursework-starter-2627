import { createContext } from "react";

// Holds the session and the login/register/logout functions. See AuthProvider.jsx.
export const AuthContext = createContext(null);

export const SESSION_EXPIRED_MESSAGE = "Your session has expired, please log in again";

export const LOGGED_OUT_ELSEWHERE_MESSAGE = "You were logged out in another tab";
