import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../test/axe";
import { stubFetch } from "../test/helpers";
import { renderApp } from "../test/renderApp";

// Registration itself is covered by the server tests and the protected-route flow; this
// checks the page's accessibility, before and after the user gets something wrong.
describe("RegisterPage accessibility", () => {
  it("has no axe violations, with and without field errors", async () => {
    const fetchMock = stubFetch(() => undefined);
    const { user } = renderApp({ route: "/register" });
    await screen.findByRole("heading", { level: 1 });
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getAllByRole("textbox").some((input) => input.getAttribute("aria-invalid") === "true")).toBe(true);
    await expectNoAxeViolations();
  });
});
