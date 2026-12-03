// The channel task changes are posted on (see TasksProvider).
export const TASKS_CHANNEL = "studyPlanner.tasks";

// Messages between tabs of this app in the same browser, through BroadcastChannel. A message
// posted in one tab arrives in every other open tab of the same origin (not in the sender),
// with no server involved, which is why cross-tab changes appear straight away.
//
// Returns { post(message), subscribe(handler) -> unsubscribe, close() }. Where the browser has
// no BroadcastChannel these do nothing; the other tabs still catch up when they are next
// focused (see useVisiblePolling).
export const openTabChannel = (name) => {
  if (typeof BroadcastChannel !== "function") {
    return { post() {}, subscribe: () => () => {}, close() {} };
  }

  const channel = new BroadcastChannel(name);
  return {
    post(message) {
      try {
        channel.postMessage(message);
      } catch {
        // A closed channel or a message that cannot be copied: the other tabs will catch up.
      }
    },
    subscribe(handler) {
      const listener = (event) => handler(event.data);
      channel.addEventListener("message", listener);
      return () => channel.removeEventListener("message", listener);
    },
    close() {
      channel.close();
    },
  };
};
