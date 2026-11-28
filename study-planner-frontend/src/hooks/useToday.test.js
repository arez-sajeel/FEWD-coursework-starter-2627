import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useToday } from "./useToday";

const startAt = (date) => {
  vi.useFakeTimers();
  vi.setSystemTime(date);
};

describe("useToday", () => {
  it("moves to the next day when the clock passes local midnight", () => {
    startAt(new Date(2026, 10, 28, 23, 59, 30));
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe("2026-11-28");

    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe("2026-11-29");

    // It schedules the following midnight too.
    act(() => vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe("2026-11-30");
  });

  it("re-checks the date when the tab becomes visible again", () => {
    startAt(new Date(2026, 10, 28, 22, 0));
    const { result } = renderHook(() => useToday());

    // The clock jumps (e.g. the laptop slept) without the timer having run.
    vi.setSystemTime(new Date(2026, 10, 30, 9, 0));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBe("2026-11-30");
  });

  it("clears its timer when unmounted", () => {
    startAt(new Date(2026, 10, 28, 12, 0));
    const { unmount } = renderHook(() => useToday());
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
