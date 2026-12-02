import { screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { renderApp, validSession } from "./renderApp";
import { task } from "./tasks";

// Shared fixtures and helpers for the Calendar page tests. Those tests pin today to
// Tuesday 8 December 2026, so 1-7 December are in the past.
//   Essay       English    due Sat 12 Dec, started Wed 9 Dec   high     not started
//   Lab report  Chemistry  due Thu 3 Dec (overdue)             medium   underway
//   Revision    Maths      due Tue 8 Dec (today)               medium   completed
//   Exam        Maths      due Thu 14 Jan 2027                 high     not started
export const CALENDAR_TASKS = [
  task({
    _id: "c1",
    title: "Essay",
    module: "English",
    deadline: "2026-12-12",
    startDate: "2026-12-09",
    priority: "high",
    createdAt: "2026-11-20T09:00:00.000Z",
  }),
  task({
    _id: "c2",
    title: "Lab report",
    module: "Chemistry",
    deadline: "2026-12-03",
    status: "underway",
    createdAt: "2026-11-10T09:00:00.000Z",
  }),
  task({
    _id: "c3",
    title: "Revision",
    module: "Maths",
    deadline: "2026-12-08",
    status: "completed",
    createdAt: "2026-11-25T09:00:00.000Z",
  }),
  task({
    _id: "c4",
    title: "Exam",
    module: "Maths",
    deadline: "2027-01-14",
    priority: "high",
    createdAt: "2026-11-26T09:00:00.000Z",
  }),
];

// Renders the app at `route`, logged in, and waits for the calendar to appear.
export const renderCalendar = async (route = "/calendar") => {
  const result = renderApp({ route, session: validSession() });
  await screen.findByRole("heading", { name: "Calendar", level: 1 });
  await waitFor(() => expect(screen.queryByText("Loading your tasks…")).not.toBeInTheDocument());
  await screen.findByRole("grid");
  return result;
};

// A day of the grid by the start of its accessible name, e.g. day("Saturday 12 December").
export const day = (name) => screen.getByRole("gridcell", { name: new RegExp(`^${name}(,|$)`) });

export const monthHeading = () => screen.getByRole("heading", { level: 2, name: /^\w+ \d{4}$/ });

// jsdom has no DataTransfer; this stands in for the one a browser passes to drag events.
export const fakeDataTransfer = () => {
  const data = {};
  return {
    types: [],
    effectAllowed: "",
    dropEffect: "",
    setData(type, value) {
      data[type] = value;
      if (!this.types.includes(type)) this.types.push(type);
    },
    getData: (type) => data[type] ?? "",
  };
};
