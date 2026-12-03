// The browser Notification API, wrapped so the rest of the app never has to care whether it
// exists, what the user decided, or whether it throws. Notifications shown this way come from
// the open page: without a service worker and server push they cannot appear once every tab of
// the app is closed (see README "Sync and reminders").
//
// notificationSupport() -> "unsupported" | "default" | "granted" | "denied"
// It is an external store for useSyncExternalStore: subscribeNotificationSupport() calls its
// listener whenever the answer may have changed (a permission request finished, notifications
// turned out not to work, or the user came back from changing the site settings).

const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

// Android Chrome has a Notification constructor that throws ("use
// ServiceWorkerRegistration.showNotification() instead"). Once it has, that constructor counts
// as unsupported. A WeakSet, so a different implementation (another test's stand-in) starts fresh.
const failedConstructors = new WeakSet();

const api = () => (typeof globalThis.Notification === "function" ? globalThis.Notification : null);

export const notificationSupport = () => {
  const Notification = api();
  if (!Notification || failedConstructors.has(Notification)) return "unsupported";
  const { permission } = Notification;
  return permission === "granted" || permission === "denied" ? permission : "default";
};

export const subscribeNotificationSupport = (listener) => {
  listeners.add(listener);
  window.addEventListener("focus", listener);
  document.addEventListener("visibilitychange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("focus", listener);
    document.removeEventListener("visibilitychange", listener);
  };
};

// Asks the user. Only ever called from the user turning the option on, never on page load
// (browsers penalise sites that ask unprompted, and it is bad manners). Older Safari only
// supports the callback form, so both are handled. Resolves to the new support value.
export const requestNotificationPermission = async () => {
  const Notification = api();
  if (!Notification || notificationSupport() === "unsupported") return "unsupported";
  try {
    await new Promise((resolve) => {
      const result = Notification.requestPermission(resolve);
      if (result && typeof result.then === "function") result.then(resolve, resolve);
    });
  } catch {
    // Treated like a dismissed prompt: the permission is read back below.
  }
  emit();
  return notificationSupport();
};

// Shows one notification. Returns false if it could not be shown. `tag` makes the browser
// replace an earlier notification with the same tag instead of stacking a duplicate (two tabs
// noticing the same deadline at the same moment show one notification).
export const showNotification = ({ title, body, tag, onClick }) => {
  const Notification = api();
  if (!Notification || notificationSupport() !== "granted") return false;
  try {
    const notification = new Notification(title, { body, tag, lang: "en-GB" });
    if (onClick) {
      notification.onclick = () => {
        onClick();
        notification.close();
      };
    }
    return true;
  } catch {
    failedConstructors.add(Notification);
    emit();
    return false;
  }
};
