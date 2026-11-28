import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource-variable/manrope";
import "./index.css";
import { App } from "./App";
import { AuthProvider } from "./context/AuthProvider";
import { ToastProvider } from "./context/ToastProvider";

// ToastProvider wraps AuthProvider so a notification shown just before logout (or an
// expired session) stays on screen. The router is outermost so every component can use its hooks.
// useTransitions={false}: by default React Router applies URL changes inside startTransition,
// but the task search box reads its text from the URL, and React cannot keep a text input
// in step with state that only updates in a transition (typed characters could be lost).
// The app has no lazy routes or Suspense that transitions would help with.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
