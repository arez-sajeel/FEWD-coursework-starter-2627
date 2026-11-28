import { describe, expect, it } from "vitest";
import { hasErrors, validateLogin, validateRegister } from "./authValidation";

const validRegistration = { username: "student", password: "password123", confirmPassword: "password123" };

describe("validateLogin", () => {
  it("accepts any non-empty username and password", () => {
    expect(validateLogin({ username: "ab", password: "x" })).toEqual({});
  });

  it("requires both fields", () => {
    expect(validateLogin({ username: "", password: "" })).toEqual({
      username: "Enter your username",
      password: "Enter your password",
    });
  });

  it("treats a whitespace-only username as empty", () => {
    expect(validateLogin({ username: "   ", password: "secret" })).toHaveProperty("username");
  });

  it("does not apply the registration length rules (older accounts can still log in)", () => {
    expect(validateLogin({ username: "ab", password: "short" })).toEqual({});
  });

  it("rejects a password over 72 bytes", () => {
    expect(validateLogin({ username: "student", password: "a".repeat(73) })).toEqual({
      password: "Password is too long",
    });
  });
});

describe("validateRegister", () => {
  it("accepts valid details", () => {
    expect(validateRegister(validRegistration)).toEqual({});
  });

  it("requires every field", () => {
    expect(validateRegister({ username: "", password: "", confirmPassword: "" })).toEqual({
      username: "Choose a username",
      password: "Choose a password",
      confirmPassword: "Enter your password again",
    });
  });

  it.each([
    ["2 characters", "ab", false],
    ["3 characters", "abc", true],
    ["30 characters", "a".repeat(30), true],
    ["31 characters", "a".repeat(31), false],
  ])("username of %s is valid: %s", (_label, username, valid) => {
    const errors = validateRegister({ ...validRegistration, username });
    expect(errors.username === undefined).toBe(valid);
    if (!valid) expect(errors.username).toBe("Username must be 3 to 30 characters");
  });

  it("measures the username after trimming spaces, as the server does", () => {
    expect(validateRegister({ ...validRegistration, username: "  ab  " })).toHaveProperty("username");
    expect(validateRegister({ ...validRegistration, username: "  abc  " })).toEqual({});
  });

  it.each([
    ["7 characters", "a".repeat(7), "Password must be at least 8 characters"],
    ["8 characters", "a".repeat(8), undefined],
    ["72 bytes", "a".repeat(72), undefined],
    ["73 bytes", "a".repeat(73), "Password is too long"],
  ])("password of %s", (_label, password, expected) => {
    const errors = validateRegister({ ...validRegistration, password, confirmPassword: password });
    expect(errors.password).toBe(expected);
  });

  it("counts bytes, not characters, for the 72-byte limit", () => {
    // "é" is 2 bytes in UTF-8: 37 of them is 37 characters but 74 bytes.
    const password = "é".repeat(37);
    const errors = validateRegister({ ...validRegistration, password, confirmPassword: password });
    expect(errors.password).toBe("Password is too long");
  });

  it("requires the confirmation to match", () => {
    expect(validateRegister({ ...validRegistration, confirmPassword: "password124" })).toEqual({
      confirmPassword: "Passwords do not match",
    });
  });
});

describe("hasErrors", () => {
  it("is false for an empty object and true otherwise", () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ username: "Required" })).toBe(true);
  });
});
