import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SLOW_REQUEST_DELAY_MS, SLOW_REQUEST_MESSAGE, SlowRequestNotice } from "./SlowRequestNotice";

// setup.js restores real timers after each test.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

describe("SlowRequestNotice", () => {
  it("renders an empty status region while the wait is short", () => {
    render(<SlowRequestNotice active />);
    advance(SLOW_REQUEST_DELAY_MS - 1);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("explains the wait once it has lasted the delay", () => {
    render(<SlowRequestNotice active />);
    advance(SLOW_REQUEST_DELAY_MS);
    expect(screen.getByRole("status")).toHaveTextContent(SLOW_REQUEST_MESSAGE);
  });

  it("clears the message when the request finishes, and starts counting again for the next one", () => {
    const { rerender } = render(<SlowRequestNotice active />);
    advance(SLOW_REQUEST_DELAY_MS);

    rerender(<SlowRequestNotice active={false} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    rerender(<SlowRequestNotice active />);
    advance(SLOW_REQUEST_DELAY_MS - 1);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    advance(1);
    expect(screen.getByRole("status")).toHaveTextContent(SLOW_REQUEST_MESSAGE);
  });

  it("never shows the message when not active", () => {
    render(<SlowRequestNotice active={false} />);
    advance(SLOW_REQUEST_DELAY_MS * 2);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
