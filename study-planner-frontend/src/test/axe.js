import axe from "axe-core";
import { expect } from "vitest";

// Automated accessibility checks with axe-core (the rule engine behind Lighthouse's
// accessibility audit) on whatever a test has rendered.
//
// Rules that cannot work in jsdom are switched off: it has no layout or colours, so colour
// contrast is checked in a real browser instead (Lighthouse, or axe in the browser).
const JSDOM_RULES_OFF = { "color-contrast": { enabled: false } };

// Findings that are understood and accepted, each with the reason.
const KNOWN_EXCEPTIONS = [
  {
    // A calendar day is named by its date and counts ("Thursday 3 December, today, 2 tasks").
    // The task buttons inside it are separate controls with names of their own, but the rule
    // counts their text as the day's visible label and asks for it in the day's name too.
    rule: "label-content-name-mismatch",
    selector: '[role="gridcell"]',
  },
];

const isKnownException = (ruleId, node) =>
  KNOWN_EXCEPTIONS.some(
    ({ rule, selector }) => rule === ruleId && document.querySelector(node.target.join(" "))?.matches(selector)
  );

const describeViolation = ({ id, impact, help, nodes }) =>
  [`${id} (${impact}): ${help}`, ...nodes.map((node) => `  ${node.target.join(" ")}\n    ${node.failureSummary}`)].join(
    "\n"
  );

// Fails the test with a readable list of every violation found in `container`.
export async function expectNoAxeViolations(container = document.body) {
  const { violations } = await axe.run(container, { rules: JSDOM_RULES_OFF, resultTypes: ["violations"] });
  const real = violations
    .map((violation) => ({ ...violation, nodes: violation.nodes.filter((node) => !isKnownException(violation.id, node)) }))
    .filter((violation) => violation.nodes.length > 0);
  expect(real.map(describeViolation).join("\n\n"), "axe found accessibility problems").toBe("");
}
