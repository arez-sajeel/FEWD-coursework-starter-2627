import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import { renderApp, validSession } from "./renderApp";
import { task } from "./tasks";

// Shared fixtures and helpers for the Board page tests. Those tests pin today to Wednesday
// 2 December 2026.
//   Essay          English    not started  due Fri 4 Dec   high    6 h estimated, none logged
//   Poster         Art        not started  due Sun 20 Dec  medium  no estimate
//   Lab report     Chemistry  underway     due Mon 30 Nov  medium  1 of 4 h (overdue)
//   Reading        English    underway     due Tue 8 Dec   low     0 of 2 h
//   Problem sheet  Maths      underway     due Thu 10 Dec  low     2.5 of 3 h
//   Revision       Maths      completed    due Sat 28 Nov  medium  4 of 3 h
// Three tasks are underway, which is the default work-in-progress limit.
export const BOARD_TASKS = [
  task({ _id: "b1", title: "Essay", module: "English", deadline: "2026-12-04", priority: "high", estimatedHours: 6 }),
  task({ _id: "b2", title: "Poster", module: "Art", deadline: "2026-12-20" }),
  task({
    _id: "b3",
    title: "Lab report",
    module: "Chemistry",
    deadline: "2026-11-30",
    status: "underway",
    estimatedHours: 4,
    actualHours: 1,
  }),
  task({
    _id: "b4",
    title: "Reading",
    module: "English",
    deadline: "2026-12-08",
    status: "underway",
    priority: "low",
    estimatedHours: 2,
  }),
  task({
    _id: "b5",
    title: "Problem sheet",
    module: "Maths",
    deadline: "2026-12-10",
    status: "underway",
    priority: "low",
    estimatedHours: 3,
    actualHours: 2.5,
  }),
  task({
    _id: "b6",
    title: "Revision",
    module: "Maths",
    deadline: "2026-11-28",
    status: "completed",
    estimatedHours: 3,
    actualHours: 4,
  }),
];

// Renders the app at `route`, logged in, and waits for the board to appear.
export const renderBoard = async (route = "/board") => {
  const result = renderApp({ route, session: validSession() });
  await screen.findByRole("heading", { name: "Board", level: 1 });
  await waitFor(() => expect(screen.queryByText("Loading your tasks…")).not.toBeInTheDocument());
  return result;
};

// A column (a <section> named by its heading).
export const column = (name) => screen.getByRole("region", { name });

// The card titles listed in a column, in order. [] when the column shows no list.
export const columnCards = (name) => {
  const list = within(column(name)).queryByRole("list", { name });
  return list ? within(list).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent) : [];
};

// A card's title button, which opens it (and takes M for move mode).
export const cardButton = (title) => screen.getByRole("button", { name: title });

// The card (list item) holding a task.
export const cardOf = (title) => cardButton(title).closest("li");
