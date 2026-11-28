import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

// The current session and the login, register and logout functions.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
