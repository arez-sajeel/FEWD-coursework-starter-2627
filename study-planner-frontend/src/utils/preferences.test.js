import { describe, expect, it } from "vitest";
import { parseBoolean } from "./preferences";

describe("parseBoolean", () => {
  it("reads booleans and their stored text", () => {
    expect(parseBoolean(true)).toBe(true);
    expect(parseBoolean("true")).toBe(true);
    expect(parseBoolean(false)).toBe(false);
    expect(parseBoolean("false")).toBe(false);
  });

  it("rejects anything else, so the default is used", () => {
    for (const value of [null, undefined, "", "yes", "1", 1, 0]) expect(parseBoolean(value)).toBeNull();
  });
});
