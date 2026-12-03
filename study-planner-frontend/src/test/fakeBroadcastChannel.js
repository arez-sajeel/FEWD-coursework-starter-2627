// An in-memory BroadcastChannel for tests. Like the real one, a message goes to every other
// open channel with the same name (never back to the sender), as a structured clone,
// asynchronously. Every message posted is also recorded, so a test can check what was sent.
const open = new Map();
export const postedMessages = [];

export class FakeBroadcastChannel extends EventTarget {
  constructor(name) {
    super();
    this.name = name;
    this.closed = false;
    if (!open.has(name)) open.set(name, new Set());
    open.get(name).add(this);
  }

  postMessage(data) {
    if (this.closed) throw new DOMException("Channel is closed", "InvalidStateError");
    const copy = structuredClone(data);
    postedMessages.push({ name: this.name, data: copy });
    for (const other of open.get(this.name)) {
      if (other !== this) {
        queueMicrotask(() => {
          if (!other.closed) other.dispatchEvent(new MessageEvent("message", { data: structuredClone(copy) }));
        });
      }
    }
  }

  close() {
    this.closed = true;
    open.get(this.name)?.delete(this);
  }
}

export const resetFakeBroadcastChannels = () => {
  open.clear();
  postedMessages.length = 0;
};
