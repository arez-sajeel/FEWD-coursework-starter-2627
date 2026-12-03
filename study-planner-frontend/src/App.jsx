import { Navigate, Route, Routes } from "react-router";
import { RedirectIfAuthed, RequireAuth } from "./components/RouteGuards";
import { TasksProvider } from "./context/TasksProvider";
import { useAuth } from "./hooks/useAuth";
import { AppLayout } from "./layouts/AppLayout";
import { AuthLayout } from "./layouts/AuthLayout";
import { BoardPage } from "./pages/BoardPage";
import { CalendarPage } from "./pages/CalendarPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RegisterPage } from "./pages/RegisterPage";
import { TasksPage } from "./pages/TasksPage";

// The route table. The router itself (BrowserRouter, or MemoryRouter in tests) and the
// app-wide providers are set up in main.jsx.
//
// TasksProvider sits inside RequireAuth, so task data only exists while someone is logged
// in and is discarded on logout: the next user can never see the previous user's tasks.
// It is also keyed on the token: when another tab logs in as someone else, this tab switches
// session without logging out first, and the key makes React start a new, empty provider
// instead of showing the old list until the new one arrives.
export function App() {
  const { token } = useAuth();
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route element={<RedirectIfAuthed />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route
          element={
            <TasksProvider key={token}>
              <AppLayout />
            </TasksProvider>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="board" element={<BoardPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
