import { screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { renderApp, validSession } from "./renderApp";
import { serveTasks, task } from "./tasks";

// Fixtures for the reminder tests, which pin today to Saturday 28 November 2026.
export const REMINDER_TASKS = [
  task({ _id: "r1", title: "Lab report", module: "Chemistry", deadline: "2026-11-26", status: "underway" }),
  task({ _id: "r2", title: "Quiz", module: "Maths", deadline: "2026-11-28", priority: "high" }),
  task({ _id: "r3", title: "Revision", module: "Maths", deadline: "2026-11-28", status: "completed" }),
  task({ _id: "r4", title: "Essay", module: "English", deadline: "2026-11-29" }),
  task({ _id: "r5", title: "Poster", module: "Art", deadline: "2026-12-05" }),
];

// The app on the dashboard, logged in, with the tasks loaded.
export const renderWithReminders = async ({ tasks = REMINDER_TASKS, route = "/dashboard" } = {}) => {
  serveTasks({ tasks });
  const result = renderApp({ route, session: validSession() });
  await waitFor(() => expect(screen.queryByText(/Loading your tasks/)).not.toBeInTheDocument());
  await screen.findByRole("button", { name: /^Reminders/ });
  return result;
};

export const bell = () => screen.getByRole("button", { name: /^Reminders/ });

export const openReminders = async (user) => {
  await user.click(bell());
  return screen.getByRole("region", { name: "Reminders" });
};
