import { describe, expect, it } from "vitest";
import { highlightSegments, matchSnippet, matchesSearch, searchTokens } from "./taskSearch";

const task = (overrides) => ({
  title: "Lab report",
  module: "Chemistry",
  description: "",
  tags: [],
  notes: "",
  ...overrides,
});

const matches = (query, overrides) => matchesSearch(task(overrides), searchTokens(query));

describe("searchTokens", () => {
  it("splits on any whitespace and drops blanks", () => {
    expect(searchTokens("  Lab \t REPORT\n")).toEqual(["Lab", "REPORT"]);
  });

  it("returns no words for an empty or blank query", () => {
    expect(searchTokens("")).toEqual([]);
    expect(searchTokens("   ")).toEqual([]);
    expect(searchTokens()).toEqual([]);
  });
});

describe("matchesSearch", () => {
  it("matches everything when there are no words", () => {
    expect(matches("")).toBe(true);
  });

  it("ignores case", () => {
    expect(matches("LAB")).toBe(true);
    expect(matches("chemISTRY")).toBe(true);
  });

  it("matches part of a word", () => {
    expect(matches("rep")).toBe(true);
  });

  it("requires every word, each of which may match a different field", () => {
    expect(matches("report chemistry")).toBe(true);
    expect(matches("report maths")).toBe(false);
  });

  it.each([
    ["description", { description: "Titration method" }, "titration"],
    ["tags", { tags: ["acids", "practical"] }, "practical"],
    ["notes", { notes: "Ask about the method" }, "method"],
  ])("searches the %s", (_, overrides, query) => {
    expect(matches(query, overrides)).toBe(true);
    expect(matches(query)).toBe(false);
  });

  it("treats regular-expression characters as plain text", () => {
    expect(matches("c++", { title: "Learn C++" })).toBe(true);
    expect(matches("c++", { title: "Learn C" })).toBe(false);
    expect(matches("(draft", { title: "Essay (draft)" })).toBe(true);
    expect(matches(".*")).toBe(false);
  });

  it("copes with missing fields", () => {
    expect(matchesSearch({ title: "Essay" }, ["essay"])).toBe(true);
    expect(matchesSearch({ title: "Essay" }, ["notes"])).toBe(false);
  });
});

describe("highlightSegments", () => {
  it("marks every match, keeping the original case", () => {
    expect(highlightSegments("Lab report: lab notes", ["LAB"])).toEqual([
      { text: "Lab", match: true },
      { text: " report: ", match: false },
      { text: "lab", match: true },
      { text: " notes", match: false },
    ]);
  });

  it("merges overlapping and touching matches", () => {
    expect(highlightSegments("essay", ["ess", "essay"])).toEqual([{ text: "essay", match: true }]);
    expect(highlightSegments("essay", ["ss", "es", "ay"])).toEqual([{ text: "essay", match: true }]);
  });

  it("returns the text as one plain piece when nothing matches", () => {
    expect(highlightSegments("Essay", ["maths"])).toEqual([{ text: "Essay", match: false }]);
    expect(highlightSegments("Essay", [])).toEqual([{ text: "Essay", match: false }]);
  });

  it("returns no pieces for empty text", () => {
    expect(highlightSegments("", ["a"])).toEqual([]);
  });

  it("highlights regular-expression characters literally", () => {
    expect(highlightSegments("C++ and C", ["c++"])).toEqual([
      { text: "C++", match: true },
      { text: " and C", match: false },
    ]);
  });

  it("never produces HTML, only the original text in pieces", () => {
    const text = '<img src=x onerror="alert(1)">';
    const pieces = highlightSegments(text, ["img"]);
    expect(pieces.map((piece) => piece.text).join("")).toBe(text);
  });
});

describe("matchSnippet", () => {
  it("is null when every word is visible in the title or module", () => {
    expect(matchSnippet(task({ notes: "lab" }), ["lab", "chem"])).toBeNull();
  });

  it("explains a match found only in a hidden field", () => {
    expect(matchSnippet(task({ notes: "Ask about the method" }), ["lab", "method"])).toEqual({
      field: "notes",
      label: "Notes",
      text: "Ask about the method",
    });
  });

  it("prefers the description, then tags, then notes", () => {
    const hidden = task({ description: "Use a burette", tags: ["burette"], notes: "burette" });
    expect(matchSnippet(hidden, ["burette"]).field).toBe("description");
    expect(matchSnippet(task({ tags: ["acids", "bases"] }), ["bases"])).toMatchObject({
      label: "Tags",
      text: "acids, bases",
    });
  });

  it("cuts long text around the match with ellipses", () => {
    const notes = `${"a".repeat(100)} titration ${"b".repeat(100)}`;
    const { text } = matchSnippet(task({ notes }), ["titration"]);
    expect(text.startsWith("…")).toBe(true);
    expect(text.endsWith("…")).toBe(true);
    expect(text).toContain("titration");
    expect(text.length).toBeLessThan(100);
  });
});
