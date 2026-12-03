import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../test/axe";
import { renderApp, validSession } from "../test/renderApp";
import { serveTasks } from "../test/tasks";

// The account menu as a disclosure (the small-screen layout: in jsdom the button is always
// rendered, and the CSS that hides it on wide screens does not apply).
const renderDashboard = async () => {
  serveTasks();
  const result = renderApp({ route: "/dashboard", session: validSession() });
  await screen.findByRole("heading", { name: "Dashboard", level: 1 });
  return result;
};

const accountButton = () => screen.getByRole("button", { name: "Account: testuser" });

describe("AccountMenu", () => {
  it("opens, then closes on Escape and returns focus to its button", async () => {
    const { user } = await renderDashboard();
    expect(accountButton()).toHaveAttribute("aria-expanded", "false");

    await user.click(accountButton());
    expect(accountButton()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();

    await user.tab();
    await user.keyboard("{Escape}");
    expect(accountButton()).toHaveAttribute("aria-expanded", "false");
    expect(accountButton()).toHaveFocus();
  });

  it("closes when the user clicks outside it", async () => {
    const { user } = await renderDashboard();
    await user.click(accountButton());

    await user.click(screen.getByRole("heading", { name: "Dashboard", level: 1 }));
    expect(accountButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("has no accessibility violations while open", async () => {
    const { user } = await renderDashboard();
    await user.click(accountButton());
    await expectNoAxeViolations();
  });
});
