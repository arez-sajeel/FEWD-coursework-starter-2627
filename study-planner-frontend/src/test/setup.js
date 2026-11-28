// Runs before every test file (see vite.config.js).
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { setUnauthorizedHandler } from "../services/api";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  setUnauthorizedHandler(null);
  delete document.documentElement.dataset.theme;
});
