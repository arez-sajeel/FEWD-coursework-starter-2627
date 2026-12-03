import { act } from "@testing-library/react";
import { TASKS_CHANNEL } from "../services/tabChannel";
import { SESSION_KEY } from "../services/session";
import { FakeBroadcastChannel, postedMessages } from "./fakeBroadcastChannel";

// Helpers for the tests of keeping data fresh across tabs and devices.

// Makes the tab hidden or visible, and fires the event the browser would.
export const setVisibility = (state) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

// Another tab of the app, as far as the task channel is concerned.
export const otherTab = () => {
  const channel = new FakeBroadcastChannel(TASKS_CHANNEL);
  return {
    // Sends a message the way another tab's provider would, and lets React apply it.
    send: async (message) => {
      await act(async () => {
        channel.postMessage({ v: 1, user: "user-1", ...message });
      });
    },
    close: () => channel.close(),
  };
};

// The task messages this tab has posted.
export const sentTaskMessages = () =>
  postedMessages.filter((message) => message.name === TASKS_CHANNEL).map((message) => message.data);

// What another tab changing the stored session looks like to this one: localStorage has
// already changed, then a "storage" event arrives.
export const changeSessionInOtherTab = (session) => {
  if (session === null) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: SESSION_KEY, newValue: session === null ? null : JSON.stringify(session) })
    );
  });
};
