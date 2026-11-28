import { describe, expect, it } from "vitest";
import { DEFAULT_CRITERIA } from "./taskFilters";
import { MAX_LIST_VALUES, MAX_QUERY_LENGTH, parseTaskQuery, toTaskQuery } from "./taskQuery";

const criteria = (overrides) => ({ ...DEFAULT_CRITERIA, ...overrides });
const parse = (query) => parseTaskQuery(new URLSearchParams(query));

describe("parseTaskQuery", () => {
  it("gives the defaults for an empty query", () => {
    expect(parse("")).toEqual(criteria());
  });

  it("reads every supported value", () => {
    expect(
      parse(
        "q=lab+report&module=Maths&module=English&status=underway&priority=high&priority=low" +
          "&due=custom&from=2026-12-01&to=2026-12-15&sort=priority&completed=hide"
      )
    ).toEqual({
      q: "lab report",
      modules: ["Maths", "English"],
      statuses: ["underway"],
      priorities: ["high", "low"],
      due: "custom",
      from: "2026-12-01",
      to: "2026-12-15",
      sort: "priority",
      hideCompleted: true,
    });
  });

  it("accepts a query string as well as URLSearchParams", () => {
    expect(parseTaskQuery("?status=underway").statuses).toEqual(["underway"]);
  });
});

describe("parseTaskQuery with tampered values", () => {
  it.each([
    ["an unknown status", "status=deleted", { statuses: [] }],
    ["an unknown priority", "priority=urgent", { priorities: [] }],
    ["an unknown sort", "sort=random", { sort: "deadline" }],
    ["a prototype key as the sort", "sort=__proto__", { sort: "deadline" }],
    ["constructor as the sort", "sort=constructor", { sort: "deadline" }],
    ["a repeated single value", "sort=title&sort=priority", { sort: "deadline" }],
    ["an unknown deadline preset", "due=yesterday", { due: "" }],
    ["an unknown completed value", "completed=yes", { hideCompleted: false }],
    ["a blank module", "module=%20%20", { modules: [] }],
    ["an over-long module", `module=${"m".repeat(101)}`, { modules: [] }],
  ])("ignores %s", (_, query, expected) => {
    expect(parse(query)).toEqual(criteria(expected));
  });

  it("keeps the good values next to bad ones", () => {
    expect(parse("status=underway&status=bogus&status=completed").statuses).toEqual(["underway", "completed"]);
  });

  it("drops duplicates, including case-only duplicate modules", () => {
    expect(parse("status=underway&status=underway&module=Maths&module=maths")).toMatchObject({
      statuses: ["underway"],
      modules: ["Maths"],
    });
  });

  it("caps long lists and long search text", () => {
    const modules = Array.from({ length: 100 }, (_, i) => `module=M${i}`).join("&");
    expect(parse(modules).modules).toHaveLength(MAX_LIST_VALUES);
    expect(parse(`q=${"a".repeat(5000)}`).q).toHaveLength(MAX_QUERY_LENGTH);
  });

  it("drops dates that do not exist", () => {
    expect(parse("due=custom&from=2026-02-31&to=2026-03-10")).toMatchObject({ from: "", to: "2026-03-10" });
    expect(parse("due=custom&from=next-week")).toMatchObject({ from: "", to: "" });
  });

  it("drops an illogical range (From after To) as a whole", () => {
    expect(parse("due=custom&from=2026-12-10&to=2026-12-01")).toMatchObject({ due: "custom", from: "", to: "" });
  });

  it("ignores From and To without due=custom", () => {
    expect(parse("from=2026-12-01&to=2026-12-10")).toEqual(criteria());
    expect(parse("due=week&from=2026-12-01")).toEqual(criteria({ due: "week" }));
  });

  it("shows completed tasks when the status filter asks for them", () => {
    expect(parse("status=completed&completed=hide")).toMatchObject({ statuses: ["completed"], hideCompleted: false });
  });

  it("ignores unknown keys", () => {
    expect(parse("admin=true&__proto__=x")).toEqual(criteria());
  });
});

describe("toTaskQuery", () => {
  it("leaves out defaults, so no filters means no query string", () => {
    expect(toTaskQuery(criteria()).toString()).toBe("");
    expect(toTaskQuery(criteria({ due: "", from: "2026-12-01" })).toString()).toBe("");
  });

  it("writes values in a fixed order", () => {
    const query = toTaskQuery(
      criteria({ sort: "title", statuses: ["underway"], q: "lab", modules: ["A B"], due: "custom", to: "2026-12-01" })
    );
    expect(query.toString()).toBe("q=lab&module=A+B&status=underway&due=custom&to=2026-12-01&sort=title");
  });

  it("round-trips through the parser", () => {
    const original = criteria({
      q: "lab  report ",
      modules: ["Maths", "Web & Design"],
      statuses: ["not-started", "underway"],
      priorities: ["high"],
      due: "custom",
      from: "2026-12-01",
      to: "2026-12-15",
      sort: "newest",
      hideCompleted: true,
    });
    expect(parseTaskQuery(toTaskQuery(original))).toEqual(original);
  });
});
