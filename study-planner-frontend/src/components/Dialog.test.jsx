import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe("Dialog", () => {
  it("stays open under StrictMode's open-close-open in development", async () => {
    const onClose = vi.fn();
    render(
      <StrictMode>
        <Dialog title="Example" onRequestClose={() => {}} onClose={onClose}>
          <p>Body</p>
        </Dialog>
      </StrictMode>
    );

    // The "close" event from StrictMode's simulated unmount arrives as a later task.
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Example" })).toHaveAttribute("open");
  });

  it("reports a close it did not ask for (the browser closed it)", async () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Example" onRequestClose={() => {}} onClose={onClose}>
        <p>Body</p>
      </Dialog>
    );

    act(() => screen.getByRole("dialog").close());
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not report the close caused by unmounting", async () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <Dialog title="Example" onRequestClose={() => {}} onClose={onClose}>
        <p>Body</p>
      </Dialog>
    );

    unmount();
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks its owner to close on Escape and from the close button", async () => {
    const onRequestClose = vi.fn();
    render(
      <Dialog title="Example" onRequestClose={onRequestClose}>
        <button type="button" data-autofocus>
          Inside
        </button>
      </Dialog>
    );

    expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
    act(() => screen.getByRole("button", { name: "Inside" }).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    ));
    act(() => screen.getByRole("button", { name: "Close" }).click());
    expect(onRequestClose).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });
});
