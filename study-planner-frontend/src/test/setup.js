// Runs before every test file (see vite.config.js).
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { setUnauthorizedHandler } from "../services/api";
import { FakeBroadcastChannel, resetFakeBroadcastChannels } from "./fakeBroadcastChannel";

// jsdom has <dialog> but not showModal()/close(). This stand-in only toggles the `open`
// attribute and fires "close" as a separate task, as browsers do; focus trapping and the
// browser's own Escape handling are not tested here.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    setTimeout(() => this.dispatchEvent(new Event("close")), 0);
  };
}

// jsdom has no matchMedia. By default no media query matches, so views render their
// desktop layout; a test can stub window.matchMedia to try another.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });
}

// Tabs talk through BroadcastChannel. Node has a real one, which could deliver messages between
// tests; the in-memory stand-in is predictable and lets tests see what was posted.
beforeEach(() => {
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
});

afterEach(() => {
  cleanup();
  resetFakeBroadcastChannels();
  // Undo setVisibility() (test/sync.js): the document's own getter takes over again.
  delete document.visibilityState;
  delete document.hidden;
  vi.useRealTimers();
  localStorage.clear();
  setUnauthorizedHandler(null);
  delete document.documentElement.dataset.theme;
});
