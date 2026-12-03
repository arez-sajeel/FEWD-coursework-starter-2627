import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { installNotifications, removeNotifications } from "../test/notifications";
import { bell, openReminders, renderWithReminders } from "../test/reminders";

// Browser notifications for tasks due today or tomorrow: opt-in from the reminder panel,
// permission asked only then, each task at most once a day, never for completed tasks, and
// everything else still working when permission is denied or the API is missing.
// Today is pinned to Saturday 28 November 2026 (see test/reminders.js for the tasks).

const PREFERENCE_KEY = "studyPlanner.deadlineNotifications.testuser";
const LABEL = "Browser notifications for tasks due today or tomorrow";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0));
});

const checkbox = (panel) => within(panel).getByRole("checkbox", { name: LABEL });

describe("notification opt-in", () => {
  it("never asks for permission when the page loads", async () => {
    const { Notification, shown } = installNotifications();
    const { user } = await renderWithReminders();

    expect(Notification.requestPermission).not.toHaveBeenCalled();
    const panel = await openReminders(user);
    expect(checkbox(panel)).not.toBeChecked();
    expect(within(panel).getByText(/Your browser will ask for permission/)).toBeInTheDocument();
    expect(shown).toEqual([]);
  });

  it("asks when the option is turned on, then notifies tasks due today and tomorrow", async () => {
    const { Notification, titles } = installNotifications({ answer: "granted" });
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    await user.click(checkbox(panel));

    expect(Notification.requestPermission).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(checkbox(panel)).toBeChecked());
    expect(titles()).toEqual(["Due today: Quiz", "Due tomorrow: Essay"]);
    expect(localStorage.getItem(PREFERENCE_KEY)).toBe("true");
  });

  it("notifies each task at most once a day, and again the next day", async () => {
    localStorage.setItem(PREFERENCE_KEY, "true");
    const { Notification, titles } = installNotifications({ permission: "granted" });
    await renderWithReminders();
    expect(titles()).toEqual(["Due today: Quiz", "Due tomorrow: Essay"]);
    expect(Notification.requestPermission).not.toHaveBeenCalled();

    // A reload the same day (or a second tab) does not repeat them.
    cleanup();
    await renderWithReminders();
    expect(titles()).toHaveLength(2);

    // The next day, Essay is due today and gets a new notification.
    cleanup();
    vi.setSystemTime(new Date(2026, 10, 29, 9, 0));
    await renderWithReminders();
    expect(titles()).toEqual(["Due today: Quiz", "Due tomorrow: Essay", "Due today: Essay"]);
  });

  it("tags each notification by task and day, so the browser replaces a duplicate", async () => {
    localStorage.setItem(PREFERENCE_KEY, "true");
    const { shown } = installNotifications({ permission: "granted" });
    await renderWithReminders();
    expect(shown.map((n) => n.options.tag)).toEqual(["deadline-r2-2026-11-28", "deadline-r4-2026-11-28"]);
    expect(shown[0].options.body).toBe("Maths · High priority");
  });

  it("opens the task when a notification is clicked", async () => {
    localStorage.setItem(PREFERENCE_KEY, "true");
    const { shown } = installNotifications({ permission: "granted" });
    await renderWithReminders();

    act(() => shown[1].onclick());

    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(dialog).getByLabelText("Title")).toHaveValue("Essay");
    expect(shown[1].closed).toBe(true);
  });

  it("stops notifying when the option is turned off", async () => {
    localStorage.setItem(PREFERENCE_KEY, "true");
    const { titles } = installNotifications({ permission: "granted" });
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    await user.click(checkbox(panel));

    expect(checkbox(panel)).not.toBeChecked();
    expect(localStorage.getItem(PREFERENCE_KEY)).toBe("false");
    vi.setSystemTime(new Date(2026, 10, 29, 9, 0));
    cleanup();
    await renderWithReminders();
    expect(titles()).toHaveLength(2);
  });

  it("stays off and explains when permission is denied, while the reminder list still works", async () => {
    const { Notification, shown } = installNotifications({ answer: "denied" });
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    await user.click(checkbox(panel));

    expect(Notification.requestPermission).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(within(panel).getByText(/Notifications are blocked for this site/)).toBeInTheDocument());
    expect(checkbox(panel)).not.toBeChecked();
    expect(localStorage.getItem(PREFERENCE_KEY)).toBe("false");
    expect(shown).toEqual([]);
    expect(bell()).toHaveAccessibleName("Reminders, 3 tasks need attention");
    expect(within(panel).getByRole("link", { name: /^Quiz/ })).toBeInTheDocument();
  });

  it("is disabled, with an explanation, in a browser without notifications", async () => {
    removeNotifications();
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    expect(checkbox(panel)).toBeDisabled();
    expect(within(panel).getByText(/This browser cannot show notifications from this page/)).toBeInTheDocument();
    expect(bell()).toHaveAccessibleName("Reminders, 3 tasks need attention");
  });

  it("counts as unsupported where creating a notification throws (Android Chrome)", async () => {
    localStorage.setItem(PREFERENCE_KEY, "true");
    const { shown } = installNotifications({ permission: "granted", throwOnCreate: true });
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    expect(shown).toEqual([]);
    expect(checkbox(panel)).toBeDisabled();
    expect(checkbox(panel)).not.toBeChecked();
    expect(within(panel).getByText(/This browser cannot show notifications/)).toBeInTheDocument();
  });
});
