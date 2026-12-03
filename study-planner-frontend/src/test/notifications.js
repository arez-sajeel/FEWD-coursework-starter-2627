import { vi } from "vitest";

// A stand-in for the browser's Notification API. `permission` is the starting permission,
// `answer` what the permission prompt resolves to, and `throwOnCreate` behaves like Android
// Chrome, whose constructor throws without a service worker. `shown` collects every
// notification created.
export const installNotifications = ({ permission = "default", answer = "granted", throwOnCreate = false } = {}) => {
  const shown = [];
  class FakeNotification {
    static permission = permission;

    static requestPermission = vi.fn(async () => {
      FakeNotification.permission = answer;
      return answer;
    });

    constructor(title, options = {}) {
      if (throwOnCreate) throw new TypeError("Illegal constructor.");
      this.title = title;
      this.options = options;
      this.closed = false;
      shown.push(this);
    }

    close() {
      this.closed = true;
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  return { Notification: FakeNotification, shown, titles: () => shown.map((n) => n.title) };
};

// A browser without the Notification API.
export const removeNotifications = () => vi.stubGlobal("Notification", undefined);
